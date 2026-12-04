import type { DetectorId, Finding } from '../shared/types';

export interface DetectorHit extends Finding {
  element: Element;
}

export interface TimerRecord {
  firstSeenAt: number;
  firstValue: number;
  lastSeenAt: number;
  lastValue: number;
}

export interface TimerStore {
  get(key: string): Promise<TimerRecord | undefined>;
  set(key: string, record: TimerRecord): Promise<void>;
}

export interface ScanContext {
  doc: Document;
  now: () => number;
  pageUrl: string;
  isVisible: (el: Element) => boolean;
  requestRescan: () => void;
  timerStore?: TimerStore;
}

export interface Detector {
  id: DetectorId;
  run(ctx: ScanContext): DetectorHit[] | Promise<DetectorHit[]>;
}
