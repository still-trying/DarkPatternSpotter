export type DetectorId =
  | 'falseUrgency'
  | 'preChecked'
  | 'confirmshaming'
  | 'buttonAsymmetry'
  | 'timerReset';

export type GuidelineCategory =
  | 'false_urgency'
  | 'basket_sneaking'
  | 'confirm_shaming'
  | 'interface_interference'
  | 'trick_question';

export type Severity = 'low' | 'medium' | 'high';
export type RiskLabel = 'none' | 'low' | 'medium' | 'high';

export interface Finding {
  id: string;
  detector: DetectorId;
  category: GuidelineCategory;
  severity: Severity;
  confidence: number; // 0..1
  title: string;
  explanation: string;
  evidence: string; // <= 120 chars of page text
}

export interface TabState {
  origin: string;
  path: string;
  scannedAt: number;
  findings: Finding[];
  score: number;
  riskLabel: RiskLabel;
}

export interface Settings {
  enabled: boolean;
  highlights: boolean;
  detectors: Record<DetectorId, boolean>;
  disabledOrigins: string[];
}
