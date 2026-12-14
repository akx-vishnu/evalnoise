# DEVLOG: EvalNoise

## 2026-12-14
**Built:** a browser app that pairs two LLM eval runs by case id and reports a verdict (exact McNemar or sign-flip permutation), a paired bootstrap interval, a chance-only distribution chart, flipped cases, per-category breakdown, sample size, correction for variants tried, and a Markdown summary.

**Why this idea:** teams compare prompts on small eval sets and ship on a few points of difference. Research found papers and library advice for the right tests, but no small no-signup tool that answers the question. It is also a different genre from the recent security and ops projects.

**Idea scores** (demand, gap, feasibility, future, reach; 1 to 5 each):
| Idea | Demand | Gap | Feasible | Future | Reach | Total |
|---|---|---|---|---|---|---|
| EvalNoise (eval significance) | 4 | 4 | 5 | 5 | 4 | 22 |
| Prompt cache break finder | 4 | 2 | 5 | 4 | 4 | 19 |
| Dependency-ordered PR review | 5 | 2 | 4 | 4 | 4 | 19 (Pyor, Cribelo and River already exist) |
| FinSight India | 4 | 2 | 3 | 3 | 4 | 16 |

**Decision:** the verdict follows the exact test, not the bootstrap interval, because on small sets the interval can exclude zero when the test does not (5 flips one way gives p = 0.0625). The page says so.

**Bug:** the first noise chart used 41 fixed bins and looked broken on pass/fail data, where only a few outcomes are possible. It now draws one bar per possible outcome. With 9 flipped cases there is no bar at zero, which is correct: an odd number of coin flips cannot tie.

**Lesson:** check charts on the real shape of the data, not only that the numbers are right.

**Tests:** 28.

**Not done:** no local preview run (starting the server was declined); checked on the live site with headless Edge.

**Screenshots:** marketing\slide-1.png to slide-10.png, docs\result.png.
