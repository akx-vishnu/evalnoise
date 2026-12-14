import { rng } from './stats';

export interface Example {
  key: string;
  label: string;
  a: string;
  b: string;
}

const TAGS = ['billing', 'refunds', 'login', 'shipping'];
const pad = (i: number) => `case-${String(i + 1).padStart(3, '0')}`;

function shuffled(n: number, random: () => number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Made-up support-bot runs: `gain` cases start passing and `loss` cases start failing. */
function passFail(key: string, label: string, n: number, passA: number, gain: number, loss: number): Example {
  const order = shuffled(n, rng(n + gain));
  const a = Array.from({ length: n }, () => 0);
  order.slice(0, passA).forEach((i) => (a[i] = 1));
  const b = [...a];
  order.slice(passA, passA + gain).forEach((i) => (b[i] = 1));
  order.slice(0, loss).forEach((i) => (b[i] = 0));
  const csv = (run: number[]) =>
    ['id,category,result', ...run.map((v, i) => `${pad(i)},${TAGS[i % TAGS.length]},${v ? 'pass' : 'fail'}`)].join('\n');
  return { key, label, a: csv(a), b: csv(b) };
}

function judged(): Example {
  const random = rng(42);
  const rows = Array.from({ length: 60 }, (_, i) => {
    const a = 2 + Math.floor(random() * 3);
    const r = random();
    const b = Math.max(1, Math.min(5, a + (r < 0.45 ? 1 : r < 0.57 ? -1 : 0)));
    return `${pad(i)},${TAGS[i % TAGS.length]},${a},${b}`;
  });
  return { key: 'judge', label: 'Judge scores, 1 to 5', a: ['id,category,a,b', ...rows].join('\n'), b: '' };
}

export const EXAMPLES: Example[] = [
  passFail('noise', '"+7.5 points!" on 40 cases', 40, 28, 6, 3),
  passFail('real', 'A real win on 200 cases', 200, 128, 34, 8),
  judged(),
];
