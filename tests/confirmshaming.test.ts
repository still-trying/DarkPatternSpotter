import { beforeEach, describe, expect, it } from 'vitest';
import { confirmshaming } from '../src/detectors/confirmshaming';
import { makeCtx, setBody } from './helpers';

describe('confirmshaming', () => {
  beforeEach(() => setBody(''));

  it('flags a rule-matched guilt phrase as high confidence', async () => {
    setBody('<button>No thanks, I don\u2019t like saving money</button>');
    const hits = await confirmshaming.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.title).toBe('Possible guilt-tripping wording');
    expect(hits[0]?.category).toBe('confirm_shaming');
    expect(hits[0]?.confidence).toBe(0.9);
    expect(hits[0]?.severity).toBe('medium');
    expect(hits[0]?.evidence).toBe("No thanks, I don't like saving money");
  });

  it('flags the pay-full-price phrasing', async () => {
    setBody('<a href="#">I\u2019ll pay full price</a>');
    const hits = await confirmshaming.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.confidence).toBe(0.9);
  });

  it('flags the free-shipping phrasing', async () => {
    setBody('<button type="button">No, I don\u2019t want free shipping</button>');
    const hits = await confirmshaming.run(makeCtx());
    expect(hits).toHaveLength(1);
  });

  it('reads the value of an input button', async () => {
    setBody('<input type="button" value="No thanks, I hate saving money">');
    const hits = await confirmshaming.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.evidence).toBe('No thanks, I hate saving money');
  });

  it('flags guilt wording the rules do not cover when the classifier is sure', async () => {
    setBody('<button>No, I prefer to miss out on savings</button>');
    const hits = await confirmshaming.run(makeCtx());
    expect(hits).toHaveLength(1);
    expect(hits[0]?.confidence).toBeGreaterThanOrEqual(0.5);
    expect(hits[0]?.confidence).toBeLessThanOrEqual(0.95);
  });

  it('ignores plain declines and normal actions', async () => {
    const negatives = [
      '<button>No thanks</button>',
      '<button>Not now</button>',
      '<button>Continue to payment</button>',
      '<button>Add to cart now</button>',
      '<a href="#">Become a host</a>',
      '<a href="#">See full compatibility</a>',
      '<a href="#">Get help with a safety issue</a>',
    ];
    for (const html of negatives) {
      setBody(html);
      expect(await confirmshaming.run(makeCtx())).toHaveLength(0);
    }
  });

  it('ignores long paragraph-like link text', async () => {
    setBody(
      '<a href="#">Read our full terms and conditions before you decide whether to continue with us</a>',
    );
    expect(await confirmshaming.run(makeCtx())).toHaveLength(0);
  });

  it('ignores hidden buttons', async () => {
    setBody('<button>No thanks, I don\u2019t like saving money</button>');
    expect(await confirmshaming.run(makeCtx({ isVisible: () => false }))).toHaveLength(0);
  });

  it('reports nothing on a page without buttons', async () => {
    setBody('<p>Just text.</p>');
    expect(await confirmshaming.run(makeCtx())).toHaveLength(0);
  });
});
