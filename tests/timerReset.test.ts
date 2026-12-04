import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  POLL_MS,
  POLL_TICKS,
  formatClock,
  judgeReset,
  looksLikeCountdown,
  parseCountdown,
  resetTimerStateForTests,
  restartedWithinVisit,
  timerReset,
} from '../src/detectors/timerReset';
import type { TimerRecord } from '../src/detectors/types';
import { makeCtx, setBody } from './helpers';

const HOUR = 60 * 60 * 1000;

describe('parseCountdown', () => {
  it('reads hours, minutes and seconds', () => {
    expect(parseCountdown('02:14:09')).toBe(8049);
  });

  it('reads a countdown with a prefix', () => {
    expect(parseCountdown('Ends in 14:09')).toBe(849);
  });

  it('reads the "2h 14m 09s" form', () => {
    expect(parseCountdown('2h 14m 09s')).toBe(8049);
  });

  it('returns null for prices and text', () => {
    expect(parseCountdown('12.5 stars')).toBeNull();
    expect(parseCountdown('2024')).toBeNull();
    expect(parseCountdown('Sale')).toBeNull();
  });
});

describe('judgeReset', () => {
  const now = 1_800_000_000_000;
  const record = (lastValue: number, lastSeenAt: number): TimerRecord => ({
    firstSeenAt: lastSeenAt,
    firstValue: lastValue,
    lastSeenAt,
    lastValue,
  });

  it('is unknown on a first visit', () => {
    expect(judgeReset(undefined, 720, now)).toBe('unknown');
  });

  it('is unknown when the previous visit was under 30 s ago', () => {
    expect(judgeReset(record(720, now - 10_000), 700, now)).toBe('unknown');
  });

  it('is consistent when the timer kept counting down', () => {
    expect(judgeReset(record(720, now - 10 * 60_000), 120, now)).toBe('consistent');
  });

  it('is a reset when the same starting value comes back hours later', () => {
    expect(judgeReset(record(720, now - 3 * HOUR), 720, now)).toBe('reset');
  });
});

describe('countdown confirmation', () => {
  const sample = (seconds: number, at = 0): { at: number; seconds: number } => ({ at, seconds });

  it('accepts three steadily decreasing samples', () => {
    expect(looksLikeCountdown([sample(719), sample(718), sample(717)])).toBe(true);
  });

  it('rejects a frozen clock', () => {
    expect(looksLikeCountdown([sample(750), sample(750), sample(750)])).toBe(false);
  });

  it('rejects a clock that counts up, such as a wall clock', () => {
    expect(looksLikeCountdown([sample(750), sample(751), sample(752)])).toBe(false);
  });

  it('rejects a single sample', () => {
    expect(looksLikeCountdown([sample(719)])).toBe(false);
  });

  it('accepts a restarting timer and reports the restart', () => {
    const samples = [sample(5), sample(4), sample(3), sample(120), sample(119)];
    expect(looksLikeCountdown(samples)).toBe(true);
    expect(restartedWithinVisit(samples)).toBe(true);
  });

  it('reports no restart for a smooth countdown', () => {
    expect(restartedWithinVisit([sample(5), sample(4), sample(3)])).toBe(false);
  });
});

describe('formatClock', () => {
  it('pads to hh:mm:ss', () => {
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatClock(8049)).toBe('02:14:09');
  });
});

