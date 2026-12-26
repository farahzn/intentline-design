# Pass 18 · Interface and resolution verification

**GO for supervised owner review. Hold public release.** See the [walkthrough](OWNER_QUICK_START.md) and [Vercel settings](VERCEL_DEPLOYMENT.md). No public deployment, service purchase or external repository edits.

## Reproducing the owner reports

Built the baseline from Pass 17 (519a55a) and compared the reported repositories at identical upstream revisions. In production Studio on isolated HTTPS, enter the URL on the default branch without exclusions or folder filters. Select Analyze, inspect the state, then export Discovery report. These single-run Chromium measurements cover worker retrieval and analysis. File counts are parsed versus discovered. No imported report or mock was used for these five rows.

| Public repository and revision | Requests | ms | Files | CSS token records | Analyzed / eligible | Primary result |
|---|---:|---:|---:|---:|---:|---|
| [Water.css](https://github.com/kognise/water.css) d950cbc | 18 | 2908 | 15/19 | 21 | 53/101 | Partial, no actionable finding |
| [Open Props](https://github.com/argyleink/open-props) f39ab7c | 35 | 4486 | 32/84 | 731 | 72/178 | Partial, no actionable finding |
| [Primer CSS](https://github.com/primer/css) e7ebac6 | 19 | 3247 | 16/18 | 0 | 1/1 | Unsupported preprocessor sources |
| [Recruiter Workspace](https://github.com/farahzn/recruiter-intelligence-workspace) cc3d68c | 32 | 4212 | 29/30 | 53 | 534/579 | Partial, one review group with four locations |
| [Normalize.css](https://github.com/necolas/normalize.css) fc091cc | 4 | 1175 | 1/1 | 0 | 7/9 | No recognizable system, partial |

- Water.css retained 48 unresolved declarations. Its entry points import separate light and conditional dark variables. Shared names across definitions remain ambiguous. No assumption of the active theme or of a clean scan.
- Open Props reproduced **343** review groups on Pass 17. Alphabetical selection spent the 32-file cap on documentation and extras before core font, size and color sources. The root detector missed :where(html) and unresolved identifiers became cards. Pass 18 prioritizes entry points and local imports, accepts document-level roots and moves uncertain references to discovery. Inventory changed from 288 to 731 records. The sets of files differ, so comparing raw unresolved counts would not measure accuracy. Zero cards cannot rule out drift.
- Primer's worker completed on both builds. The cause of the owner's stop remains unknown. There was no timeout, rate rejection or observed crash in these runs. Its two CSS paths are under hidden Storybook directories. The 16 scanned TSX files are examples. The tree contained 113 SCSS sources, now disclosed as unsupported. No Sass compilation is attempted. Retry with a narrower folder after a worker failure. A tree beyond the API cap requires local analysis.
- Workspace exposed one repeated, same-stylesheet background matching --wash. The isolated archive check verified the [first pinned link](https://github.com/farahzn/recruiter-intelligence-workspace/blob/cc3d68c5f78206f63960cc164463859fffce7c6d/src/style.css#L48), both swatches, user-confirmed clipboard text, JSON download and reset. This is a review hypothesis. The test did not establish semantic intent.

## Evidence and correction boundaries

Recognition uses supported token JSON, explicit rules, multiple resolvable CSS definitions or definitions accompanied by uses, aliases or theme signals. This heuristic does not certify design intent. The browser inventories nested string value or $value leaves in tokens.json, token.json and matching dot-suffixed files, including hex, px/rem/em and simple brace aliases. It caps names at 12 levels and inventory at 1,000. JSON naming is never translated into an assumed CSS identifier. Object-valued token formats, generated modules and complete theme evaluation are outside scope.

PostCSS follows leading quoted relative .css import edges in retrieved regular blobs. Only eligible, in-scope tree paths can enter the queue. Conditional edges can supply evidence but cannot prove token availability. Same-file or transitively imported definitions and resolvable aliases are required for live corrections. No full cascade, bundler, dynamic variable or remote import evaluation. Scope and exclusions cannot reduce the initial recursive tree. The 32-file, 2 MiB, 35-request and 60-second ceilings remain. The primary view initially shows up to twelve groups per section. Category filters appear when there are alternatives. Typography is only available for applicable explicit findings, without general font inference.

How to fix uses the exact short single-line declaration from source in live scans. Copy requires a compatible property and value, verified definition and sufficient evidence or explicit human review. Important, ambiguous or missing declarations are withheld. Imported reports cannot verify the original formatting. A single-location unified diff is available only for high-confidence configured findings with a real revision, complete scope, safe path and unique standalone semicolon-terminated LF line. It carries the base commit and up to three lines of context. Check the SHA before using git apply --check in a clean checkout. Git does not enforce the informational SHA header. No public project tested yielded such a patch. A deterministic mocked API case downloaded the patch and checked its resulting bytes after applying it in a temporary directory. Removing the imported definition withheld the correction.

## Quality and checks

- **Purpose** — Unresolved references no longer dominate the first screen. Guidance connects the pinned line and proposed edit with a rescan. Relevance still needs maintainer review.
- **Functionality** — Clean install, typecheck, 38 engine and 33 root tests, production build, five Python checks and drift passed. Drift matched 21 with zero findings or diagnostics. npm audit found zero vulnerabilities. Verified 29 registry signatures and 16 attestations. Vite emitted Lucide use-client warnings. The two Vercel configurations passed schema validation. No real Vercel origin was created.
- **Perfection** — The 1280 × 720 landing page went from 744 to 720 CSS pixels tall. The demo went from 2103 to 1726. No desktop landing scroll at 1024 × 600 or 1366 × 768. Natural scrolling at 320px. Chromium with a 200% zoom profile reported 640 CSS pixels across a 1280px window with no horizontal overflow on landing or demo. Tab focus measured a 3px outline. Sampled axe checks reported no violations on landing and demo. Regression checks include keyboard filtering, reduced-motion mode and both study orders. Native Safari, physical devices, assistive technology and independent human review remain pending. WebKit is a separate engine-level check.

Run npm ci --ignore-scripts, npm run check, npm audit, npm audit signatures, python3 -m unittest discover -s scripts -p 'test_*.py' and python3 apps/studio/smoke.py. Generate the source-free bundle with python3 scripts/package_beta.py /tmp/Intentline-beta.zip using a fresh path. Verify the approved HTTPS alias with apps/studio/verify_beta.py before any general release.
