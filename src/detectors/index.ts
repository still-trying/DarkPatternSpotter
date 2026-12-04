import type { Settings, Finding } from '../shared/types';
import type { Detector, DetectorHit, ScanContext } from './types';
import { falseUrgency } from './falseUrgency';
import { preChecked } from './preChecked';
import { confirmshaming } from './confirmshaming';
import { buttonAsymmetry } from './buttonAsymmetry';
import { timerReset } from './timerReset';

const REGISTRY: Detector[] = [
  falseUrgency,
  preChecked,
  confirmshaming,
  buttonAsymmetry,
  timerReset,
];

export function toFinding(hit: DetectorHit): Finding {
  const { element, ...finding } = hit;
  void element; // DOM nodes cannot be sent in messages
  return finding;
}

export async function runDetectors(
  ctx: ScanContext,
  settings: Settings,
  // Overridable so tests can prove failure isolation without a real browser.
  registry: Detector[] = REGISTRY,
): Promise<DetectorHit[]> {
  const all: DetectorHit[] = [];
  for (const detector of registry) {
    if (!settings.detectors[detector.id]) continue;
    try {
      all.push(...(await detector.run(ctx)));
    } catch (err) {
      console.warn(`[DPS] detector ${detector.id} failed`, err);
    }
    await new Promise((r) => setTimeout(r, 0)); // yield so the page stays responsive
  }
  const byId = new Map<string, DetectorHit>();
  for (const hit of all) if (!byId.has(hit.id)) byId.set(hit.id, hit);
  return [...byId.values()];
}
