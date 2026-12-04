import { beforeEach, describe, expect, it } from 'vitest';
import {
  RATIO_THRESHOLD,
  asymmetryConfidence,
  asymmetryRatio,
  buttonAsymmetry,
  contrastRatio,
  parseColor,
  prominenceScore,
  relativeLuminance,
} from '../src/detectors/buttonAsymmetry';
import { makeCtx, setBody } from './helpers';

const rgb = (r: number, g: number, b: number, a = 1): { r: number; g: number; b: number; a: number } => ({
  r,
  g,
  b,
  a,
});

describe('parseColor', () => {
  it('parses rgb()', () => {
    expect(parseColor('rgb(255, 255, 255)')).toEqual(rgb(255, 255, 255, 1));
  });

  it('parses rgba() with an alpha', () => {
    expect(parseColor('rgba(16, 39, 63, 0.5)')).toEqual(rgb(16, 39, 63, 0.5));
  });

  it('parses the modern slash form', () => {
    expect(parseColor('rgb(10 108 140 / 0.35)')).toEqual(rgb(10, 108, 140, 0.35));
  });

  it('returns null for keywords and empty strings', () => {
    expect(parseColor('transparent')).toBeNull();
    expect(parseColor('')).toBeNull();
  });
});

describe('contrastRatio', () => {
  it('is 21:1 for black on white', () => {
    expect(contrastRatio(rgb(0, 0, 0), rgb(255, 255, 255))).toBeCloseTo(21, 5);
  });

  it('is 1:1 for the same colour', () => {
    expect(contrastRatio(rgb(16, 39, 63), rgb(16, 39, 63))).toBeCloseTo(1, 5);
  });

  it('is symmetric', () => {
    const a = rgb(10, 108, 140);
    const b = rgb(251, 252, 254);
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 9);
  });

  it('ranks white above black for luminance', () => {
    expect(relativeLuminance(rgb(255, 255, 255))).toBeCloseTo(1, 5);
    expect(relativeLuminance(rgb(0, 0, 0))).toBeCloseTo(0, 5);
  });
});

describe('prominenceScore', () => {
  it('scores a big filled button above a small plain link', () => {
    const button = prominenceScore({
      area: 20000,
      contrast: 21,
      filled: true,
      fontSize: 18,
      fontWeight: 700,
    });
    const link = prominenceScore({
      area: 900,
      contrast: 3,
      filled: false,
      fontSize: 11,
      fontWeight: 400,
    });
    expect(button).toBeGreaterThan(link);
  });

  it('gives identical metrics identical scores', () => {
    const m = { area: 5000, contrast: 6, filled: true, fontSize: 16, fontWeight: 700 };
    expect(prominenceScore(m)).toBe(prominenceScore({ ...m }));
  });

  it('rewards contrast and fill independently', () => {
    const base = { area: 5000, contrast: 1, filled: false, fontSize: 16, fontWeight: 400 };
    expect(prominenceScore({ ...base, contrast: 12 })).toBeGreaterThan(prominenceScore(base));
    expect(prominenceScore({ ...base, filled: true })).toBeGreaterThan(prominenceScore(base));
  });

  it('caps the area and contrast contributions', () => {
    const huge = prominenceScore({
      area: 1_000_000,
      contrast: 100,
      filled: false,
      fontSize: 16,
      fontWeight: 400,
    });
    const capped = prominenceScore({
      area: 30000,
      contrast: 13,
      filled: false,
      fontSize: 16,
      fontWeight: 400,
    });
    expect(huge).toBeCloseTo(capped, 9);
  });
});

describe('asymmetry ratio and confidence', () => {
  it('computes the ratio with +1 on both sides', () => {
    expect(asymmetryRatio(0, 0)).toBe(1);
    expect(asymmetryRatio(5, 1)).toBe(3);
  });

  it('crosses the threshold for a lopsided pair but not a balanced one', () => {
    expect(asymmetryRatio(9.69, 1.28)).toBeGreaterThanOrEqual(RATIO_THRESHOLD);
    expect(asymmetryRatio(4, 4)).toBeLessThan(RATIO_THRESHOLD);
  });

  it('adds confidence for a very lopsided pair and a plain decline link', () => {
    expect(asymmetryConfidence(2.5, false)).toBeCloseTo(0.6, 5);
    expect(asymmetryConfidence(4, false)).toBeCloseTo(0.8, 5);
    expect(asymmetryConfidence(4, true)).toBeCloseTo(0.9, 5);
  });
});

describe('buttonAsymmetry detector', () => {
  beforeEach(() => setBody(''));

  it('makes no claim when the layout reports no size (jsdom has no layout)', async () => {
    setBody(
      '<div role="dialog" aria-modal="true"><p>Get 10% off</p>' +
        '<button>Yes, send me deals</button><a href="#">No thanks, I don\u2019t like saving money</a></div>',
    );
    // Every getBoundingClientRect() is 0x0 here, so prominence cannot be compared.
    expect(await buttonAsymmetry.run(makeCtx())).toHaveLength(0);
  });

  it('ignores a container with a single clickable option', async () => {
    setBody('<div role="dialog"><button>Accept all</button></div>');
    expect(await buttonAsymmetry.run(makeCtx())).toHaveLength(0);
  });

  it('ignores containers with no accept or no decline wording', async () => {
    setBody('<div role="dialog"><button>Next</button><button>Back</button></div>');
    expect(await buttonAsymmetry.run(makeCtx())).toHaveLength(0);
  });

  it('ignores hidden containers', async () => {
    setBody(
      '<div role="dialog"><button>Accept all</button><a href="#">No thanks</a></div>',
    );
    expect(await buttonAsymmetry.run(makeCtx({ isVisible: () => false }))).toHaveLength(0);
  });

  it('reports nothing on a page without containers', async () => {
    setBody('<p>Just text.</p>');
    expect(await buttonAsymmetry.run(makeCtx())).toHaveLength(0);
  });
});
