import { describe, expect, it } from 'vitest';
import { buildDataset, parseDelimited, parseRows, toScore } from './parse';

describe('parseDelimited', () => {
  it('handles quotes, escaped quotes, newlines in fields and CRLF', () => {
    expect(parseDelimited('id,note\r\n1,"a, ""b""\nc"\r\n')).toEqual([['id', 'note'], ['1', 'a, "b"\nc']]);
  });
  it('detects tabs', () => {
    expect(parseDelimited('id\tscore\n1\t2')).toEqual([['id', 'score'], ['1', '2']]);
  });
});

describe('parseRows', () => {
  it('reads JSON arrays, results wrappers and JSON Lines', () => {
    expect(parseRows('[{"ID":1,"Pass":true}]')).toEqual([{ id: 1, pass: true }]);
    expect(parseRows('{"results":[{"id":1}]}')).toEqual([{ id: 1 }]);
    expect(parseRows('{"id":1}\n{"id":2}')).toHaveLength(2);
  });
  it('names the bad line', () => {
    expect(() => parseRows('{"id":1}\n{oops')).toThrow('Line 2');
  });
  it('rejects non-object items', () => {
    expect(() => parseRows('[1,2]')).toThrow('list of objects');
    expect(() => parseRows('{"results":{}}')).toThrow('list of objects');
  });
});

describe('toScore', () => {
  it('maps pass and fail words and numbers', () => {
    expect([toScore('PASS', ''), toScore('no', ''), toScore(false, ''), toScore(' 3.5 ', '')]).toEqual([1, 0, 0, 3.5]);
  });
  it('rejects empty and unknown values', () => {
    expect(() => toScore('', 'x')).toThrow('not a score');
    expect(() => toScore('maybe', 'x')).toThrow('not a score');
  });
});

describe('buildDataset', () => {
  it('pairs two runs by id and counts the unmatched', () => {
    const d = buildDataset('id,result\n1,pass\n2,fail\n3,pass', 'id,result\n2,pass\n1,pass\n9,fail');
    expect(d.cases).toEqual([{ id: '1', a: 1, b: 1 }, { id: '2', a: 0, b: 1 }]);
    expect([d.onlyInA, d.onlyInB, d.binary]).toEqual([1, 1, true]);
  });
  it('reads one wide table with tags', () => {
    const d = buildDataset('id,category,a,b\nx,c1,3,4\ny,c2,2,2', '');
    expect(d.binary).toBe(false);
    expect(d.cases[0]).toEqual({ id: 'x', a: 3, b: 4, tag: 'c1' });
  });
  it('pairs by row order when there are no ids', () => {
    expect(buildDataset('result\npass\nfail', 'result\nfail\nfail').cases.map((c) => c.id)).toEqual(['1', '2']);
  });
  it('rejects duplicates, a missing run and too few cases', () => {
    expect(() => buildDataset('id,result\n1,pass\n1,fail', 'id,result\n1,pass')).toThrow('twice');
    expect(() => buildDataset('id,result\n1,pass', '')).toThrow('both runs');
    expect(() => buildDataset('id,result\n1,pass', 'id,result\n1,pass')).toThrow('at least 2');
  });
});
