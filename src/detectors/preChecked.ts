import type { Detector, DetectorHit } from './types';
import { clip, cssPath, hashString, labelTextFor, normalizeText } from '../content/scanner';

// Paid or consent-related add-on words in a checkbox label.
const ADDON_RE =
  /\b(insurance|protection(?: plan)?|warranty|donat(?:e|ion)|charity|subscri(?:be|ption)|newsletter|membership|trial|auto[- ]?renew|add[- ]?on|premium|priority|extended|coverage)\b/i;
// Price signals: currency symbol/amount, or "per month/year".
const PRICE_RE = /(?:₹|rs\.?|inr|\$|€|£)\s?\d|\bper (?:month|year)\b|\/(?:mo|month|yr|year)\b/i;
// Checkout-like pages.
const CONTEXT_RE =
  /(checkout|cart|basket|payment|booking|order|review|summary|passenger|traveller|billing)/i;
// Marketing-only wording (lower severity).
const MARKETING_RE = /\b(newsletter|offers|deals|promotions?|updates)\b/i;

// Boxes the user has changed themselves are never flagged.
const touched = new WeakSet<Element>();
if (typeof document !== 'undefined') {
  document.addEventListener(
    'change',
    (e) => {
      if (e.isTrusted && e.target instanceof Element) touched.add(e.target);
    },
    true,
  );
}

export const preChecked: Detector = {
  id: 'preChecked',
  run(ctx) {
    const hits: DetectorHit[] = [];
    const contextual = CONTEXT_RE.test(ctx.pageUrl) || CONTEXT_RE.test(ctx.doc.title);
    const inputs = ctx.doc.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    for (const input of Array.from(inputs).slice(0, 300)) {
      if (!input.checked || input.disabled || touched.has(input)) continue;
      const label = labelTextFor(input).slice(0, 200);
      if (!label || !ADDON_RE.test(label)) continue;
      const target = input.closest('label') ?? input.parentElement ?? input;
      if (!ctx.isVisible(target) && !ctx.isVisible(input)) continue;

      const priced =
        PRICE_RE.test(label) ||
        PRICE_RE.test(normalizeText(target.textContent ?? '').slice(0, 200));
      const marketingOnly = MARKETING_RE.test(label) && !priced;
      const severity = priced ? 'high' : marketingOnly ? 'low' : 'medium';
      const confidence = priced && contextual ? 0.9 : priced ? 0.8 : contextual ? 0.7 : 0.5;

      hits.push({
        id: `preChecked:${hashString(cssPath(input) + label)}`,
        detector: 'preChecked',
        category: 'basket_sneaking',
        severity,
        confidence,
        title: 'Possible pre-ticked add-on',
        explanation: priced
          ? 'This extra is already ticked and appears to cost money. You may pay for it unless you untick it.'
          : 'This option is already ticked for you. Check what you are agreeing to before continuing.',
        evidence: clip(label),
        element: target,
      });
    }
    return hits;
  },
};
