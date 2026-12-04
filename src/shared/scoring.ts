import type { Finding, RiskLabel, TabState } from './types';

const WEIGHT = { low: 1, medium: 2, high: 3 } as const;

export function scoreFindings(findings: Finding[]): number {
  const raw = findings.reduce((sum, f) => sum + WEIGHT[f.severity] * f.confidence, 0);
  return Math.min(10, Math.round(raw));
}

export function riskLabel(score: number): RiskLabel {
  if (score === 0) return 'none';
  if (score <= 3) return 'low';
  if (score <= 6) return 'medium';
  return 'high';
}

export function buildTabState(
  loc: Pick<Location, 'origin' | 'pathname'>,
  findings: Finding[],
): TabState {
  const score = scoreFindings(findings);
  return {
    origin: loc.origin,
    path: loc.pathname,
    scannedAt: Date.now(),
    findings,
    score,
    riskLabel: riskLabel(score),
  };
}
