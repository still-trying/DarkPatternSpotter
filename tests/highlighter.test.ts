import { beforeEach, describe, expect, it } from 'vitest';
import * as highlighter from '../src/content/highlighter';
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
});
