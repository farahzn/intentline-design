# Pass 09 · External CSS validation

**Limited evidence of additional value. Independent sign-off pending.** This was a local, isolated study of Recruiter Intelligence Workspace revision cc3d68c5f78206f63960cc164463859fffce7c6d. No application source, personal records or raw scan report is included. Only upstream assertions defined scored labels, per the review decision. The operator recorded labels and verified computed values before invoking Intentline. This is not a maintainer-reviewed benchmark.

## What was measured

The board separates global variables, board aliases and semantic tokens for surfaces, state, stage and spacing. Reusable cards and badges also appear in the design-system showcase. Some declarations use computed expressions. The existing CI checker inspects two CSS files and selected JSX attributes in four TSX files for hex literals. It skips comments and token definitions. Its check and one native regression test passed at the pinned revision using TypeScript 5.9.3.

Count rule-owned declarations in the two stylesheets covered by that checker, excluding token definitions, global CSS, TSX, showcase strings and mutations. Eligibility here means available to configure, including compound expressions. It does not imply supported syntax or independently known intent.

| Default snapshot | Count |
| --- | ---: |
| Eligible board / showcase stylesheet occurrences | 120 / 229 |
| Total eligible | 349 |
| Configured from explicit propagation assertions | 2 (0.57%) |
| Successfully evaluated | 1 (50% configured, 0.29% eligible) |
| Unsupported configured | 1 (calculated badge gap) |
| Unconfigured, unknown correctness | 347 |
| True positives / false positives / false negatives among evaluated originals | 0 / 0 / 0 |
| True negatives | 1 |

The original has no labelled positive among evaluated declarations, so recall and precision are undefined. The badge expression is a known compliant abstention with exit 2. A coarse lexical inventory found 171 straightforward variable, hex or simple length candidates. It cannot classify the remaining syntax or establish correctness. The default CLI configuration shipped with Intentline was not used for these external measurements.

## Ground truth and controlled changes

Upstream design-system tests at lines 37–48 assert two gap pairs at the default and maximum slider settings. A separate Chromium harness loaded the original board styles and verified 4/6px and 24/26px before scanning. Lines 88–101 exercise a separate validation editor and assert that the raw example fails and the card-surface replacement passes. That assertion is scoped to the editor. It does not establish a production-wide token rule.

| Isolated test | Intentline | Existing hex check |
| --- | --- | --- |
| Replace either gap with 9px in separate runs | Both detected | Neither flagged |
| Freeze title at 4px | Default match, missed propagation failure. Second scan at 24px detects it | Neither flagged |
| Two identical 9px gaps after accepting one | One existing, one new, exit 1. Single accepted occurrence exits 0 | Neither flagged |
| Editor raw color / asserted replacement | Visible drift / match | Flag / pass |
| Equal-color general surface substituted in editor | Invisible drift under distinct role metadata | Pass |
| Equivalent white literal in editor | Value match | Flag |
| Missing target, missing observed mapping, conflicting expectations | Three distinct diagnostics, exit 2 each | No color violation |

For a **default-only propagation challenge** count the two 9px edits and the frozen 4px edit once each against the upstream two-state contract. TP 2, FN 1, FP 0, TN 1 using the original title control. Recall 2/3. With the explicit second-state scan the frozen case is detected, giving TP 3, FN 0, FP 0 on those probes. The unsupported original remains separate. These are deliberately injected errors, not an estimate of defect prevalence. The two asserted editor cases add one TP and one TN in their own test. Duplicate, diagnostic and ambiguous probes are excluded from accuracy totals.

The equal-white substitution was verified visually equivalent by computed CSS. Upstream tests do not explicitly reject that substitution. Its classification is exploratory and excluded from ground truth. No separate board theme dictionaries were found. Slider states are not themes. Cross-theme tests remain synthetic. Keep the existing checker for literal policy and TSX coverage, plus the upstream computed-style tests. Intentline adds value for configured spacing and tracking occurrences.

## Reproduction and effort

1. Check out the pinned external revision into a temporary directory. Inspect tests/design-system.spec.ts, the board token stylesheet, shared components and showcase. Run the existing check:tokens and test:tokens scripts. Do not copy application files to this repository.
2. Count declarations with PostCSS walkDecls where the parent is a rule. Record the test labels before scanning. Load the two gap elements with the board and token sheets in a disposable browser document. Check computed column gaps before and after the documented override.
3. Build the Intentline engine. In a separate temporary config use the board stylesheet and two exact gap expectations from those test locators. Supply the control token under its actual ID and a derived length target for the badge. Set the two resolved values per state. Run `npm run --silent drift -- --config /absolute/path/config.json --json` for each state. Capture exit codes separately.
4. Repeat on isolated one-edit copies for the table above. Use the existing validator's validateCss function on the identical strings. Capture a snapshot of the first 9px edit before duplicating it. Test the editor separately with one background-color expectation and its two resolved white surface entries. Do not infer additional semantic labels.
5. Configuration effort was manual. Two production expectations, two numeric targets per state, one separate sandbox expectation and two resolved surface aliases. No discovery, alias expansion or reliable person-time estimate. A second reviewer must freeze a larger label set before another accuracy study.

## Pass 10 repeat

The isolated checkout remained at the same revision. The previously frozen upstream assertions supplied the only scored expectations. The scanner now resolves the calculated badge gap and runs both settings from one config. No extra production intent was assigned from token names or matching values. [Detection coverage](DETECTION_COVERAGE.md) records the new measurements, including discovery across all four CSS files, a separate TSX probe and timings. The Pass 09 tables above are historical. The native hardcoded-color and propagation checks remain valuable.

## Pass 11 · review evidence

Repeated the default four-file CSS discovery on the same pinned revision using Node 24.22.3. Compared the original Pass 10 JSON with the new scan in source order. Removing only the new optional nesting metadata gave identical content for all 471 observations. All 471 indices appeared exactly once across 305 patterns. Of those, 53 repeat, 21 span files and the largest contains 17 occurrences. The queue contains 93 Next and 212 Later patterns. None met First criteria.

There are 166 fewer initial rows (35.2%). Reviewing all locations still requires 471 inspections. No human task times or usability outcomes were measured. An independent mechanical check found zero groups mixing reason, classification, property, enclosing context, candidate list or lowercased raw value. This cannot detect unrelated component roles behind identical literals. Semantic grouping errors and missed opportunities outside supported syntax remain unverified. Thirty unsupported values and twelve scoped or conflicting references remain visible.

Of 164 candidate-bearing occurrences, 106 have ambiguous scalar matches, 18 have one scalar without role evidence and 40 match only shorthand components. Neither labelled gap appears as a discovery observation in the original, so natural candidate precision and recall are undefined.

In an isolated in-memory copy of board.css, replace the card-title control gap with 4px and the stage-badge calculation with 6px. Compare against the two upstream expectations from Pass 10. The expected control ID appeared among two candidates (one hit in one directly labelled scalar case). The badge's two equal-value candidates omit the required control-plus-2px relationship. Neither tracks the asserted change to 26px. This is a missed derived expectation. Do not extrapolate from these mutations or infer the intended semantics of the other candidates.

With files preloaded, time discover and reviewPatterns separately using performance.now, discard one warm-up and sort 30 sequential runs. Median by nearest rank and p95 were 6.27 / 12.79 ms for scanning and 2.01 / 6.04 ms for grouping. These local measurements exclude startup, disk, serialization, rendering and human review.
