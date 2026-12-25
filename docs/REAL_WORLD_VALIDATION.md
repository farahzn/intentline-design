# External CSS validation

## Pass 14 · Repeatability

Reran the Pass 12 procedures on the pinned Workspace revision below. The unannotated JSON was byte-identical to the archived Pass 11 scan, with 471 observations in 305 patterns. The isolated frozen badge again matched 6px at default and differed from 26px under the supplied wide setting. Both scalar proposals remained unavailable. Chromium recovered the saved flag at 1280 and 320 CSS pixels. No new independent labels or participant observations were collected.

## Pass 12 · Recovery and derived spacing

Reran the default scan on the unchanged revision below. Byte comparison against the archived Pass 11 report succeeded. All 471 occurrences still map once to 305 groups. No default discovery coverage increase.

In a temporary copy of the four CSS files, freeze the stage badge gap at 6px. The upstream assertions in tests/design-system.spec.ts lines 37–48 establish the 6px and 26px outcomes. The original declaration supplies the control-gap-plus-2px expression. Use the [evidence workflow](DISCOVERY_INTELLIGENCE.md) with the copied observation's coordinates and a 24px control override. The documented expression yielded 6px by default and 26px under the override. Studio put the occurrence in First and withheld both scalar candidates from proposals. This is one controlled, explicitly annotated case. Discovery alone still cannot infer that relationship.

In Chromium at 1280 and 320 CSS pixels, search by citation, expand the flagged source with Enter, verify the difference, flag with Space, export, reload, reimport and restore. Both runs recovered one decision at the expected occurrence. Axe returned zero violations on the two expanded views. No human timing, accessibility certification or independent semantic review is implied.

## Pass 11 · Review trial

Used the same isolated Workspace revision (cc3d68c5f78206f63960cc164463859fffce7c6d), without policy or metadata enrichment. Run the [discovery command](REVIEW_WORKFLOW.md) on that checkout. Compare reviewPatterns(report) from @intentline/engine/review with the archived local Pass 10 JSON. No external files changed.

| Measure | Observed |
| --- | --- |
| CSS files / declarations / eligible | 4 / 1,595 / 576 |
| Analyzed / unresolved | 534 / 42 |
| Observations / patterns | 471 / 305 |
| Singletons / repeated / spanning files | 252 / 53 / 21 |
| Largest pattern | 17 occurrences |
| First / Next / Later | 0 / 93 / 212 |
| Patterns with candidates / with a proposal option | 90 / 55 |
| Candidate comparisons by pattern | 107 ambiguous exact, 92 partial |
| Candidate comparisons by occurrence | 260 ambiguous exact, 104 partial |

Flatten and sort all indices. They equal 0 through 470 once each. Removing only optional context reproduced every original observation with location. Within patterns there were zero disagreements on level, reason, context, property, raw value or candidate list. All 53 repeated patterns span selectors. Independent labels for false merges or unnecessary splits are unavailable. The legacy report produced 286 patterns. Context on 52 observations added 19 boundaries in aggregate.

**Effort.** Grouping removes 166 top-level rows (35.2%). Searching literal-token-match showed 90 patterns for 164 occurrences. Inspecting a source requires opening two disclosures. Reviewing everything still requires up to 471 individual decisions. No timed human study was conducted.

**Relevance.** Only upstream tests/design-system.spec.ts assertions (lines 37–48 and 88–101) informed labels. In separate in-memory CSS probes with the project's definitions, freeze title gap at 4px and badge gap at 6px, and model the editor card background as literal white. The title's control gap appeared among two candidates and the editor's card surface among three. The badge requires control gap plus 2px (6 to 26 as the control changes from 4 to 24). Neither of its two scalar candidates expressed that dependency. Thus both directly representable probes included the expected token, with one missed derived relationship. Alternative candidates remain unlabelled. These probes cannot establish precision on the unchanged project. Independent sign-off is pending.

**Performance.** For the 109,934-byte report, median grouping took 1.97 ms over 21 in-process calls using performance.now(). In a local Chromium production build, time from file selection through expected counts and two animation frames was 316 ms at 1280px and 200 ms at 320px. Filtering took 117 and 100 ms respectively. These single browser samples include automation overhead. Both widths fit after keyboard expansion. Axe reported zero violations on these filtered expanded views. This does not establish conformance or a latency guarantee.

## Pass 09 · Initial study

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
