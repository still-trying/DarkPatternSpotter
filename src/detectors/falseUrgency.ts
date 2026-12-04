import type { Detector, DetectorHit } from './types';
import type { Severity } from '../shared/types';
import { clip, cssPath, hashString, textBlocks } from '../content/scanner';

interface Rule {
  name: string;
  re: RegExp;
  severity: Severity;
  confidence: number;
  why: string;
}

const RULES: Rule[] = [
  {
    name: 'low-stock',
    // "Only 2 left", "only 3 rooms available", "only 5 in stock"
    re: /\bonly\s+(\d{1,3})\s+(?:left|remaining|available|in stock|rooms?|seats?|tickets?|items?|pieces?|units?)\b/i,
    severity: 'medium',
    confidence: 0.7,
    why: 'This claims very limited stock. It may be true, but some sites show scarcity messages that are not tied to real inventory.',
  },
  {
    name: 'social-pressure',
    // "31 people are viewing this", "12 others have this in their cart"
    re: /\b(\d{1,4})\s+(?:people|others|users|customers|travell?ers|shoppers)\s+(?:are\s+)?(?:currently\s+)?(?:viewing|looking|watching|browsing|have\s+(?:this\s+)?in\s+their\s+(?:cart|basket))/i,
    severity: 'medium',
    confidence: 0.7,
    why: 'This suggests other people are about to buy, which can rush your decision. Check whether the number is explained anywhere.',
  },
  {
    name: 'time-pressure',
    // "hurry", "limited time", "ends soon/today/tonight", "last chance", "selling fast"
    re: /\b(?:hurry|act (?:now|fast)|limited[- ]time|ends (?:soon|today|tonight)|last chance|selling fast|almost (?:gone|sold out)|don'?t miss out|offer expires)\b/i,
    severity: 'low',
    confidence: 0.5,
    why: 'This wording pushes you to decide quickly. Look for a real end date before treating it as a deadline.',
  },
];

export const falseUrgency: Detector = {
  id: 'falseUrgency',
  run(ctx) {
    const hits: DetectorHit[] = [];
    const root = ctx.doc.body;
    if (!root) return hits;
    for (const block of textBlocks(root, ctx.isVisible)) {
      const rule = RULES.find((r) => r.re.test(block.text));
      if (!rule) continue;
      hits.push({
        id: `falseUrgency:${hashString(cssPath(block.element) + rule.name)}`,
        detector: 'falseUrgency',
        category: 'false_urgency',
        severity: rule.severity,
        confidence: rule.confidence,
        title: 'Possible false urgency',
        explanation: rule.why,
        evidence: clip(block.text),
        element: block.element,
      });
      if (hits.length >= 20) break; // cap noise on very long pages
    }
    return hits;
  },
};
