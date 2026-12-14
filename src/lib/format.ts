import type { Analysis, Verdict } from './stats';

export const score = (value: number, binary: boolean): string => (binary ? `${(value * 100).toFixed(1)}%` : value.toFixed(2));

export function change(value: number, binary: boolean): string {
  const text = binary ? `${Math.abs(value * 100).toFixed(1)} pts` : Math.abs(value).toFixed(2);
  return `${value > 0 ? '+' : value < 0 ? '-' : ''}${text}`;
}

export const pValue = (p: number): string => (p < 0.001 ? '< 0.001' : p.toFixed(3));

export const HEADLINES: Record<Verdict, string> = {
  gain: 'Real gain',
  regression: 'Real regression',
  noise: 'Could be noise',
  same: 'No difference',
};

export function explain(a: Analysis): string {
  const delta = change(a.delta, a.binary);
  if (a.verdict === 'same') return 'Both runs scored every case the same, so there is nothing to test.';
  if (a.verdict === 'noise') {
    const more =
      Number.isFinite(a.needed) && a.needed > a.n
        ? ` If this difference is real, you need about ${a.needed.toLocaleString('en-US')} cases to show it; you have ${a.n}.`
        : '';
    return `A ${delta} change is what two equally good versions can produce on these ${a.n} cases.${more}`;
  }
  const advice = a.verdict === 'gain' ? `Still read the cases that got worse (${a.lost.length}).` : 'Do not ship this version without a fix.';
  return `A ${delta} change on ${a.n} cases is larger than chance would usually produce. ${advice}`;
}

export function toMarkdown(a: Analysis, variants: number): string {
  const ids = a.lost.slice(0, 20).map((c) => c.id).join(', ');
  return [
    `### Eval check: ${HEADLINES[a.verdict]}`,
    '',
    explain(a),
    '',
    `| Cases | Baseline | Candidate | Change | 95% interval | p${variants > 1 ? ` (adjusted for ${variants} variants)` : ''} |`,
    '|---|---|---|---|---|---|',
    `| ${a.n} | ${score(a.meanA, a.binary)} | ${score(a.meanB, a.binary)} | ${change(a.delta, a.binary)} | ${change(a.ci[0], a.binary)} to ${change(a.ci[1], a.binary)} | ${pValue(a.adjustedP)} |`,
    '',
    `Better: ${a.gained.length}. Worse: ${a.lost.length}. Same: ${a.unchanged}.`,
    ...(ids ? ['', `Got worse: ${ids}${a.lost.length > 20 ? ', ...' : ''}`] : []),
  ].join('\n');
}