describe('timerReset polling', () => {
  beforeEach(() => {
    setBody('');
    resetTimerStateForTests();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T00:00:00Z'));
  });

  afterEach(() => {
    resetTimerStateForTests();
    vi.useRealTimers();
  });

  async function run(candidateText: string, prev: TimerRecord | undefined, ticks: string[]) {
    setBody(`<p>Offer ends in <span id="t">${candidateText}</span></p>`);
    const requestRescan = vi.fn();
    const set = vi.fn(async () => {});
    const ctx = makeCtx({
      requestRescan,
      now: () => Date.now(),
      timerStore: { get: async () => prev, set },
    });

    expect(await timerReset.run(ctx)).toHaveLength(0);

    const el = document.getElementById('t');
    for (let i = 0; i < POLL_TICKS; i++) {
      await vi.advanceTimersByTimeAsync(POLL_MS);
      const next = ticks[i];
      if (el && next !== undefined) el.textContent = next;
    }
    await vi.advanceTimersByTimeAsync(POLL_MS);
    return { ctx, requestRescan, set };
  }

  it('flags a countdown that starts again higher on a return visit', async () => {
    // Seen at 00:12:00 three hours ago; the same timer now shows 02:00:00.
    const prev: TimerRecord = {
      firstSeenAt: Date.now() - 3 * HOUR,
      firstValue: 720,
      lastSeenAt: Date.now() - 3 * HOUR,
      lastValue: 720,
    };
    const { ctx, requestRescan } = await run('02:00:00', prev, [
      '01:59:59',
      '01:59:58',
      '01:59:57',
      '01:59:56',
      '01:59:55',
      '01:59:54',
      '01:59:53',
      '01:59:52',
      '01:59:51',
      '01:59:50',
    ]);

    expect(requestRescan).toHaveBeenCalled();
    const hits = await timerReset.run(ctx);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.title).toBe('Possible resetting timer');
    expect(hits[0]?.severity).toBe('high');
    expect(hits[0]?.confidence).toBe(0.75);
    expect(hits[0]?.evidence).toContain('02:00:00');
  });

  it('does not flag a timer that kept counting down between visits', async () => {
    const prev: TimerRecord = {
      firstSeenAt: Date.now() - 2 * HOUR,
      firstValue: 780,
      lastSeenAt: Date.now() - 60_000,
      lastValue: 780,
    };
    const { ctx, requestRescan } = await run('00:12:00', prev, [
      '00:11:59',
      '00:11:58',
      '00:11:57',
      '00:11:56',
      '00:11:55',
      '00:11:54',
      '00:11:53',
      '00:11:52',
      '00:11:51',
      '00:11:50',
    ]);

    expect(requestRescan).not.toHaveBeenCalled();
    expect(await timerReset.run(ctx)).toHaveLength(0);
  });

  it('does not flag a frozen clock', async () => {
    setBody('<p>Local time <span id="t">12:30</span></p>');
    const requestRescan = vi.fn();
    const ctx = makeCtx({
      requestRescan,
      now: () => Date.now(),
      timerStore: { get: async () => undefined, set: async () => {} },
    });
    await timerReset.run(ctx);
    for (let i = 0; i < POLL_TICKS + 1; i++) await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(requestRescan).not.toHaveBeenCalled();
    expect(await timerReset.run(ctx)).toHaveLength(0);
  });

  it('reports the restart direction accurately and drops disconnected timer hits', async () => {
    const { ctx, requestRescan } = await run('00:00:05', undefined, [
      '00:00:04',
      '00:00:03',
      '00:02:00',
      '00:01:59',
      '00:01:58',
      '00:01:57',
      '00:01:56',
      '00:01:55',
      '00:01:54',
      '00:01:53',
    ]);

    expect(requestRescan).toHaveBeenCalled();
    const hits = await timerReset.run(ctx);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.evidence).toContain('from 00:00:03 to 00:02:00');

    hits[0]?.element.remove();
    expect(await timerReset.run(ctx)).toHaveLength(0);
  });

  it('clears previous hits when the page URL changes', async () => {
    const { ctx } = await run('00:00:05', undefined, [
      '00:00:04',
      '00:00:03',
      '00:02:00',
      '00:01:59',
      '00:01:58',
      '00:01:57',
      '00:01:56',
      '00:01:55',
      '00:01:54',
      '00:01:53',
    ]);
    expect(await timerReset.run(ctx)).toHaveLength(1);
    expect(await timerReset.run({ ...ctx, pageUrl: 'https://example.test/other' })).toHaveLength(0);
  });

  it('does not poll when the page has no countdown text', async () => {
    setBody('<p>No timer here, just a price of ₹499.</p>');
    const ctx = makeCtx({ timerStore: { get: async () => undefined, set: async () => {} } });
    expect(await timerReset.run(ctx)).toHaveLength(0);
    for (let i = 0; i < POLL_TICKS + 1; i++) await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(await timerReset.run(ctx)).toHaveLength(0);
  });
});
