import type { Detector, DetectorHit, ScanContext, TimerRecord } from './types';
import { cssPath, hashString, normalizeText, textBlocks } from '../content/scanner';

export const POLL_MS = 1000;
export const POLL_TICKS = 10;
export const CONFIRM_SAMPLES = 3;
export const MAX_TIMERS = 5;
export const TOLERANCE_SEC = 90;
export const SAVE_GAP_MS = 5000;

/** Seconds remaining from "02:14:09", "14:09", or "2h 14m 09s". Null if not a countdown. */
export function parseCountdown(text: string): number | null {
  const t = text.trim();
  let m = /(?:^|\s)(\d{1,2}):(\d{2}):(\d{2})(?:\s|$)/.exec(t);
  if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  m = /(?:^|\s)(\d{1,2}):(\d{2})(?:\s|$)/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /(\d{1,2})\s*h\w*\s*(\d{1,2})\s*m\w*(?:\s*(\d{1,2})\s*s\w*)?/i.exec(t);
  if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
  return null;
}

export type Verdict = 'reset' | 'consistent' | 'unknown';

/**
 * Compare the value seen now against what a real deadline would show,
 * given the last value we saw on a previous visit.
 */
export function judgeReset(
  prev: TimerRecord | undefined,
  currentSeconds: number,
  nowMs: number,
  toleranceSec = TOLERANCE_SEC,
): Verdict {
  if (!prev) return 'unknown';
  const elapsed = (nowMs - prev.lastSeenAt) / 1000;
  if (elapsed < 30) return 'unknown'; // too soon to judge (e.g. quick reloads)
  const expected = Math.max(prev.lastValue - elapsed, 0);
  return currentSeconds > expected + toleranceSec ? 'reset' : 'consistent';
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

interface Sample {
  at: number;
  seconds: number;
}

/**
 * A real countdown ticks down steadily. Pairs closer than the tolerance count as
 * steady ticks; a pair that jumps up by more than the tolerance is a restart.
 * Reconciled from PHASES.md steps 3 and 5, which disagree for the same window
 * (see MEMORY.md decision #24).
 */
export function looksLikeCountdown(samples: Sample[], toleranceSec = TOLERANCE_SEC): boolean {
  if (samples.length < CONFIRM_SAMPLES) return false;
  let steady = 0;
  let decrease = 0;
  for (let i = 1; i < samples.length; i++) {
    const before = samples[i - 1];
    const after = samples[i];
    if (!before || !after) continue;
    const delta = after.seconds - before.seconds;
    if (Math.abs(delta) > toleranceSec) continue;
    steady++;
    if (delta < 0) decrease -= delta;
  }
  return steady >= CONFIRM_SAMPLES - 1 && decrease >= 2;
}

function findRestartJump(
  samples: Sample[],
  toleranceSec = TOLERANCE_SEC,
): { from: number; to: number } | undefined {
  for (let i = 1; i < samples.length; i++) {
    const before = samples[i - 1];
    const after = samples[i];
    if (!before || !after) continue;
    if (after.seconds - before.seconds > toleranceSec) {
      return { from: before.seconds, to: after.seconds };
    }
  }
  return undefined;
}

export function restartedWithinVisit(
  samples: Sample[],
  toleranceSec = TOLERANCE_SEC,
): boolean {
  return findRestartJump(samples, toleranceSec) !== undefined;
}

interface Track {
  element: Element;
  key: string;
  samples: Sample[];
  done: boolean;
}

const known = new Map<string, DetectorHit>();
const lastSavedAt = new Map<string, number>();
let snapshot: { key: string; record: TimerRecord }[] = [];
let poller: ReturnType<typeof setInterval> | undefined;
let lastCtx: ScanContext | undefined;
let pagehideBound = false;

function stopPoller(): void {
  if (poller !== undefined) {
    clearInterval(poller);
    poller = undefined;
  }
}

function flushSnapshot(ctx: ScanContext): void {
  for (const entry of snapshot) void ctx.timerStore?.set(entry.key, entry.record);
}

function saveProgress(ctx: ScanContext, key: string, record: TimerRecord, nowMs: number): void {
  snapshot = snapshot.filter((entry) => entry.key !== key);
  snapshot.push({ key, record });
  const last = lastSavedAt.get(key) ?? 0;
  if (nowMs - last < SAVE_GAP_MS) return; // too soon; pagehide flushes the latest value
  lastSavedAt.set(key, nowMs);
  void ctx.timerStore?.set(key, record);
}

function addHit(ctx: ScanContext, track: Track, evidence: string): void {
  const hit: DetectorHit = {
    id: `timerReset:${track.key}`,
    detector: 'timerReset',
    category: 'false_urgency',
    severity: 'high',
    confidence: 0.75,
    title: 'Possible resetting timer',
    explanation:
      'A real deadline keeps counting down between visits. This timer started again from a higher value, so the deadline may not be real.',
    evidence,
    element: track.element,
  };
  known.set(hit.id, hit);
  ctx.requestRescan();
}

async function finish(ctx: ScanContext, tracks: Track[]): Promise<void> {
  for (const track of tracks) {
    if (!looksLikeCountdown(track.samples)) continue;
    const first = track.samples[0];
    const last = track.samples[track.samples.length - 1];
    if (!first || !last) continue;

    const prev = await ctx.timerStore?.get(track.key);
    const jump = findRestartJump(track.samples);
    const verdict = jump ? 'reset' : judgeReset(prev, first.seconds, first.at);

    saveProgress(
      ctx,
      track.key,
      {
        firstSeenAt: prev?.firstSeenAt ?? first.at,
        firstValue: prev?.firstValue ?? first.seconds,
        lastSeenAt: last.at,
        lastValue: last.seconds,
      },
      last.at,
    );

    if (verdict !== 'reset') continue;
    const evidence = jump
      ? `Timer restarted on this visit from ${formatClock(jump.from)} to ${formatClock(jump.to)}`
      : `Timer showed ${formatClock(prev?.lastValue ?? first.seconds)} earlier, now shows ${formatClock(first.seconds)}`;
    addHit(ctx, track, evidence);
  }
}

function splitUrl(pageUrl: string): { origin: string; path: string } {
  try {
    const url = new URL(pageUrl);
    return { origin: url.origin, path: url.pathname };
  } catch {
    return { origin: pageUrl, path: '' };
  }
}

async function startPolling(ctx: ScanContext): Promise<void> {
  const root = ctx.doc.body;
  if (!root) return;
  const { origin, path } = splitUrl(ctx.pageUrl);

  const tracks: Track[] = [];
  for (const block of textBlocks(root, ctx.isVisible)) {
    if (tracks.length >= MAX_TIMERS) break;
    if (block.text.length > 60) continue;
    if (parseCountdown(block.text) === null) continue;
    tracks.push({
      element: block.element,
      key: hashString(`${origin}${path}${cssPath(block.element)}`),
      samples: [],
      done: false,
    });
  }
  if (tracks.length === 0) return;

  if (!pagehideBound) {
    pagehideBound = true;
    window.addEventListener('pagehide', () => {
      if (lastCtx) flushSnapshot(lastCtx);
    });
  }

  let ticks = 0;
  poller = setInterval(() => {
    ticks++;
    const now = ctx.now();
    for (const track of tracks) {
      if (track.done) continue;
      if (!track.element.isConnected) {
        track.done = true;
        continue;
      }
      const text = normalizeText(track.element.textContent ?? '').slice(0, 60);
      const value = parseCountdown(text);
      if (value === null) {
        track.done = true;
        continue;
      }
      track.samples.push({ at: now, seconds: value });
      if (track.samples.length > 12) track.samples.shift();
    }
    if (ticks >= POLL_TICKS || tracks.every((track) => track.done)) {
      stopPoller();
      void finish(ctx, tracks);
    }
  }, POLL_MS);
}

export const timerReset: Detector = {
  id: 'timerReset',
  run(ctx) {
    if (lastCtx && lastCtx.pageUrl !== ctx.pageUrl) {
      stopPoller();
      known.clear();
    }
    for (const [id, hit] of known) {
      if (!hit.element.isConnected) known.delete(id);
    }
    lastCtx = ctx;
    if (poller === undefined) void startPolling(ctx);
    return [...known.values()];
  },
};

/** Tests only: clear module state so each case starts from scratch. */
export function resetTimerStateForTests(): void {
  stopPoller();
  known.clear();
  lastSavedAt.clear();
  snapshot = [];
  lastCtx = undefined;
}
