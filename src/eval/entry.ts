import { toFinding, runDetectors } from '../detectors';
import { defaultIsVisible } from '../content/scanner';
import type { Finding, Settings } from '../shared/types';

declare global {
  interface Window {
    __DPS_scan: () => Promise<Finding[]>;
  }
}

// The harness needs no settings UI; timerReset stays off because it needs chrome.storage
// and a live 1 s poll, neither of which exists on a static saved page.
const EVAL_SETTINGS: Settings = {
  enabled: true,
  highlights: false,
  detectors: {
    falseUrgency: true,
    preChecked: true,
    confirmshaming: true,
    buttonAsymmetry: true,
    timerReset: false,
  },
  disabledOrigins: [],
};

window.__DPS_scan = async (): Promise<Finding[]> => {
  const ctx = {
    doc: document,
    now: () => Date.now(),
    pageUrl: location.href,
    isVisible: defaultIsVisible,
    requestRescan: () => {},
  };
  const hits = await runDetectors(ctx, EVAL_SETTINGS);
  return hits.map(toFinding);
};
