import { describe, expect, it } from 'vitest';
import { prune } from '../src/content/timerStore';
import type { TimerRecord } from '../src/detectors/types';

const DAY = 24 * 60 * 60 * 1000;

const record = (lastSeenAt: number): TimerRecord => ({
  firstSeenAt: lastSeenAt,
  firstValue: 720,
  lastSeenAt,
  lastValue: 720,
});

describe('prune', () => {
  const now = 1_800_000_000_000;

  it('drops entries older than 7 days', () => {
    const out = prune({ stale: record(now - 8 * DAY), fresh: record(now - 1000) }, now);
    expect(Object.keys(out)).toEqual(['fresh']);
  });

  it('keeps at most 200 entries, dropping the oldest by lastSeenAt', () => {
    const records: Record<string, TimerRecord> = {};
    for (let i = 0; i < 205; i++) records[`k${i}`] = record(now - i * 1000);
    const out = prune(records, now);
    expect(Object.keys(out)).toHaveLength(200);
    expect(out['k0']).toBeDefined();
    expect(out['k204']).toBeUndefined();
  });

  it('keeps everything when nothing is stale or overflowing', () => {
    const out = prune({ a: record(now), b: record(now - 5000) }, now);
    expect(Object.keys(out).sort()).toEqual(['a', 'b']);
  });

  it('returns an empty object for an empty store', () => {
    expect(prune({}, now)).toEqual({});
  });
});
