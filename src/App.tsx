import { useDeferredValue, useMemo, useState, type ChangeEvent } from 'react';
import { Footer } from './components/Footer';
import { Results } from './components/Results';
import { EXAMPLES, type Example } from './lib/examples';
import { buildDataset } from './lib/parse';
import { analyze } from './lib/stats';

const MAX_FILE = 2_000_000;

interface RunProps {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  onError: (message: string) => void;
}

function RunInput({ label, hint, value, onChange, onError }: RunProps) {
  const id = label.toLowerCase().replace(' ', '-');
  const load = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE) return onError(`${file.name} is larger than 2 MB.`);
    onChange(await file.text());
  };
  return (
    <div>
      <div className="run-head">
        <label htmlFor={id}>{label}</label>
        <label className="file">
          Open file
          <input type="file" accept=".csv,.tsv,.json,.jsonl,.txt" onChange={load} aria-label={`Open ${label} file`} />
        </label>
      </div>
      <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={hint} spellCheck={false} />
    </div>
  );
}

export function App() {
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [variants, setVariants] = useState(1);
  const [fileError, setFileError] = useState('');
  const input = useDeferredValue(useMemo(() => ({ a, b, variants }), [a, b, variants]));

  const outcome = useMemo(() => {
    try {
      const data = buildDataset(input.a, input.b);
      return { data, result: analyze(data, input.variants) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Could not read the input.' };
    }
  }, [input]);

  const use = (nextA: string, nextB: string) => {
    setA(nextA);
    setB(nextB);
    setFileError('');
  };
  const set = (setter: (v: string) => void) => (v: string) => {
    setFileError('');
    setter(v);
  };
  const blank = !input.a.trim() && !input.b.trim();

  return (
    <>
      <header>
        <p className="brand">
          <img src="/icon.svg" alt="" width="28" height="28" /> EvalNoise
        </p>
        <h1>
          Your new prompt scored higher. <em>Is that real?</em>
        </h1>
        <p>Paste two runs of the same eval set. Get a paired test, the cases that flipped, and how many cases you would need to be sure.</p>
      </header>
      <main>
        <section className="inputs" aria-label="Eval results">
          <div className="examples">
            <span>Try an example:</span>
            {EXAMPLES.map((e: Example) => (
              <button key={e.key} type="button" aria-pressed={a === e.a && b === e.b} onClick={() => use(e.a, e.b)}>
                {e.label}
              </button>
            ))}
            <button type="button" onClick={() => use('', '')}>
              Clear
            </button>
          </div>
          <div className="runs">
            <RunInput label="Baseline run" hint={'id,result\ncase-001,pass\ncase-002,fail\n\nor one table: id,a,b'} value={a} onChange={set(setA)} onError={setFileError} />
            <RunInput label="Candidate run" hint={'id,result\ncase-001,pass\ncase-002,pass'} value={b} onChange={set(setB)} onError={setFileError} />
          </div>
          <label className="variants">
            Variants you tried before picking this one
            <input type="number" min={1} max={1000} value={variants} onChange={(e) => setVariants(Math.min(1000, Math.max(1, Math.floor(Number(e.target.value)) || 1)))} />
          </label>
          <p className="help">
            CSV, TSV, JSON or JSONL. Columns: <code>id</code>, <code>result</code> or <code>score</code> (pass/fail or a number), optional <code>category</code>. The examples are made-up data.
          </p>
        </section>
        {fileError && (
          <p className="error" role="alert">
            {fileError}
          </p>
        )}
        {blank ? (
          <p className="empty state">Nothing to compare yet. Paste your two runs, open files, or pick an example.</p>
        ) : 'error' in outcome ? (
          <p className="error" role="alert">
            {outcome.error}
          </p>
        ) : (
          <Results data={outcome.data} result={outcome.result} variants={input.variants} />
        )}
        <details className="method">
          <summary>How the verdict is computed</summary>
          <ul>
            <li>Both runs are paired by id, so each case is compared with itself.</li>
            <li>Pass/fail data: exact McNemar test on the cases that flipped. Scores: sign-flip permutation test.</li>
            <li>The interval is a paired bootstrap over test cases. It is approximate and can disagree with the test on small sets; the verdict follows the test (p below 0.05).</li>
            <li>Trying many variants inflates luck, so p is multiplied by the number tried (Bonferroni).</li>
            <li>Sample size uses 80% power at 5% significance (Connor's formula for pass/fail). It plugs in the change you observed, so treat it as a planning estimate.</li>
            <li>It cannot tell you whether your eval set represents real users or whether your grader is right.</li>
          </ul>
        </details>
      </main>
      <Footer />
    </>
  );
}
