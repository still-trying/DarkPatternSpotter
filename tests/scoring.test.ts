import { describe, expect, it } from 'vitest';
import { riskLabel, scoreFindings } from '../src/shared/scoring';
import type { Finding } from '../src/shared/types';

const f = (severity: Finding['severity'], confidence: number): Finding => ({
  id: 'x',
  detector: 'falseUrgency',
  category: 'false_urgency',
  severity,
  confidence,
  title: 't',
  explanation: 'e',
  evidence: 'v',
});

describe('scoring', () => {
  it('is 0 with no findings', () => expect(scoreFindings([])).toBe(0));
  it('weights severity by confidence', () => expect(scoreFindings([f('high', 1)])).toBe(3));
  it(
    'caps at 10',
    () => expect(scoreFindings(Array.from({ length: 10 }, () => f('high', 1)))).toBe(10),
  );
  it('maps scores to labels', () => {
    expect(riskLabel(0)).toBe('none');
    expect(riskLabel(2)).toBe('low');
    expect(riskLabel(5)).toBe('medium');
    expect(riskLabel(8)).toBe('high');
  });
});
