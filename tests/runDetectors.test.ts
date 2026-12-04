import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runDetectors, toFinding } from '../src/detectors';
import type { Detector } from '../src/detectors/types';
import { DEFAULT_SETTINGS } from '../src/shared/settings';
import { makeCtx, setBody } from './helpers';

const fine: Detector = {
  id: 'preChecked',
  run: (ctx) => [
    {
      id: 'preChecked:fixed',
      detector: 'preChecked',
      category: 'basket_sneaking',
      severity: 'medium',
      confidence: 0.6,
      title: 'Possible pre-ticked add-on',
      explanation: 'Test hit.',
      evidence: 'test',
      element: ctx.doc.body,
    },
  ],
};

const boom: Detector = {
  id: 'falseUrgency',
  run: () => {
    throw new Error('detector exploded');
  },
};

describe('runDetectors', () => {
  beforeEach(() => {
    setBody('');
    vi.restoreAllMocks();
  });

  it('returns a real finding for scarcity wording and keeps its element', async () => {
    setBody('<p>Only 2 left in stock</p>');
    const hits = await runDetectors(makeCtx(), DEFAULT_SETTINGS);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.element.tagName).toBe('P');
    expect(hits[0]?.title).toBe('Possible false urgency');
  });

  it('returns nothing on a page without urgency wording', async () => {
    setBody('<p>Just a paragraph.</p>');
    expect(await runDetectors(makeCtx(), DEFAULT_SETTINGS)).toHaveLength(0);
  });

  it('keeps running after a detector throws, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setBody('<p>Only 2 left in stock</p>');
    const hits = await runDetectors(makeCtx(), DEFAULT_SETTINGS, [boom, fine]);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.detector).toBe('preChecked');
    expect(warn).toHaveBeenCalledWith('[DPS] detector falseUrgency failed', expect.any(Error));
  });

  it('de-duplicates hits that share an id', async () => {
    setBody('<p>Only 2 left in stock</p>');
    const hits = await runDetectors(makeCtx(), DEFAULT_SETTINGS, [fine, fine]);
    expect(hits).toHaveLength(1);
  });

  it('skips a detector that settings disable', async () => {
    setBody('<p>Only 2 left in stock</p>');
    expect(await runDetectors(makeCtx(), DEFAULT_SETTINGS)).toHaveLength(1);
    const settings = {
      ...DEFAULT_SETTINGS,
      detectors: { ...DEFAULT_SETTINGS.detectors, falseUrgency: false },
    };
    expect(await runDetectors(makeCtx(), settings)).toHaveLength(0);
  });

  it('strips the DOM node so findings are safe to send in a message', async () => {
    setBody('<p>Only 2 left in stock</p>');
    const [hit] = await runDetectors(makeCtx(), DEFAULT_SETTINGS);
    expect(hit).toBeDefined();
    if (!hit) return;
    const finding = toFinding(hit);
    expect('element' in finding).toBe(false);
    expect(Object.keys(finding).sort()).toEqual([
      'category',
      'confidence',
      'detector',
      'evidence',
      'explanation',
      'id',
      'severity',
      'title',
    ]);
  });
});
