# Intentline MVP readiness audit

## Pass 14 · GO for supervised trials, NO-GO for public MVP

The [candidate assessment](RELEASE_CANDIDATE.md) records product evidence and blockers. Automation reached the expected evidence in both scripted orders and recovered a flag in a fresh session. The study has zero independent responses. Human comprehension, accessibility and team governance remain open. No change to scanning coverage or protected-branch settings.

## Pass 13 · GO for facilitated trials, NO-GO for public MVP

- **Purpose.** Two synthetic reports let people compare explicit enforcement with advisory discovery before scanning a project. No evidence yet establishes first-time comprehension.
- **Functionality.** The app's own CSS policy now checks 21 declarations. A sample exercises semantic roles, theme consequences and a documented derived gap. Scanner coverage is unchanged.
- **Perfection.** The light theme, local fonts, guide, focused navigation and empty-state guidance address observed gaps. Actual people have yet to test the [study tasks](study/TASKS.md). Do not claim accessibility conformance or faster review.

Keep independent labels, team protections, integration review and the existing manual release gates open.

## Pass 12 decision — NO-GO for a limited public MVP

Continue internal evaluation on trusted inputs. The following evidence supersedes earlier limitations on draft retention and review restoration.

- **Purpose.** An explicitly documented spacing relationship explains why a visually correct value can drift under a different setting. The default scanner still needs independent evidence for that relationship.
- **Functionality.** The unchanged external scan retained all 471 observations. Recovery worked after a reload at two widths. The report identifier guards against accidental mismatches. It cannot verify the author's identity or intent.
- **Perfection.** Filters preserve drafts and pending work prompts before replacement. Browser termination can still lose unexported work. Independent review, timed human tasks, screen readers and physical devices remain open. See [validation protocol](USABILITY_VALIDATION.md).

## Pass 11 decision — NO-GO for a limited public MVP

Continue trusted local trials. [External validation](REAL_WORLD_VALIDATION.md) measures structural grouping and three controlled probes. Earlier decisions remain historical.

- **Purpose.** 166 fewer top-level rows and visible source evidence make triage possible. No measured human time savings or independent assessment of grouping usefulness.
- **Functionality.** All 471 occurrences survived. Two direct candidate probes surfaced the expected token. One derived relationship was missed. A reviewed draft passed matching CSS and blocked a changed value. Enforcement still requires explicit expectations.
- **Perfection.** Keyboard disclosure, export, focus recovery and malformed import recovery passed in Chromium. Notes depend on manual export. Screen-reader and physical-device trials, independent semantic review, protected team governance verification and timed usability testing remain open.

Before public use, validate candidate quality and false merges with maintainers, test whether users understand proposal scope and ambiguous matches, and close the outstanding release checks below.

## Pass 10 decision — NO-GO for a limited public MVP

Internal discovery trials can proceed. [Coverage results](DETECTION_COVERAGE.md) supersede earlier measurements for this pass. Earlier sections are historical.

| Luri principle | Decision evidence |
| --- | --- |
| Purpose | No-policy discovery surfaced 164 potential value matches across four CSS files. This provides a review queue. Whether the suggestions fit design intent has not been independently judged. |
| Functionality | Static analysis covered 120 of the original 349 occurrences. Explicit checks passed all four original setting comparisons and caught three controlled edits. The narrow TSX trial added no successfully analyzed values. |
| Perfection | Studio separates searchable advisory observations from enforcement evidence. Actual report checks at 320px and 1280px passed. Screen-reader and device testing remain pending. |

High priority remains governance activation and independent adjudication. Medium priority includes unsupported values, ambiguous definitions, manual review of equal-value candidates and report-size limits. The scanner cannot certify the rendered cascade or complete project compliance.

## Pass 09 decision — NO-GO for a limited public MVP

Internal trials can continue. [External validation](REAL_WORLD_VALIDATION.md) established a narrow, useful result. [Governance](BASELINE_GOVERNANCE.md) and [report limits](PERFORMANCE_LIMITS.md) describe what is protected and what remains open.

| Luri principle | Evidence and decision |
| --- | --- |
| Purpose | Detected two injected spacing errors outside Intentline and separated new debt from an accepted duplicate. The native checker covers literal policy more broadly. Retain both. |
| Functionality | Conditional. Two configured declarations among 349 eligible, one evaluated successfully. An upstream propagation failure required the second setting to detect. Computed expressions and semantic intent without explicit policy remain unresolved. |
| Perfection | Improved keyboard access and bounded report imports. Activation moves focus to evidence, Escape returns to the selected row, and reset restores search focus. No screen-reader or physical-device sign-off. |

