import model from './model.json';

interface Model {
  threshold: number;
  terms: string[];
  idf: number[];
  coef: number[];
  intercept: number;
}
const m = model as Model;
const index = new Map<string, number>(m.terms.map((t, i) => [t, i]));

// Must match ml/train.py (normalize + TOKEN_RE).
const TOKEN_RE = /[a-z0-9']+/g;

export function tokenize(text: string): string[] {
  return text.replace(/[\u2018\u2019]/g, "'").toLowerCase().match(TOKEN_RE) ?? [];
}

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

export function predictProba(text: string): number {
  const tokens = tokenize(text);
  const counts = new Map<number, number>();
  const add = (term: string): void => {
    const i = index.get(term);
    if (i !== undefined) counts.set(i, (counts.get(i) ?? 0) + 1);
  };
  for (let n = 0; n < tokens.length; n++) {
    add(tokens[n] as string);
    if (n + 1 < tokens.length) add(`${tokens[n]} ${tokens[n + 1]}`);
  }
  let norm = 0;
  const weights = new Map<number, number>();
  for (const [i, c] of counts) {
    const w = c * (m.idf[i] as number);
    weights.set(i, w);
    norm += w * w;
  }
  norm = Math.sqrt(norm);
  let z = m.intercept;
  if (norm > 0) for (const [i, w] of weights) z += (w / norm) * (m.coef[i] as number);
  return sigmoid(z);
}

export const THRESHOLD = m.threshold;
