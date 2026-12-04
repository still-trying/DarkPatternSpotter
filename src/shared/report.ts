import type { Finding, Severity, TabState } from './types';
import { CATEGORY_LABEL } from './guidelines';

const SEVERITY_RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1 };

/** Highest severity first, then the most confident. Never mutates the input. */
export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const bySeverity = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    return bySeverity !== 0 ? bySeverity : b.confidence - a.confidence;
  });
}

/** Copy deck (DESIGN.md §9), sentence case, never a legal claim. */
export function verdictText(count: number): string {
  if (count === 0) return 'No tricks spotted on this page';
  if (count === 1) return '1 possible trick on this page';
  return `${count} possible tricks on this page`;
}

export function buildReport(state: TabState): string {
  const lines: string[] = [
    '# DarkPatternSpotter report',
    `Page: ${state.origin}${state.path}  |  Scanned: ${new Date(state.scannedAt).toISOString()}  |  Risk: ${state.riskLabel} (${state.score}/10)`,
    '',
    `## Findings (${state.findings.length})`,
  ];
  for (const finding of sortFindings(state.findings)) {
    lines.push(
      `- **${finding.title}** (${finding.severity}, confidence ${finding.confidence.toFixed(2)}) resembles *${CATEGORY_LABEL[finding.category]}*`,
      `  - Evidence: "${finding.evidence}"`,
      `  - Why: ${finding.explanation}`,
    );
  }
  lines.push('', '_Automated, possible findings only. Not legal advice._');
  return lines.join('\n');
}
