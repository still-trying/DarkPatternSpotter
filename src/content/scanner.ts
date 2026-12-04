export const OVERLAY_HOST_ID = 'dps-overlay-host';
const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'SVG',
  'CANVAS',
  'IFRAME',
  'TEMPLATE',
]);

/** Collapse whitespace and normalise curly apostrophes (matches the Python trainer). */
export function normalizeText(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function clip(s: string, max = 120): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** FNV-1a 32-bit hash -> short base36 string. Used for stable finding ids. */
export function hashString(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Short CSS-like path to an element, used only to build stable ids. */
export function cssPath(el: Element, maxDepth = 6): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && parts.length < maxDepth) {
    const node: Element = cur;
    const tag = node.tagName.toLowerCase();
    if (node.id) {
      parts.unshift(`${tag}#${node.id}`);
      break;
    }
    const parent: Element | null = node.parentElement;
    if (!parent) {
      parts.unshift(tag);
      break;
    }
    const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
    parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(node) + 1})` : tag);
    cur = parent;
  }
  return parts.join('>');
}

/** Real-browser visibility check. Unit tests inject `() => true` instead (jsdom has no layout). */
export function defaultIsVisible(el: Element): boolean {
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/** Text of the <label>, aria-label, or aria-labelledby for an input; falls back to its parent's text. */
export function labelTextFor(input: HTMLInputElement): string {
  const parts: string[] = [];
  if (input.labels) for (const l of Array.from(input.labels)) parts.push(l.textContent ?? '');
  const aria = input.getAttribute('aria-label');
  if (aria) parts.push(aria);
  const by = input.getAttribute('aria-labelledby');
  if (by) {
    for (const id of by.split(/\s+/)) {
      parts.push(input.ownerDocument.getElementById(id)?.textContent ?? '');
    }
  }
  if (!parts.some((p) => p.trim())) parts.push(input.parentElement?.textContent ?? '');
  return normalizeText(parts.join(' '));
}

export interface TextBlock {
  element: Element;
  text: string;
}

/**
 * Yields small, visible blocks of text. We start from text nodes, then climb up to 2 parents
 * until the element has >= 3 words, so "Only <b>2</b> left" is seen as one phrase.
 */
export function* textBlocks(
  root: Element,
  isVisible: (el: Element) => boolean,
  maxNodes = 20000,
): Generator<TextBlock> {
  const ownerDoc = root.ownerDocument;
  if (!ownerDoc) return;
  const walker = ownerDoc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  let count = 0;
  for (let n = walker.nextNode(); n && count < maxNodes; n = walker.nextNode(), count++) {
    const raw = n.nodeValue;
    if (!raw || raw.trim().length < 2) continue;
    let el: Element | null = n.parentElement;
    if (!el || SKIP_TAGS.has(el.tagName.toUpperCase()) || el.closest(`#${OVERLAY_HOST_ID}`)) {
      continue;
    }
    let climbs = 0;
    // Never climb into root, <body>, or <html>, or short phrases will outline the whole page.
    while (
      el !== root &&
      el.parentElement &&
      el.parentElement !== root &&
      el.parentElement !== ownerDoc.body &&
      el.parentElement !== ownerDoc.documentElement &&
      climbs < 2 &&
      normalizeText(el.textContent ?? '').split(' ').length < 3
    ) {
      el = el.parentElement;
      climbs++;
    }
    if (seen.has(el)) continue;
    seen.add(el);
    const text = normalizeText(el.textContent ?? '');
    if (text.length < 4 || text.length > 200) continue;
    if (!isVisible(el)) continue;
    yield { element: el, text };
  }
}
