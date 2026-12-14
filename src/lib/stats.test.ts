import { describe, expect, it } from 'vitest';
import { EXAMPLES } from './examples';
import { change, explain, pValue, toMarkdown } from './format';
import { buildDataset, type Dataset } from './parse';
import { analyze, bootstrapCI, casesNeeded, detectableEffect, mcnemarExact, nullDistribution, permutationP, slices } from './stats';

const data = (pairs: [number, number][]): Dataset => ({
  cases: pairs.map(([a, b], i) => ({ id: `c${i}`, a, b })),
  binary: pairs.flat().every((v) => v === 0 || v === 1),
  onlyInA: 0,
  onlyInB: 0,
});
const repeat = (pair: [number, number], times: number) => data(Array.from({ length: times }, () => pair));
const example = (i: number) => analyze(buildDataset(EXAMPLES[i]!.a, EXAMPLES[i]!.b));

describe('mcnemarExact', () => {
  it('matches hand-computed binomial values', () => {
    expect(mcnemarExact(0, 0)).toBe(1);
    expect(mcnemarExact(5, 0)).toBeCloseTo(0.0625, 10);
    expect(mcnemarExact(6, 3)).toBeCloseTo(0.5078125, 10);
    expect(mcnemarExact(3, 3)).toBe(1);
  });
  it('stays finite for thousands of flips', () => {
    const p = mcnemarExact(2600, 2400);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(0.01);
  });
});

describe('permutation and bootstrap', () => {
  it('enumerates small cases exactly', () => {
    expect(permutationP([1, 1, 1, 1, 1], [])).toBeCloseTo(0.0625, 10);
  });
  it('samples large cases and never returns zero', () => {
    const diffs = Array.from({ length: 50 }, () => 1);
    expect(permutationP(diffs, nullDistribution(diffs, 1000))).toBeCloseTo(1 / 1001, 10);
  });
  it('is deterministic and centres the null on zero', () => {
    const diffs = [1, -1, 1, 0, 1];
    expect(nullDistribution(diffs, 50)).toEqual(nullDistribution(diffs, 50));
    const nulls = nullDistribution(diffs, 20000);
    expect(nulls.reduce((s, v) => s + v, 0) / nulls.length).toBeCloseTo(0, 1);
  });
  it('brackets the mean', () => {
    const [low, high] = bootstrapCI([1, 0, 0, 1, 0, 1, -1, 0, 1, 0]);
    expect(low).toBeLessThanOrEqual(0.3);
    expect(high).toBeGreaterThanOrEqual(0.3);
  });
});

describe('sample size', () => {
  it('follows Connor for pass/fail and the normal formula for scores', () => {
    expect(casesNeeded(0.1, 0.2, true)).toBe(155);
    expect(casesNeeded(0.5, 1, false)).toBe(32);
    expect(casesNeeded(0, 0.2, true)).toBe(Infinity);
  });
  it('detectable effect is the inverse', () => {
    expect(detectableEffect(155, 0.2, true)).toBeCloseTo(0.1, 2);
    expect(detectableEffect(32, 1, false)).toBeCloseTo(0.495, 2);
  });
});

describe('analyze', () => {
  it('calls the small example noise and the large one a gain', () => {
    const small = example(0);
    expect([small.n, small.gained.length, small.lost.length, small.verdict]).toEqual([40, 6, 3, 'noise']);
    expect(small.delta).toBeCloseTo(0.075, 10);
    expect(example(1).verdict).toBe('gain');
    expect(example(2).binary).toBe(false);
    expect(example(2).verdict).toBe('gain');
  });
  it('flags regressions and identical runs', () => {
    expect(analyze(repeat([1, 0], 12)).verdict).toBe('regression');
    expect(analyze(data([[1, 1], [0, 0]])).verdict).toBe('same');
  });
  it('corrects for the number of variants tried', () => {
    const d = repeat([0, 1], 6);
    expect(analyze(d).verdict).toBe('gain');
    expect(analyze(d, 5).verdict).toBe('noise');
  });
  it('sorts slices worst first', () => {
    const result = slices([
      { id: '1', a: 0, b: 1, tag: 'up' },
      { id: '2', a: 1, b: 0, tag: 'down' },
      { id: '3', a: 1, b: 1 },
    ]);
    expect(result.map((s) => s.tag)).toEqual(['down', 'up']);
  });
});

describe('format', () => {
  it('formats changes and tiny p values', () => {
    expect([change(0.075, true), change(-0.5, false), pValue(0.00001)]).toEqual(['+7.5 pts', '-0.50', '< 0.001']);
  });
  it('writes a report with the cases that got worse', () => {
    const a = example(0);
    expect(explain(a)).toContain('you have 40');
    expect(toMarkdown(a, 3)).toContain('adjusted for 3 variants');
    expect(toMarkdown(a, 1)).toContain(`Got worse: ${a.lost[0]!.id}`);
  });
});
