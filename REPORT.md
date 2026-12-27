# Which conclusions survive a change of weights?

At a cap of 2.63, fitting the panel and then clipping misses a target by
2.534 weighted people. Yet both targets can be met exactly. At 2.62 there is
no solution. This audit separates the two situations and shows the range
that remains even after a successful fit.

## Scope and provenance

The [survey package calibration manual](https://rdrr.io/cran/survey/man/calibrate.html)
describes calibration constraints, failures with bounds and options for
trimming. Design-aware calibration estimates a preferred set of weights.
RakeProof asks what **any** table with a common weight in each cross-classified
cell could imply. A general linear program can answer these questions too.
The specialised representation provides exact witnesses in a browser.

The [R data documentation](https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/UCBAdmissions.html)
describes the six departments in the 1973 Berkeley graduate admissions example.
The 24 historical counts are transcribed as aggregate facts from
[the tabulation on slide 3](https://www.datavis.ca/papers/CARME2015-2x2.pdf#page=3).
For each department A to F and source category male then female, n is admitted
plus rejected and y is admitted. These are application counts. We use no
individual records, original slides, software or artwork from these sources.
The observed 1,755 admissions out of 4,526 give 38.776%. We deliberately
withhold the joint totals as constraints while using the observed cell rates.
If the full joint totals are binding, every nonempty cell weight here is 1
and the interval collapses. The hypothetical range does not change the historical facts.

The community panel and sparse case are invented teaching examples. The simulation
generator challenges a method, not a population. No interviews or field trial were conducted.

## Model and proof

For a nonempty cell with n sampled people and y yes responses, assign
continuous weighted mass m. It must lie in [nL,nU] and contribute m y/n weighted
yes responses. Empty cells contribute zero. The row and column sums must equal
specified targets with a common positive total N. Divide the weighted yes
sum by N. Convex combinations of feasible tables stay feasible, so every
intermediate rate between the two reported extrema is attainable.

1. Subtract nL in each cell. Call the remaining row and column totals a and b.
   A negative total is already a contradiction. Send a from a source to rows,
   at most n(U−L) from each row to each column, then b from columns to a sink.
2. For any row set I and column set J, the excess g = a(I) − b(J) must cross
   to columns outside J. If those cells contain q observations, then
   g ≤ q(U−L). With g positive and q zero, no finite cap works. For example,
   rows A and B of [the sparse case](examples/gap.json) require 170. The
   first two columns take at most 110, leaving 60 for just 6 observations.
   Every single row and column passes the 3× check. The joint cut needs 10×.
3. Start at L. If maximum flow falls short, residual reachability yields a
   violated cut. Raise U exactly to L + g/q and repeat. Each update strictly
   increases U to a necessary lower bound from a finite set. The first feasible
   table and the last binding cut certify the minimum. There can be exponentially
   many cuts. Input limits are deliberate. The minimum may exceed the UI range.
4. At the requested cap, run successive shortest augmenting paths for costs
   y/n and −y/n, with reverse edges. The initial graph is acyclic.
   Bellman–Ford handles negative costs. Shortest augmentations preserve
   minimum cost at each flow value. The resulting integer flows after scaling
   attain the continuous linear optima by network integrality. Large capacities
   can make the worst-case augmentation count expensive.
5. [The checker](verify.mjs) recomputes all margins, costs, bounds and the cut.
   Each endpoint includes node potentials. For each cell the signed cost plus
   row potential minus column potential must be nonnegative if the mass can
   increase and nonpositive if it can decrease. Summing against any feasible
   change cancels potentials by the margins. No change can improve the signed
   cost. A [damaged proof](evidence/rejected.json) uses the feasible upper
   table twice. It passes a margins-only test and fails this optimality check.

### Arithmetic and interfaces

- The public input uses integer hundredths for limits. Cut gap and endpoint
  masses are in hundredths of a person. Minimum numerators and denominators
  are in natural weight units. Divide minimum witness entries by their
  separate scale. Cut indices are zero based in JSON. The UI uses letters
  and one-based column numbers. CSV input indices start at 1.
- At most 1,440,000 observations and 100,000,000 residual hundredths give
  scaled totals and cut comparisons up to 1.44 × 10¹⁴. Each residual cell
  capacity is at most 10¹². These integers fit exactly in JavaScript Number.
  Costs share the least common multiple of nonzero counts. Costs, potentials,
  fractions and verification cross-products use BigInt. The rate fraction is
  authoritative. Its decimal display is approximate.
- The pure kernel and verifier share input validation, rate and cost utilities.
  The [independent reference](reference.py) uses neither. The browser worker
  handles background sampling only. Cell exports and active proofs use the
  foreground solve. The CLI accepts UTF-8 input files and returns JSON. A
  conflict is a valid result. Rejected proof or malformed input exits 1.
- Use plain integer literals. On runtimes exposing JSON token source, integer
  values spelled with exponents or decimals are rejected. Older engines may
  round before validation. JSON duplicate keys follow last-value semantics.
  The verifier targets data objects from JSON, never executable inputs.

## Results and limits

| Check | Observed |
|---|---|
| [Unit and product cases](test.mjs) | 14 groups including 901 caps, zero support, a fixed floor, malformed CSV, sparse arrays, tampering and transpose invariance |
| [Exact small tables](evidence/reference.json) | 7,047 two-by-two cases, 1,752 feasible, zero fraction mismatches for minima and endpoints |
| Independent SciPy / HiGHS | 320 seeded inputs, 207 feasible and 71 with no finite cap, maximum absolute difference 1.78 × 10⁻¹⁵ against a 10⁻⁸ tolerance |
| [Browser](evidence/browser.txt) | Chromium at 320, 390, 768 and 1366 pixels, two languages, keyboard, names, scroll, reload, four downloads and rejected proofs |

The small grid covers all cell states empty, one no or one yes, total 1 to
3, every compatible split of that total and three bound pairs. It uses exact
half-person steps. A 2 by 2 table has only one free mass and the extremal
constraints on this grid have integer or half-integer breakpoints. The larger
comparison uses seed 20261227 and optimises directly in individual cell weights.

[Matched trials](evidence/benchmark.json) use seed 27593. For 200 synthetic
squares of side 2–7, create sparse counts, generate a feasible mass table
using random interior or boundary assignments, then reduce the cap to one
on every fourth case. The baseline alternates row and column scaling from
the original counts for up to 1,000 passes or a maximum absolute target
error of 10⁻⁸. It clips once and accepts errors up to 10⁻⁷. Both methods get
the same input and a 2 s per-case test ceiling on one AMD EPYC 9V74 CPU
under Linux, Node 24.22.3, 192 MiB V8 old space. Times exclude process startup.

| Method | Valid tables on 151 feasible cases | Median | p95 |
|---|---:|---:|---:|
| Rake then clip | 58 | 0.103 ms | 2.457 ms |
| Two extremes plus certificate verification | 151 | 0.619 ms | 7.069 ms |

All 93 missed feasible cases had converged before clipping. The evidence
retains each input. The exact method also certified the other 49 as infeasible.
Simple clipping was faster and has no general infeasibility test. This
comparison does not measure any specialised bounded survey package.
On 50 additional dense 12 by 12 grids the exact path including verification
took 13.80 ms median, 38.51 ms p95 and 55.15 ms maximum. Peak process RSS
for the full comparison was 76,192 KiB. Timing varies by machine and run.
Physical phones, screen readers and real survey workflows remain untested.

## Rights

The original implementation and examples use the MIT licence. External test
dependencies are installed separately. SciPy and NumPy include BSD terms and
additional notices for bundled components. Playwright uses Apache 2.0, pyee
uses MIT, greenlet uses MIT and PSF terms, and typing extensions uses PSF terms.
No third-party binaries are included in the archives.

## 中文摘要

若同一交叉单元格内每人的权重相同，二元指标的极值可用最小费用流计算。
把下限贡献先扣除，检查若干行的剩余量是否超过某些列能接收的数量和跨列容量。
每次失败都产生一个必要的上限下界。最终用达到该下界的表格证明可行，
再用两张极值表和残余边的势函数证明范围。200 个合成案例中，151 个可行，
简单截断只保住 58 个，但运行更快。极值表只用于敏感性分析，不能据此挑选发布结果。