High priority remains independent approval. Main reported no enforcement and only one writer was visible. The new review check is advisory until protected and tested against real PR review events. Independent ground-truth sign-off remains pending by design. No repository settings changed.

Local clean install, strict checks, builds, 23 engine and 12 CLI/governance tests passed. npm audit reported zero known vulnerabilities, with 27 verified registry signatures and 14 attestations. [Hosted run](https://github.com/farahzn/intentline-design/actions/runs/51800768343) passed all three browser engines. An additional local axe 4.14.1 run found a visible label mismatch in the new row naming. Moving added text into the accessible description resolved it. Sample and diagnostics then returned zero violations. This does not certify accessibility.

## Historical Pass 08 decision

**NO-GO for a limited public MVP.** Continue internal trials with trusted reports. The constrained CSS workflow works end to end. We still lack an independent project trial, proof that contributors cannot weaken enforcement without review, and assistive-technology validation. These are release judgments. They do not imply that a specific repository protection is absent.

## Scope and evidence

Audited Pass 07 at 878134a on feature/pass-08-mvp-hardening. Reviewed scanner, value normalization, preview, confidence, CLI, schemas, Studio, CSS, workflow and history. The accepted trial covers explicit CSS files and exact selector/property expectations, direct custom property lookups, hex colors and comparable simple lengths, local JSON and read-only previews. A clean default scan covers three body declarations only.

No repository discovery, TS/TSX drift analysis, runtime cascade, token alias resolution, automatic edits, editor navigation or guarantee of rendered contrast. Unconfigured selectors are outside the denominator. The TS/TSX tests exercise parsers.

## End-to-end result

The reproducible fixture in apps/studio/integration.py writes a card stylesheet, two expectations and three themes in a temporary directory. It invokes the real CLI and imports its stdout into the production Studio build.

| Step | Observed outcome |
| --- | --- |
| Snapshot a 12px gap against 8px and a correct text token | One accepted occurrence. Recheck exits 0 and retains it. |
| Duplicate the gap and use a border token for text | Exit 1. Two new findings, one accepted. Studio shows two groups and both gap locations with their different statuses. |
| Open the semantic group with Enter | Equal #aabbcc and #abc swatches, border versus text roles, card.css line 1 column 29. |
| Inspect preview and confidence | Light unchanged, Dark changes to #fff, Print lacks the replacement. Recommendation withheld. |
| Replace text with an unknown reference | Exit 2. Import shows a located diagnostic. Empty and invalid reports are tested separately. |

Desktop screenshot review confirmed the sample hierarchy and the imported semantic explanation, declaration, badge and theme rows. The narrow screenshot showed visible filters and a wrapping property label. These are engineering observations, without external participant data.

## Issue register

Severity denotes potential impact before remediation. High affects enforcement or trust. Medium affects comprehension, access or scale. Low concerns polish.

| Severity / state | Reproduction and evidence | Disposition |
| --- | --- | --- |
| High · fixed | Snapshot a violation under @media print and move it to @media screen. Pass 07 returned exit 0 and one existing occurrence. | Preserve enclosing rules in findings, Studio and baseline identity. Regression now requires exit 1. Review legacy nested entries before replacing them. |
| High · fixed | Give the config both ui.css and a leading-space variant. The previous Zod trim collapsed them to one key. | Reject padded keys before scanning. CLI regression requires exit 2. |
| High · open | Review a change that adds its own identical baseline entry or changes the policy to report. The CLI trusts versioned allowances and checks the submitted policy. A local probe doubled one allowance and submitted two matching violations. Both counted as existing and the CLI exited 0. | Require independent review of policy, workflow and baseline changes. Test protected PR behavior. The Actions permissions endpoint returned 403, so administrative settings were not established. |
| High · open validation | Run the default scan. Only three declarations match. A separate probe with one matching selector and one unconfigured mismatch returned one match and no findings. | Compare coverage and false positives against a maintainer-labelled independent project before making public quality claims. |
| Medium · fixed | Import mixed new and existing duplicates. Previously the Studio schema discarded enforcement flags. Import a missing reference and only its reason appeared. | Retain per-occurrence flags and diagnostic coordinates. Browser assertions cover both. |
| Medium · fixed | Filter to zero, then import a different report named audit.json again. The old filename key retained filters. Whitespace-only token IDs also passed string validation. | Reset state after each successful import. Reject blank evidence IDs, preserve the last valid report on error. |
| Medium · fixed | On a 320px layout activate a row. The detail panel started 754 CSS pixels down and focus remained in the list. | Narrow layouts focus and reveal evidence. Measured top 0 after activation. Keyboard test checks focus and position. |
| Medium · mitigated | Generate one declaration per selector with a distinct expectation for each. The scanner previously walked the entire tree per expectation. | Index declarations once. Large report parsing and list rendering remain synchronous. Measure memory and establish a supported import size. |
| Medium · open | Navigate using a screen reader and select a group. The implementation uses a large polite live region. Announcement length and focus recovery have not been verified by a user. | Test NVDA and VoiceOver, including a failed import and movement back to the results. |
| Low · open | Inspect the narrow sample and production build. Property labels wrap, colors diverge from the brand, and Vite warns twice about Lucide use-client directives. | Review wrapping and dependency upgrades separately. See [design gaps](DESIGN_SYSTEM_GAPS.md). |

## Verification log

- Local Node 24.22.3 and npm 11.19.1. Clean `npm ci --ignore-scripts` installed 28 packages. Final `npm run check` passed strict checks, 23 engine tests, eight CLI tests, both builds and three configured matches with zero diagnostics.
- CLI tests cover missing files, bad policies, malformed CSS, conflicting expectations, unsupported values, unknown tokens, shifted lines, duplicate counts, altered baseline evidence and extra fields. A malformed baseline is rejected. A valid deliberately expanded baseline is trusted.
- `npm audit` reported zero known vulnerabilities. `npm audit signatures` verified 26 registry signatures and 14 attestations. No penetration test was conducted. Treat project configuration as trusted local file access. JSON validation is structural and does not authenticate report provenance. Studio renders imported text through React and restricts swatches to hex values.
- `python apps/studio/smoke.py` passed on local Chromium 156 at 1280, 375 and 320 CSS pixels. Tests include search, filters, empty state, repeated imports, evidence, preview, confidence and keyboard activation. Local WebKit lacked shared libraries and local Firefox timed out. Hosted browser results below use Playwright 1.56.0. Mobile means touch and viewport emulation, with Firefox using narrow touch viewports. No physical iOS or Android device was tested.
- Temporary axe-core 4.14.1 checks on Chromium at 1280 and 320 found zero violations in the initial sample and imported semantic view. No horizontal overflow observed. These snapshots do not establish WCAG conformance. Screen readers, manual zoom and a full keyboard traversal remain unverified.
- Exploratory local Node measurements for 100, 1,000 and 2,500 distinct mismatched rules were 27/1118/3611 ms before indexing and 42/136/189 ms after. One run each, identical finding counts, variable load. No throughput guarantee.
- [Initial hosted gate](https://github.com/farahzn/intentline-design/actions/runs/51798732519) passed. [Browser installation](https://github.com/farahzn/intentline-design/actions/runs/51798857501) failed on Ubuntu 26.04 before running browser tests. Pinning Ubuntu 24.04 enabled [all three browser steps](https://github.com/farahzn/intentline-design/actions/runs/51798979604).

## Luri’s quality framework

**Purpose — demonstrated within the fixture.** A visually identical semantic mistake is detected and its potential dark-theme effect explained. Whether real teams choose better fixes remains an open research question.

**Functionality — conditional pass.** The same evidence survives CLI enforcement and Studio import. Missing mappings withhold confidence. Baseline integrity depends on review and scan coverage depends on explicit policy.

**Perfection — incomplete.** Narrow navigation and diagnostic detail improved. Automated accessibility evidence is encouraging. Independent usability, assistive technology and design consistency still need review.

## Integration

Git history from main at 1623825 through a8e8f69, ef564fe, 0a10477, fca02f1, 070a7df, f22c545 and 878134a is linear. Pass 08 contains those commits. Review the cumulative diff once and inspect the Pass 07 to 08 delta separately. No branch was merged. Use the [release checklist](RELEASE_CHECKLIST.md) for promotion and rollback.
