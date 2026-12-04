import { describe, expect, it } from 'vitest';
import { buildReport, sortFindings, verdictText } from '../src/shared/report';
import type { Finding, TabState } from '../src/shared/types';

const finding = (overrides: Partial<Finding> = {}): Finding => ({
  id: 'falseUrgency:abc',
  detector: 'falseUrgency',
  category: 'false_urgency',
  severity: 'medium',
  confidence: 0.7,
  title: 'Possible false urgency',
  explanation: 'This claims very limited stock.',
  evidence: 'Only 2 left in stock',
  ...overrides,
});

const state = (findings: Finding[]): TabState => ({
  origin: 'https://example.test',
  path: '/checkout',
  scannedAt: Date.UTC(2026, 11, 4, 10, 0, 0),
  findings,
  score: 4,
  riskLabel: 'medium',
});

describe('verdictText', () => {
  it('handles none, one and many', () => {
    expect(verdictText(0)).toBe('No tricks spotted on this page');
    expect(verdictText(1)).toBe('1 possible trick on this page');
    expect(verdictText(4)).toBe('4 possible tricks on this page');
  });
});

describe('sortFindings', () => {
  it('puts the highest severity first', () => {
    const sorted = sortFindings([
      finding({ id: 'low', severity: 'low' }),
      finding({ id: 'high', severity: 'high' }),
      finding({ id: 'medium', severity: 'medium' }),
    ]);
    expect(sorted.map((f) => f.id)).toEqual(['high', 'medium', 'low']);
  });

  it('breaks ties by confidence', () => {
    const sorted = sortFindings([
      finding({ id: 'weak', confidence: 0.6 }),
      finding({ id: 'strong', confidence: 0.9 }),
    ]);
    expect(sorted.map((f) => f.id)).toEqual(['strong', 'weak']);
  });

  it('does not mutate the input array', () => {
    const findings = [finding({ id: 'a', severity: 'low' }), finding({ id: 'b', severity: 'high' })];
    sortFindings(findings);
    expect(findings.map((f) => f.id)).toEqual(['a', 'b']);
  });
});

describe('buildReport', () => {
  it('leads with the page, time and risk', () => {
    const report = buildReport(state([finding()]));
    expect(report.split('\n')[0]).toBe('# DarkPatternSpotter report');
    expect(report).toContain('Page: https://example.test/checkout');
    expect(report).toContain('Risk: medium (4/10)');
    expect(report).toContain('## Findings (1)');
  });

  it('includes the title, confidence, category label, evidence and why', () => {
    const report = buildReport(state([finding()]));
    expect(report).toContain('**Possible false urgency** (medium, confidence 0.70)');
    expect(report).toContain('resembles *False urgency*');
    expect(report).toContain('Evidence: "Only 2 left in stock"');
    expect(report).toContain('Why: This claims very limited stock.');
  });

  it('ends with the honest disclaimer', () => {
    const report = buildReport(state([finding()]));
    expect(report.endsWith('_Automated, possible findings only. Not legal advice._')).toBe(true);
  });

  it('handles a page with no findings', () => {
    const report = buildReport(state([]));
    expect(report).toContain('## Findings (0)');
    expect(report).toContain('Risk: medium (4/10)');
  });
});
