import type { Detector, DetectorHit } from './types';
import { clip, cssPath, hashString, normalizeText } from '../content/scanner';

export interface RGB {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface Prominence {
  area: number;
  contrast: number;
  filled: boolean;
  fontSize: number;
  fontWeight: number;
}

// Tunable constant. Phase 9 records any change in MEMORY.md's tuning log.
export const RATIO_THRESHOLD = 2.5;

const WHITE: RGB = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: RGB = { r: 0, g: 0, b: 0, a: 1 };

const CONTAINERS =
  '[role="dialog"], [aria-modal="true"], dialog[open], [id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [class*="modal" i], [class*="popup" i]';
const CLICKABLE = 'button, a[href], [role="button"]';

const ACCEPT_RE = /\b(accept|agree|allow|ok|okay|yes|continue|got it|subscribe|sign up|join|get)\b/i;
const DECLINE_RE = /\b(reject|decline|deny|refuse|no thanks?|no,? thanks?|not now|skip|maybe later|dismiss|close|cancel|no)\b/i;

/** Parses the `rgb()`/`rgba()` strings `getComputedStyle` returns. Null for anything else. */
export function parseColor(css: string): RGB | null {
  const m = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*(?:(?:,|\/)\s*([\d.]+)\s*)?\)$/.exec(
    css.trim(),
  );
  if (!m) return null;
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] === undefined ? 1 : Number(m[4]),
  };
}

/** WCAG relative luminance. */
export function relativeLuminance(c: RGB): number {
  const channel = (v: number): number => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/** WCAG contrast ratio: 1:1 for equal colours, 21:1 for black on white. */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function prominenceScore(m: Prominence): number {
  const areaScore = Math.min(m.area / 10000, 3); // 100x100 px -> 1
  const contrastScore = Math.min((m.contrast - 1) / 4, 3); // ratio 1 -> 0, 13 -> 3
  const fillScore = m.filled ? 2 : 0; // solid background vs link-like
  const fontScore = (m.fontSize / 16) * (m.fontWeight >= 600 ? 1.5 : 1);
  return areaScore + contrastScore + fillScore + fontScore;
}

/** +1 on both sides so a zero score cannot divide by zero. */
export function asymmetryRatio(acceptScore: number, declineScore: number): number {
  return (acceptScore + 1) / (declineScore + 1);
}

/** 0.6 base, +0.2 for a very lopsided pair, +0.1 when declining is a plain link. */
export function asymmetryConfidence(ratio: number, declineIsPlainLink: boolean): number {
  return 0.6 + (ratio >= 4 ? 0.2 : 0) + (declineIsPlainLink ? 0.1 : 0);
}

/** Nearest ancestor (or the element) with a background alpha above 0.5. */
function effectiveBackground(el: Element, fallback: RGB, maxLevels = 6): RGB {
  let cur: Element | null = el;
  let levels = 0;
  while (cur && levels < maxLevels) {
    const bg = parseColor(getComputedStyle(cur).backgroundColor);
    if (bg && bg.a > 0.5) return bg;
    cur = cur.parentElement;
    levels++;
  }
  return fallback;
}

function metricsFor(el: Element, containerBg: RGB): Prominence {
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const bg = effectiveBackground(el, containerBg);
  const fg = parseColor(style.color) ?? BLACK;
  return {
    area: rect.width * rect.height,
    contrast: contrastRatio(fg, bg),
    filled: bg.a > 0.5 && contrastRatio(bg, containerBg) >= 1.1,
    fontSize: Number.parseFloat(style.fontSize) || 0,
    fontWeight: Number.parseInt(style.fontWeight, 10) || 400,
  };
}

function textOf(el: Element): string {
  return normalizeText(el.textContent ?? '');
}

export const buttonAsymmetry: Detector = {
  id: 'buttonAsymmetry',
  run(ctx) {
    const hits: DetectorHit[] = [];
    for (const container of Array.from(ctx.doc.querySelectorAll(CONTAINERS)).slice(0, 40)) {
      if (hits.length >= 3) break;
      if (!ctx.isVisible(container)) continue;
      const clickables = Array.from(container.querySelectorAll(CLICKABLE)).filter((el) =>
        ctx.isVisible(el),
      );
      if (clickables.length < 2) continue;

      const accept = clickables.find((el) => ACCEPT_RE.test(textOf(el)));
      const decline = clickables.find((el) => el !== accept && DECLINE_RE.test(textOf(el)));
      if (!accept || !decline) continue; // a missing decline option is a later stretch goal

      const containerBg = effectiveBackground(container, WHITE);
      const acceptScore = prominenceScore(metricsFor(accept, containerBg));
      const declineMetrics = metricsFor(decline, containerBg);
      const ratio = asymmetryRatio(acceptScore, prominenceScore(declineMetrics));
      if (ratio < RATIO_THRESHOLD) continue;

      const declineIsPlainLink = decline.tagName === 'A' && !declineMetrics.filled;
      const acceptText = textOf(accept);
      const declineText = textOf(decline);
      hits.push({
        id: `buttonAsymmetry:${hashString(cssPath(decline) + acceptText)}`,
        detector: 'buttonAsymmetry',
        category: 'interface_interference',
        severity: 'medium',
        confidence: asymmetryConfidence(ratio, declineIsPlainLink),
        title: 'Possible lopsided choice',
        explanation:
          'The option to agree stands out much more than the option to decline, which can steer you toward agreeing.',
        evidence: clip(`Agree: "${acceptText}" vs decline: "${declineText}"`),
        element: decline,
      });
    }
    return hits;
  },
};
