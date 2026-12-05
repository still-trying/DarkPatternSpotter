import { beforeEach, describe, expect, it } from 'vitest';
import * as highlighter from '../src/content/highlighter';
import { observeDom } from '../src/content/observer';
import { OVERLAY_HOST_ID } from '../src/content/scanner';
import type { DetectorHit } from '../src/detectors/types';

// Uses the existing paragraph so the "page markup untouched" assertion measures only
// what the highlighter adds, never what the test itself injected.
function makeHit(): DetectorHit {
  const p = document.querySelector('p') ?? document.body;
  return {
    id: 'falseUrgency:test',
    detector: 'falseUrgency',
    category: 'false_urgency',
    severity: 'medium',
    confidence: 0.7,
    title: 'Possible false urgency',
    explanation: 'Test explanation.',
    evidence: 'Only 2 left in stock',
    element: p,
  };
}

// The overlay is the only element we may add to a page (AGENTS §3), so these tests
// fence it: one host, closed root, and page markup left exactly as it was.
describe('highlighter', () => {
  beforeEach(() => {
    document.body.innerHTML = '<p>Only 2 left in stock</p>';
    highlighter.clear();
  });

  it('adds exactly one overlay host and leaves the page markup untouched', () => {
    const before = document.body.innerHTML;
    highlighter.render([makeHit()], true);
    expect(document.documentElement.querySelectorAll(`#${OVERLAY_HOST_ID}`)).toHaveLength(1);
    expect(document.body.innerHTML).toBe(before);
  });

  it('reuses the same host across repeated renders', () => {
    highlighter.render([], true);
    highlighter.render([], true);
    expect(document.documentElement.querySelectorAll(`#${OVERLAY_HOST_ID}`)).toHaveLength(1);
  });

  it('uses a closed shadow root so page scripts cannot reach the overlay', () => {
    highlighter.render([], true);
    const host = document.getElementById(OVERLAY_HOST_ID);
    expect(host).not.toBeNull();
    expect(host?.shadowRoot).toBeNull();
  });

  it('keeps the host passive so page clicks are not intercepted', () => {
    highlighter.render([], true);
    const host = document.getElementById(OVERLAY_HOST_ID);
    expect(host?.style.pointerEvents).toBe('none');
  });

  it('does not throw when highlights are disabled', () => {
    expect(() => highlighter.render([makeHit()], false)).not.toThrow();
  });

  it('ignores a focus request for a finding it does not have', () => {
    highlighter.render([makeHit()], true);
    expect(() => highlighter.focusFinding('does-not-exist')).not.toThrow();
  });

  it('can be cleared before anything was rendered', () => {
    expect(() => highlighter.clear()).not.toThrow();
  });

  it('keeps badges and tooltips inside the viewport and off the target element', () => {
    const mid = highlighter.computePlacement({ left: 100, top: 100, width: 200, height: 40 }, 1280, 900);
    expect(mid.boxTop + mid.badgeTop + 22).toBeLessThanOrEqual(100);
    expect(mid.tipLeft).toBe(0);
    expect(mid.flipTipUp).toBe(false);

    const topCheckbox = highlighter.computePlacement({ left: 8, top: 0, width: 180, height: 20 }, 1280, 900);
    expect(topCheckbox.boxTop + topCheckbox.badgeTop).toBeGreaterThanOrEqual(20);

    const topFlush = highlighter.computePlacement({ left: 0, top: 0, width: 1280, height: 80 }, 1280, 900);
    expect(topFlush.boxLeft + topFlush.badgeLeft).toBeGreaterThanOrEqual(2);
    expect(topFlush.boxTop + topFlush.badgeTop).toBeGreaterThanOrEqual(2);
    expect(topFlush.boxLeft + topFlush.tipLeft).toBeGreaterThanOrEqual(8);

    const rightEdge = highlighter.computePlacement({ left: 1180, top: 100, width: 90, height: 30 }, 1280, 900);
    expect(rightEdge.boxLeft + rightEdge.tipLeft + 260).toBeLessThanOrEqual(1280 - 8);

    const bottomEdge = highlighter.computePlacement({ left: 40, top: 830, width: 400, height: 60 }, 1280, 900);
    expect(bottomEdge.flipTipUp).toBe(true);
  });
});

describe('observeDom', () => {
  it('does not throw when document.body is null', () => {
    const original = Object.getOwnPropertyDescriptor(Document.prototype, 'body');
    Object.defineProperty(document, 'body', { value: null, configurable: true });
    try {
      expect(() => observeDom(() => {})()).not.toThrow();
    } finally {
      if (original) Object.defineProperty(document, 'body', original);
      else delete (document as { body?: unknown }).body;
    }
  });
});
