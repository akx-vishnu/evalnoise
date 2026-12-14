export const MAX_CASES = 10_000;

export interface Case {
  id: string;
  a: number;
  b: number;
  tag?: string;
}

export interface Dataset {
  cases: Case[];
  /** true when every score is 0 or 1, so results are pass/fail. */
  binary: boolean;
  onlyInA: number;
  onlyInB: number;
}

type Row = Record<string, unknown>;

/** Splits CSV or TSV text, honouring quoted fields. */
export function parseDelimited(text: string): string[][] {
  const delimiter = text.split('\n', 1)[0]!.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      rows.push([...row, field]);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  rows.push([...row, field]);
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

/** Reads CSV, TSV, a JSON array, {"results": [...]} or JSON Lines into rows with lower-case keys. */
export function parseRows(text: string): Row[] {
  const body = text.trim();
  if (!body) return [];
  let objects: unknown;
  if (body.startsWith('[') || body.startsWith('{')) {
    try {
      const json = JSON.parse(body) as unknown;
      objects = Array.isArray(json) ? json : ((json as { results?: unknown }).results ?? [json]);
    } catch {
      objects = body
        .split('\n')
        .filter((l) => l.trim())
        .map((line, i) => {
          try {
            return JSON.parse(line) as unknown;
          } catch {
            throw new Error(`Line ${i + 1} is not valid JSON.`);
          }
        });
    }
  } else {
    const [header, ...rows] = parseDelimited(body);
    objects = rows.map((r) => Object.fromEntries(header!.map((h, i) => [h, r[i] ?? ''])));
  }
  if (!Array.isArray(objects) || objects.some((o) => typeof o !== 'object' || o === null || Array.isArray(o))) {
    throw new Error('JSON input must be a list of objects, one per test case.');
  }
  return (objects as Row[]).map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.trim().toLowerCase(), v])));
}

const PASS = new Set(['pass', 'passed', 'true', 'yes', 'correct']);
const FAIL = new Set(['fail', 'failed', 'false', 'no', 'incorrect']);
const ID_KEYS = ['id', 'case', 'case_id', 'test', 'test_id', 'name', 'input'];
const SCORE_KEYS = ['score', 'pass', 'passed', 'success', 'correct', 'result'];
const TAG_KEYS = ['tag', 'category', 'slice', 'group'];

const pick = (row: Row, keys: string[]): unknown => row[keys.find((k) => row[k] !== undefined && row[k] !== '') ?? ''];
const tagOf = (row: Row): string | undefined => {
  const tag = pick(row, TAG_KEYS);
  return tag === undefined ? undefined : String(tag);
};

export function toScore(value: unknown, where: string): number {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (PASS.has(v)) return 1;
    if (FAIL.has(v)) return 0;
    if (v !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  throw new Error(`${where}: "${String(value ?? '')}" is not a score. Use pass/fail, true/false or a number.`);
}

function keyed(rows: Row[], run: string): Map<string, { score: number; tag?: string }> {
  const hasId = rows.some((r) => pick(r, ID_KEYS) !== undefined);
  const out = new Map<string, { score: number; tag?: string }>();
  rows.forEach((row, i) => {
    const id = hasId ? String(pick(row, ID_KEYS) ?? '').trim() : String(i + 1);
    if (!id) throw new Error(`${run}, row ${i + 1}: missing id.`);
    if (out.has(id)) throw new Error(`${run}: id "${id}" appears twice. Each test case needs a unique id.`);
    out.set(id, { score: toScore(pick(row, SCORE_KEYS), `${run}, case "${id}"`), tag: tagOf(row) });
  });
  return out;
}

/** Accepts either two runs, or one table with columns "a" and "b" in the first box. */
export function buildDataset(textA: string, textB: string): Dataset {
  const rowsA = parseRows(textA);
  const rowsB = parseRows(textB);
  let cases: Case[] = [];
  let onlyInA = 0;
  let onlyInB = 0;
  if (rowsA.length && !rowsB.length && 'a' in rowsA[0]! && 'b' in rowsA[0]) {
    const seen = new Set<string>();
    cases = rowsA.map((row, i) => {
      const id = String(pick(row, ID_KEYS) ?? i + 1).trim();
      if (seen.has(id)) throw new Error(`Id "${id}" appears twice. Each test case needs a unique id.`);
      seen.add(id);
      return { id, a: toScore(row.a, `Case "${id}", column a`), b: toScore(row.b, `Case "${id}", column b`), tag: tagOf(row) };
    });
  } else {
    if (!rowsA.length || !rowsB.length) throw new Error('Add results for both runs, or one table with columns id, a, b in the first box.');
    const a = keyed(rowsA, 'Baseline');
    const b = keyed(rowsB, 'Candidate');
    for (const [id, left] of a) {
      const right = b.get(id);
      if (right) cases.push({ id, a: left.score, b: right.score, tag: left.tag ?? right.tag });
      else onlyInA++;
    }
    onlyInB = b.size - cases.length;
  }
  if (cases.length < 2) throw new Error('Need at least 2 test cases that appear in both runs.');
  if (cases.length > MAX_CASES) throw new Error(`Too many cases: the limit is ${MAX_CASES.toLocaleString('en-US')}.`);
  const binary = cases.every((c) => (c.a === 0 || c.a === 1) && (c.b === 0 || c.b === 1));
  return { cases, binary, onlyInA, onlyInB };
}
