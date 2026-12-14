import { useState } from 'react';
import { HEADLINES, change, explain, pValue, score, toMarkdown } from '../lib/format';
import type { Case, Dataset } from '../lib/parse';
import { slices, type Analysis } from '../lib/stats';
import { NoiseChart } from './NoiseChart';

const SHOWN = 30;

function CaseList({ title, cases, kind, binary }: { title: string; cases: Case[]; kind: 'lost' | 'gained'; binary: boolean }) {
  return (
    <section className={`cases ${kind}`}>
      <h3>
        {title} <span>{cases.length}</span>
      </h3>
      {cases.length === 0 ? (
        <p className="empty">None.</p>
      ) : (
        <ul>
          {cases.slice(0, SHOWN).map((c) => (
            <li key={c.id}>
              <code>{c.id}</code>
              <small>{c.tag}</small>
              <b>{binary ? (kind === 'lost' ? 'pass → fail' : 'fail → pass') : `${c.a} → ${c.b}`}</b>
            </li>
          ))}
        </ul>
      )}
      {cases.length > SHOWN && <p className="empty">and {cases.length - SHOWN} more</p>}
    </section>
  );
}

export function Results({ data, result, variants }: { data: Dataset; result: Analysis; variants: number }) {
  const [copied, setCopied] = useState('');
  const { binary } = result;
  const tags = slices(data.cases);
  const copy = () =>
    navigator.clipboard.writeText(toMarkdown(result, variants)).then(
      () => setCopied('Copied'),
      () => setCopied('Copy was blocked by the browser'),
    );
  return (
    <div className="results">
      {data.onlyInA + data.onlyInB > 0 && (
        <p className="warning">
          Left out unmatched cases: {data.onlyInA} only in the baseline, {data.onlyInB} only in the candidate.
        </p>
      )}
      <section className={`verdict ${result.verdict}`} aria-live="polite">
        <h2>{HEADLINES[result.verdict]}</h2>
        <p>{explain(result)}</p>
        <dl>
          <div>
            <dt>Baseline</dt>
            <dd>{score(result.meanA, binary)}</dd>
          </div>
          <div>
            <dt>Candidate</dt>
            <dd>{score(result.meanB, binary)}</dd>
          </div>
          <div>
            <dt>95% interval of change</dt>
            <dd>
              {change(result.ci[0], binary)} to {change(result.ci[1], binary)}
            </dd>
          </div>
          <div>
            <dt>{variants > 1 ? `p, adjusted for ${variants} tries` : 'p value'}</dt>
            <dd>{pValue(result.adjustedP)}</dd>
          </div>
        </dl>
        <button type="button" onClick={copy}>
          Copy as Markdown
        </button>
        <span role="status">{copied}</span>
      </section>

      <section className="panel">
        <h3>Signal against noise</h3>
        <NoiseChart nulls={result.nulls} delta={result.delta} binary={binary} />
      </section>

      {result.verdict !== 'same' && (
        <section className="panel power">
          <h3>Is your eval set big enough?</h3>
          <p>
            With {result.n} cases that vary this much, you can usually only catch changes of about{' '}
            <strong>{change(result.detectable, binary).replace('+', '')}</strong> or more (80% of the time).
          </p>
          {Number.isFinite(result.needed) && (
            <p>
              To reliably confirm a true change of {change(result.delta, binary)}, plan for about{' '}
              <strong>{result.needed.toLocaleString('en-US')} cases</strong>.
            </p>
          )}
        </section>
      )}

      <div className="columns">
        <CaseList title="Got worse" cases={result.lost} kind="lost" binary={binary} />
        <CaseList title="Got better" cases={result.gained} kind="gained" binary={binary} />
      </div>

      {tags.length > 1 && (
        <section className="panel">
          <h3>By category</h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Cases</th>
                  <th>Baseline</th>
                  <th>Candidate</th>
                  <th>Better / worse</th>
                </tr>
              </thead>
              <tbody>
                {tags.map((t) => (
                  <tr key={t.tag}>
                    <th scope="row">{t.tag}</th>
                    <td>{t.n}</td>
                    <td>{score(t.meanA, binary)}</td>
                    <td className={t.meanB < t.meanA ? 'down' : t.meanB > t.meanA ? 'up' : ''}>{score(t.meanB, binary)}</td>
                    <td>
                      {t.gained} / {t.lost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="empty">Categories are small samples: use them to find cases to read, not to claim a win.</p>
        </section>
      )}
    </div>
  );
}
