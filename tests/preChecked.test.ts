import { beforeEach, describe, expect, it } from 'vitest';
import { preChecked } from '../src/detectors/preChecked';
import { makeCtx, setBody } from './helpers';

describe('preChecked', () => {
  beforeEach(() => setBody(''));

  it('flags a pre-ticked paid insurance box as high', async () => {
    setBody('<label><input type="checkbox" checked> Add travel insurance (₹499)</label>');
    const hits = await preChecked.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('high');
    expect(hits[0]?.confidence).toBe(0.9);
    expect(hits[0]?.element.tagName).toBe('LABEL');
    expect(hits[0]?.evidence).toBe('Add travel insurance (₹499)');
    expect(hits[0]?.category).toBe('basket_sneaking');
  });

  it('flags a pre-ticked donation linked with label for', async () => {
    setBody('<input id="a" type="checkbox" checked><label for="a">Donate ₹10 to charity</label>');
    const hits = await preChecked.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('high');
  });

  it('flags a pre-ticked marketing opt-in as low', async () => {
    setBody('<label><input type="checkbox" checked> Subscribe to newsletter</label>');
    const hits = await preChecked.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('low');
    expect(hits[0]?.confidence).toBe(0.7);
  });

  it('flags a pre-ticked add-on without a price as medium', async () => {
    setBody('<label><input type="checkbox" checked> Add annual protection plan</label>');
    const hits = await preChecked.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.severity).toBe('medium');
  });

  it('lowers confidence when the page does not look like a checkout', async () => {
    setBody('<label><input type="checkbox" checked> Add travel insurance (₹499)</label>');
    const hits = await preChecked.run(makeCtx({ pageUrl: 'https://example.test/article' }));
    expect(hits).toHaveLength(1);
    expect(hits[0]?.confidence).toBe(0.8);
  });

  it('ignores an unchecked insurance box', async () => {
    setBody('<label><input type="checkbox"> Add travel insurance (₹499)</label>');
    expect(await preChecked.run(makeCtx())).toHaveLength(0);
  });

  it('ignores ticked boxes that are not add-ons', async () => {
    const negatives = [
      '<label><input type="checkbox" checked> Remember me</label>',
      '<label><input type="checkbox" checked> I agree to the terms</label>',
      '<label><input type="checkbox" checked> Email me a copy of the receipt</label>',
    ];
    for (const html of negatives) {
      setBody(html);
      expect(await preChecked.run(makeCtx())).toHaveLength(0);
    }
  });

  it('ignores a disabled box that is ticked', async () => {
    setBody('<label><input type="checkbox" checked disabled> Add travel insurance (₹499)</label>');
    expect(await preChecked.run(makeCtx())).toHaveLength(0);
  });

  it('ignores hidden boxes', async () => {
    setBody('<label><input type="checkbox" checked> Add travel insurance (₹499)</label>');
    expect(await preChecked.run(makeCtx({ isVisible: () => false }))).toHaveLength(0);
  });

  it('reports nothing on a page without checkboxes', async () => {
    setBody('<p>No form here.</p>');
    expect(await preChecked.run(makeCtx())).toHaveLength(0);
  });
});
