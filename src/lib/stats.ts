import type { Case, Dataset } from './parse';

export const ALPHA = 0.05;
export const DRAWS = 10_000;
const Z_ALPHA = 1.959964;
const Z_POWER = 0.841621;

/** Small seeded generator (mulberry32) so the same input always gives the same numbers. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Exact two-sided McNemar test: a fair-coin binomial on the cases that flipped. */
export function mcnemarExact(gained: number, lost: number): number {
  const n = gained + lost;
  if (n === 0) return 1;
  let logTerm = -n * Math.LN2;
  let tail = 0;
  for (let k = 0; k <= Math.min(gained, lost); k++) {
    tail += Math.exp(logTerm);
    logTerm += Math.log((n - k) / (k + 1));
  }
  return Math.min(1, 2 * tail);
}

/**
 * The differences you would see if A and B were equally good: each per-case
 * difference is equally likely to have had the opposite sign.
 */
export function nullDistribution(diffs: number[], draws = DRAWS, seed = 7): number[] {
  const random = rng(seed);
  const moved = diffs.filter((d) => d !== 0);
  return Array.from({ length: draws }, () => {
    let sum = 0;
    for (const d of moved) sum += random() < 0.5 ? d : -d;
    return sum / diffs.length;
  });
}

/** Sign-flip permutation test. Exact when few cases moved, sampled otherwise. */
export function permutationP(diffs: number[], nulls: number[]): number {
  const moved = diffs.filter((d) => d !== 0);
  const observed = Math.abs(mean(diffs)) - 1e-12;
  if (moved.length <= 16) {
    const total = 2 ** moved.length;
    let extreme = 0;
    for (let mask = 0; mask < total; mask++) {
      let sum = 0;
      for (let i = 0; i < moved.length; i++) sum += mask & (1 << i) ? moved[i]! : -moved[i]!;
      if (Math.abs(sum / diffs.length) >= observed) extreme++;
    }
    return extreme / total;
  }
  return (nulls.filter((v) => Math.abs(v) >= observed).length + 1) / (nulls.length + 1);
}

/** 95% paired bootstrap interval for the mean difference: resample whole test cases. */
export function bootstrapCI(diffs: number[], draws = 4000, seed = 11): [number, number] {
  const random = rng(seed);
  const n = diffs.length;
  const means = Array.from({ length: draws }, () => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += diffs[(random() * n) | 0]!;
    return sum / n;
  }).sort((x, y) => x - y);
  return [means[Math.floor(draws * 0.025)]!, means[Math.ceil(draws * 0.975) - 1]!];
}

/**
 * Test cases needed to detect a true difference of `effect` with 80% power at
 * 5% significance. `spread` is the discordant rate for pass/fail data
 * (Connor, 1987) and the standard deviation of the differences for scores.
 */
export function casesNeeded(effect: number, spread: number, binary: boolean): number {
  const d = Math.abs(effect);
  if (d === 0 || spread === 0) return Infinity;
  if (!binary) return Math.ceil((((Z_ALPHA + Z_POWER) * spread) / d) ** 2);
  const pd = Math.max(spread, d);
  return Math.ceil((Z_ALPHA * Math.sqrt(pd) + Z_POWER * Math.sqrt(pd - d * d)) ** 2 / (d * d));
}

/** Smallest true difference a set of `n` cases would usually catch. */
export function detectableEffect(n: number, spread: number, binary: boolean): number {
  if (spread === 0) return 0;
  if (!binary) return ((Z_ALPHA + Z_POWER) * spread) / Math.sqrt(n);
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (casesNeeded(mid, spread, true) > n) low = mid;
    else high = mid;
  }
  return high;
}

export type Verdict = 'gain' | 'regression' | 'noise' | 'same';

export interface Analysis {
  n: number;
  binary: boolean;
  meanA: number;
  meanB: number;
  delta: number;
  /** p after Bonferroni correction for the number of variants tried. */
  adjustedP: number;
  ci: [number, number];
  nulls: number[];
  gained: Case[];
  lost: Case[];
  unchanged: number;
  needed: number;
  detectable: number;
  verdict: Verdict;
}

export function analyze(data: Dataset, variants = 1): Analysis {
  const { cases, binary } = data;
  const n = cases.length;
  const diffs = cases.map((c) => c.b - c.a);
  const delta = mean(diffs);
  const gained = cases.filter((c) => c.b > c.a).sort((x, y) => y.b - y.a - (x.b - x.a));
  const lost = cases.filter((c) => c.b < c.a).sort((x, y) => x.b - x.a - (y.b - y.a));
  const nulls = nullDistribution(diffs);
  const p = binary ? mcnemarExact(gained.length, lost.length) : permutationP(diffs, nulls);
  const adjustedP = Math.min(1, p * Math.max(1, variants));
  const spread = binary
    ? (gained.length + lost.length) / n
    : Math.sqrt(diffs.reduce((sum, d) => sum + (d - delta) ** 2, 0) / (n - 1));
  const verdict: Verdict =
    gained.length + lost.length === 0 ? 'same' : adjustedP >= ALPHA || delta === 0 ? 'noise' : delta > 0 ? 'gain' : 'regression';
  return {
    n,
    binary,
    meanA: mean(cases.map((c) => c.a)),
    meanB: mean(cases.map((c) => c.b)),
    delta,
    adjustedP,
    ci: bootstrapCI(diffs),
    nulls,
    gained,
    lost,
    unchanged: n - gained.length - lost.length,
    needed: casesNeeded(delta, spread, binary),
    detectable: detectableEffect(n, spread, binary),
    verdict,
  };
}

export interface Slice {
  tag: string;
  n: number;
  meanA: number;
  meanB: number;
  gained: number;
  lost: number;
}

/** Per-tag breakdown, worst change first. */
export function slices(cases: Case[]): Slice[] {
  const groups = new Map<string, Case[]>();
  for (const c of cases) {
    if (c.tag) groups.set(c.tag, [...(groups.get(c.tag) ?? []), c]);
  }
  return [...groups]
    .map(([tag, list]) => ({
      tag,
      n: list.length,
      meanA: mean(list.map((c) => c.a)),
      meanB: mean(list.map((c) => c.b)),
      gained: list.filter((c) => c.b > c.a).length,
      lost: list.filter((c) => c.b < c.a).length,
    }))
    .sort((x, y) => x.meanB - x.meanA - (y.meanB - y.meanA));
}
