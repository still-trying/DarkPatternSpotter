import type { TimerRecord, TimerStore } from '../detectors/types';

const KEY = 'timers';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 200;

type Records = Record<string, TimerRecord>;

/** Numbers only: drop entries older than 7 days, then keep the 200 most recently seen. */
export function prune(
  records: Records,
  nowMs: number,
  maxAgeMs = MAX_AGE_MS,
  maxEntries = MAX_ENTRIES,
): Records {
  const fresh = Object.entries(records).filter(([, record]) => nowMs - record.lastSeenAt <= maxAgeMs);
  fresh.sort((a, b) => b[1].lastSeenAt - a[1].lastSeenAt);
  return Object.fromEntries(fresh.slice(0, maxEntries));
}

async function readAll(): Promise<Records> {
  const stored: Record<string, unknown> = await chrome.storage.local.get(KEY);
  const records = stored[KEY];
  return typeof records === 'object' && records !== null ? (records as Records) : {};
}

export const timerStore: TimerStore = {
  async get(key) {
    const records = await readAll();
    return records[key];
  },
  async set(key, record) {
    const records = await readAll();
    records[key] = record;
    await chrome.storage.local.set({ [KEY]: prune(records, Date.now()) });
  },
};
