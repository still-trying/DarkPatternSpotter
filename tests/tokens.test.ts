import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../src/detectors/buttonAsymmetry';

// DESIGN.md §2 and §11. Keep these in sync with src/popup/tokens.css.
const TOKENS = {
  light: {
    ink: '#10273f',
    paper: '#fbfcfe',
    mist: '#edf1f6',
    lens: '#0a6c8c',
    flag: '#c8102e',
    amber: '#b45309',
    plum: '#7a3e9d',
    clear: '#1b7f5c',
  },
  dark: {
    ink: '#e6edf5',
    paper: '#0f1b2a',
    mist: '#172638',
    lens: '#4fb3d1',
    flag: '#ff6b7a',
    amber: '#f2a900',
    plum: '#c79be0',
    clear: '#4cc59a',
  },
};

const rgb = (hex: string): { r: number; g: number; b: number; a: number } => ({
  r: Number.parseInt(hex.slice(1, 3), 16),
  g: Number.parseInt(hex.slice(3, 5), 16),
  b: Number.parseInt(hex.slice(5, 7), 16),
  a: 1,
});

const ratio = (a: string, b: string): number => contrastRatio(rgb(a), rgb(b));

const AA = 4.5;
const WHITE = '#ffffff';

describe('popup tokens meet WCAG AA', () => {
  for (const [theme, t] of Object.entries(TOKENS)) {
    describe(theme, () => {
      it('renders body text on paper and mist', () => {
        expect(ratio(t.ink, t.paper)).toBeGreaterThanOrEqual(AA);
        expect(ratio(t.ink, t.mist)).toBeGreaterThanOrEqual(AA);
      });

      it('renders the risk pill word on all four severity colours', () => {
        for (const background of [t.clear, t.plum, t.amber, t.flag]) {
          expect(ratio(t.paper, background)).toBeGreaterThanOrEqual(AA);
        }
      });
    });
  }

  // DESIGN §8 asks for white text on the primary button and §12 asks for AA in both themes.
  // In light mode both hold; in dark mode they cannot (B-019), so this records the conflict.
  it('keeps the primary button readable in light mode', () => {
    expect(ratio(WHITE, TOKENS.light.lens)).toBeGreaterThanOrEqual(AA);
  });

  it('records the DESIGN §8 / §12 conflict on the dark primary button (B-019)', () => {
    // White on #4fb3d1 is 2.41:1, below AA; §12 and §8 cannot both be satisfied as written.
    expect(ratio(WHITE, TOKENS.dark.lens)).toBeLessThan(AA);
  });
});
