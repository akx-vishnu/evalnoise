import { change } from '../lib/format';

const BINS = 41;
const W = 800;
const H = 240;

/** Histogram of what chance alone produces, with the observed change marked on it. */
export function NoiseChart({ nulls, delta, binary }: { nulls: number[]; delta: number; binary: boolean }) {
  const reach = nulls.reduce((max, v) => Math.max(max, Math.abs(v)), Math.abs(delta)) || 1;
  const limit = reach * 1.08;
  const counts = Array.from({ length: BINS }, () => 0);
  for (const v of nulls) counts[Math.min(BINS - 1, Math.floor(((v + limit) / (2 * limit)) * BINS))]!++;
  const peak = Math.max(...counts);
  const x = (v: number) => ((v + limit) / (2 * limit)) * W;
  const barW = W / BINS;
  const sorted = nulls.map(Math.abs).sort((a, b) => a - b);
  const edge = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const label = `Changes produced by chance alone: 95 percent fall within ${change(edge, binary).replace('+', '')} of zero. Your change is ${change(delta, binary)}.`;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H + 34}`} role="img" aria-label={label}>
        <rect className="band" x={x(-edge)} width={x(edge) - x(-edge)} y={0} height={H} />
        {counts.map((c, i) =>
          c ? <rect key={i} className="bar" x={i * barW + 1} width={barW - 2} y={H - (c / peak) * (H - 30)} height={(c / peak) * (H - 30)} /> : null,
        )}
        <line className="axis" x1={0} x2={W} y1={H} y2={H} />
        <line className="yours" x1={x(delta)} x2={x(delta)} y1={6} y2={H} />
        <text className="yours-label" x={x(delta) + (delta > 0 ? -8 : 8)} y={20} textAnchor={delta > 0 ? 'end' : 'start'}>
          yours {change(delta, binary)}
        </text>
        {[-reach, 0, reach].map((v) => (
          <text key={v} className="tick" x={x(v)} y={H + 24} textAnchor="middle">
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
