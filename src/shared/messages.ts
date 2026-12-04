import type { DetectorId, Finding, GuidelineCategory, RiskLabel, Severity, TabState } from './types';

// Message contracts (ARCHITECTURE §7). Nothing crosses an extension boundary without passing a guard.

export interface ScanResultMessage {
  type: 'SCAN_RESULT';
  state: TabState;
}

export interface RescanMessage {
  type: 'RESCAN';
}

export interface FocusFindingMessage {
  type: 'FOCUS_FINDING';
  id: string;
}

export interface SetHighlightsMessage {
  type: 'SET_HIGHLIGHTS';
  on: boolean;
}

/** content → background */
export type InboundMessage = ScanResultMessage;
/** popup → content */
export type OutboundMessage = RescanMessage | FocusFindingMessage | SetHighlightsMessage;

const DETECTOR_IDS: DetectorId[] = [
  'falseUrgency',
  'preChecked',
  'confirmshaming',
  'buttonAsymmetry',
  'timerReset',
];
const CATEGORIES: GuidelineCategory[] = [
  'false_urgency',
  'basket_sneaking',
  'confirm_shaming',
  'interface_interference',
  'trick_question',
];
const SEVERITIES: Severity[] = ['low', 'medium', 'high'];
const RISK_LABELS: RiskLabel[] = ['none', 'low', 'medium', 'high'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

/** Findings arrive from a page we do not control, so every field is checked, not trusted. */
export function isFinding(value: unknown): value is Finding {
  if (!isRecord(value)) return false;
  return (
    typeof value['id'] === 'string' &&
    isOneOf(DETECTOR_IDS, value['detector']) &&
    isOneOf(CATEGORIES, value['category']) &&
    isOneOf(SEVERITIES, value['severity']) &&
    typeof value['confidence'] === 'number' &&
    typeof value['title'] === 'string' &&
    typeof value['explanation'] === 'string' &&
    typeof value['evidence'] === 'string'
  );
}

export function isTabState(value: unknown): value is TabState {
  if (!isRecord(value)) return false;
  const findings = value['findings'];
  return (
    typeof value['origin'] === 'string' &&
    typeof value['path'] === 'string' &&
    typeof value['scannedAt'] === 'number' &&
    typeof value['score'] === 'number' &&
    isOneOf(RISK_LABELS, value['riskLabel']) &&
    Array.isArray(findings) &&
    findings.every(isFinding)
  );
}

export function isScanResultMessage(value: unknown): value is ScanResultMessage {
  return isRecord(value) && value['type'] === 'SCAN_RESULT' && isTabState(value['state']);
}

export function isRescanMessage(value: unknown): value is RescanMessage {
  return isRecord(value) && value['type'] === 'RESCAN';
}

export function isFocusFindingMessage(value: unknown): value is FocusFindingMessage {
  return isRecord(value) && value['type'] === 'FOCUS_FINDING' && typeof value['id'] === 'string';
}

export function isSetHighlightsMessage(value: unknown): value is SetHighlightsMessage {
  return isRecord(value) && value['type'] === 'SET_HIGHLIGHTS' && typeof value['on'] === 'boolean';
}
