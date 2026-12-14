import { change } from '../lib/format';

const BINS = 41;
const W = 800;
const H = 240;

/** Histogram of what chance alone produces, with the observed change marked on it. */
export function NoiseChart({ nulls, delta, binary }: { nulls: number[]; delta: number; binary: boolean }) {
  const reach = nulls.reduce((max, v) => Math.max(max, Math.abs(v)), Math.abs(delta)) || 1;
  // Pass/fail and judge scores only allow a few distinct outcomes: give each its own bar.
  const values = [...new Set(nulls)].sort((a, b) => a - b);
  const step = values.slice(1).reduce((min, v, i) => (v - values[i]! > 1e-9 ? Math.min(min, v - values[i]!) : min), Infinity);
  const width = Number.isFinite(step) ? Math.max(step, (2 * reach) / BINS) : (2 * reach) / BINS;
  const limit = reach + width;
  const counts = new Map<number, number>();
  for (const v of nulls) {
    const bin = Math.round(v / width);
    counts.set(bin, (counts.get(bin) ?? 0) + 1);
  }
  const peak = Math.max(...counts.values());
  const x = (v: number) => ((v + limit) / (2 * limit)) * W;
  const barW = (width / (2 * limit)) * W;
  const sorted = nulls.map(Math.abs).sort((a, b) => a - b);
  const edge = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const label = `Changes produced by chance alone: 95 percent fall within ${change(edge, binary).replace('+', '')} of zero. Your change is ${change(delta, binary)}.`;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H + 34}`} role="img" aria-label={label}>
        <rect className="band" x={x(-edge)} width={x(edge) - x(-edge)} y={0} height={H} />
        {[...counts].map(([bin, count]) => {
          const h = (count / peak) * (H - 30);
          return <rect key={bin} className="bar" x={x(bin * width) - barW / 2 + 1} width={Math.max(1, barW - 2)} y={H - h} height={h} />;
        })}
        <line className="axis" x1={0} x2={W} y1={H} y2={H} />
        <line className="yours" x1={x(delta)} x2={x(delta)} y1={6} y2={H} />
        <text className="yours-label" x={x(delta) + (delta > 0 ? -8 : 8)} y={20} textAnchor={delta > 0 ? 'end' : 'start'}>
          yours {change(delta, binary)}
        </text>
        {[-reach, 0, reach].map((v) => (
          <text key={v} className="tick" x={v < 0 ? 0 : v > 0 ? W : x(0)} y={H + 24} textAnchor={v < 0 ? 'start' : v > 0 ? 'end' : 'middle'}>
            {change(v, binary)}
          </text>
        ))}
      </svg>
      <figcaption>
        Grey bars: 10,000 reruns where neither version is better. Shaded band: where 95% of them land. A line inside the band is hard to tell from luck.
      </figcaption>
    </figure>
  );
}
