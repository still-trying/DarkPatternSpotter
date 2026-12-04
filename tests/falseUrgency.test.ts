import { beforeEach, describe, expect, it } from 'vitest';
import { falseUrgency } from '../src/detectors/falseUrgency';
import { makeCtx, setBody } from './helpers';

describe('falseUrgency', () => {
  beforeEach(() => setBody(''));

  it('flags low-stock wording split across elements', async () => {
    setBody('<p>Only <b>2</b> left in stock</p>');
    const hits = await falseUrgency.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.title).toBe('Possible false urgency');
    expect(hits[0]?.category).toBe('false_urgency');
    expect(hits[0]?.severity).toBe('medium');
    expect(hits[0]?.evidence).toBe('Only 2 left in stock');
  });

  it('flags social-pressure wording', async () => {
    setBody('<span>31 people are viewing this right now</span>');
    const hits = await falseUrgency.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('medium');
    expect(hits[0]?.confidence).toBe(0.7);
  });

  it('flags time-pressure wording', async () => {
    setBody('<p>Hurry, selling fast!</p>');
    const hits = await falseUrgency.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('low');
    expect(hits[0]?.confidence).toBe(0.5);
  });

  it('flags two blocks separately with different ids', async () => {
    setBody('<p>Only 2 left in stock</p><p>31 people are viewing this</p>');
    const hits = await falseUrgency.run(makeCtx());
    expect(hits).toHaveLength(2);
    expect(hits[0]?.id).not.toBe(hits[1]?.id);
  });

  it('ignores wording that is not urgency', async () => {
    const negatives = [
      '<p>Available in blue only</p>',
      '<p>We have been open for 12 years</p>',
      '<p>Read about our returns policy</p>',
      '<p>Only the best materials, nothing less.</p>',
    ];
    for (const html of negatives) {
      setBody(html);
      expect(await falseUrgency.run(makeCtx())).toHaveLength(0);
    }
  });

  it('flags the guideline wording examples', async () => {
    const examples = [
      '<p>Only 3 left</p>',
      '<p>12 people are viewing this</p>',
      '<p>Ends soon</p>',
      '<p>Selling fast</p>',
    ];
    for (const html of examples) {
      setBody(html);
      expect(await falseUrgency.run(makeCtx())).toHaveLength(1);
    }
  });

  // Regression test for B-008: short phrases must stay on their block, not climb to BODY/HTML.
  it('keeps a two-word phrase on its own element instead of climbing to BODY or HTML', async () => {
    setBody('<p>Ends soon</p>');
    const hits = await falseUrgency.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.element.tagName).toBe('P');

    setBody('<span><b>Ends</b> soon</span>');
    const nestedHits = await falseUrgency.run(makeCtx());
    expect(nestedHits).toHaveLength(1);
    expect(nestedHits[0]?.element.tagName).toBe('SPAN');
  });

  it('ignores hidden text', async () => {
    setBody('<p>Only 2 left in stock</p>');
    expect(await falseUrgency.run(makeCtx({ isVisible: () => false }))).toHaveLength(0);
  });

  it('keeps a stable id for the same element and rule', async () => {
    setBody('<p>Only 2 left in stock</p>');
    const first = await falseUrgency.run(makeCtx());
    const second = await falseUrgency.run(makeCtx());
    expect(first[0]?.id).toBe(second[0]?.id);
  });

  it('caps findings at 20 on a very long page', async () => {
    setBody(Array.from({ length: 30 }, () => '<p>Only 2 left in stock</p>').join(''));
    expect((await falseUrgency.run(makeCtx())).length).toBe(20);
  });
});
