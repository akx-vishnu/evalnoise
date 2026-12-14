# EvalNoise

[![CI](https://github.com/akx-vishnu/evalnoise/actions/workflows/ci.yml/badge.svg)](https://github.com/akx-vishnu/evalnoise/actions/workflows/ci.yml)

**Your new prompt scored higher. Is that real?** EvalNoise compares two runs of the same LLM eval set and tells you whether the difference is larger than luck.

**Live: https://evalnoise.vercel.app**

![EvalNoise showing that a 7.5 point gain on 40 cases could be noise](docs/result.png)

## Features
- Paired tests: exact McNemar for pass/fail, sign-flip permutation for scores
- 95% paired bootstrap interval, and a chart of what chance alone would produce
- The cases that got worse, even when the average went up
- How many test cases you need, and the smallest change your set can catch
- Correction for trying many prompt variants
- Breakdown by category, and a Markdown summary for your pull request
- CSV, TSV, JSON and JSONL input. Everything runs in your browser

## Input
Two files with `id` and `result` (or `score`), plus optional `category`:

```csv
id,category,result
case-001,billing,pass
case-002,refunds,fail
```

Or one table with `id,a,b` in the first box.

## What it does not do
It does not run your prompts or grade outputs. It cannot tell whether your eval set represents real users or whether your grader is right.

## Architecture
```mermaid
flowchart LR
  F[CSV / JSON / JSONL] --> P[parse.ts: pair cases by id]
  P --> S[stats.ts: McNemar or permutation, bootstrap, sample size]
  S --> V[Verdict, noise chart, flipped cases]
  S --> M[format.ts: Markdown summary]
```

## Stack
React, strict TypeScript, Vite, Vitest, oxlint, GitHub Actions, Vercel.

## Run locally
```bash
npm install
npm run dev     # http://localhost:5208
npm test
npm run build
```

## Credit
Built by [Akshaj V Nair](https://akshajvnair.vercel.app) · [![GitHub akx-vishnu](https://img.shields.io/badge/akx--vishnu-181717?logo=github)](https://github.com/akx-vishnu)

MIT licensed.
