import type { Detector, DetectorHit } from './types';
import { predictProba, THRESHOLD } from '../ml/classifier';
import { clip, cssPath, hashString, normalizeText } from '../content/scanner';

// Rule fallbacks for very recognisable guilt phrasing.
const RULES: RegExp[] = [
  /^no,? thanks?,? i (?:don'?t|do not|prefer|would rather|hate|like|want)\b/i,
  /\bi'?ll (?:pay|stay|miss|go) (?:full price|unprepared|without)\b/i,
  /\bno,? i (?:don'?t|do not) (?:want|like|need) (?:to )?(?:save|savings|discounts?|deals?|free)/i,
];

// Floor above model.json's 0.297 (B-020): scores in 0.30..0.50 fire on ordinary links.
export const MIN_SCORE = 0.6;

const CANDIDATES = 'button, a[href], [role="button"], input[type="button"], input[type="submit"]';

function textOf(el: Element): string {
  const value = el instanceof HTMLInputElement ? el.value : (el.textContent ?? '');
  return normalizeText(value);
}

export const confirmshaming: Detector = {
  id: 'confirmshaming',
  run(ctx) {
    const hits: DetectorHit[] = [];
    for (const el of Array.from(ctx.doc.querySelectorAll(CANDIDATES)).slice(0, 300)) {
      const text = textOf(el);
      const words = text.split(' ').length;
      if (words < 3 || words > 14 || text.length > 120) continue;
      if (!ctx.isVisible(el)) continue;
      const ruleHit = RULES.some((r) => r.test(text));
      const p = predictProba(text);
      if (!ruleHit && p < Math.max(THRESHOLD, MIN_SCORE)) continue;
      hits.push({
        id: `confirmshaming:${hashString(cssPath(el) + text)}`,
        detector: 'confirmshaming',
        category: 'confirm_shaming',
        severity: 'medium',
        confidence: ruleHit ? 0.9 : Math.min(0.95, Math.max(0.5, p)),
        title: 'Possible guilt-tripping wording',
        explanation:
          'This option is worded to make declining feel foolish or shameful. You can decline without agreeing with the wording.',
        evidence: clip(text),
        element: el,
      });
    }
    return hits;
  },
};
