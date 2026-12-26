# Reading a repository scan

The overview counts supported file paths before filtering, then parsed files. A parsed file may contain zero eligible declarations or skipped styles. Eligibility covers supported color and spacing properties and simple token references. Counts come from the engine's CSS rule declarations and extracted static styles. An unresolved declaration can also yield an observation. Neither the file ratio nor declaration ratio measures correctness.

- **Confirmed** requires an explicit matching file, selector, property and token expectation in root intentline.json. The worker runs base values and named overrides separately. Each result counts, including the same location under different settings. Theme dictionaries support value comparisons and confidence in the explorer. No policy verdict or baseline subtraction is made.
- **Potential** includes possible token bypasses and missing references. Equal values are leads. Scope, overrides or unscanned imports may change their meaning.
- **Information** includes literals worth grouping. Repeated counts are groups with multiple occurrences. Priority comes from the existing review evidence rules. Zero first-priority groups does not establish compliance.
- **Unresolved** includes unsupported syntax, dynamic values, conflicts and alias cycles. Discovery follows simple unambiguous root aliases up to 32 hops. No cascade, application build, inferred semantic contract or rendered component preview. TypeScript supports bounded static JSX style objects and explicitly typed CSSProperties constants. It cannot prove the binding or use of a named type. CLI file selection is unchanged.

Expand a pattern and a file. Hex swatches and pixel bars (capped at 120 px) compare extracted values. Inspect source and verify role and theme behavior. A recommended configured token can produce a correction. For an eligible exact CSS match, a recorded human proposal can produce a draft declaration. Copying neither writes a file nor proves a safe fix. Check priority flags, shorthand semantics and scope in the original code. No TSX rewrites.

## Live validation

Production Studio in Linux Chromium, real anonymous REST responses, no repository scripts, single observations during Pass 16 development. Times are worker milliseconds from retrieval through result assembly, excluding initial bundle load. Gap is the largest observed animation-frame interval during the automated wait through overview display, including test overhead. These are illustrative, not latency guarantees.

| Repository and revision | Requests | ms / gap ms | Parsed / found | Declarations | Analyzed / eligible | Unresolved | Token records | Potential / info | Repeated |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| farahzn/intentline-design feature/pass-15-release-readiness d1eb693 |19|3678 / 127|15 / 15|433|191 / 206|15|21|17 / 93|9|
| farahzn/intentline-design main 1623825 |3|990 / 62|0 / 0|0|0 / 0|0|0|0 / 0|0|
| farahzn/recruiter-intelligence-workspace cc3d68c |32|4771 / 159|29 / 30|1608|534 / 579|45|53|164 / 310|53|
| kevquirk/simple.css b9f70e1 |5|1325 / 283|2 / 4|541|110 / 207|97|21|2 / 191|28|
| oxalorg/sakura 1eab9fd |12|1956 / 108|9 / 9|947|369 / 389|20|0|0 / 389|45|
| necolas/normalize.css fc091cc |4|1150 / 29|1 / 1|57|7 / 9|2|0|0 / 9|1|

All six requests for scans reached an overview. No exclusions entered. Only Intentline's feature branch supplied explicit checks, with 21 matches and zero violations, consistent with CLI drift. Elsewhere confirmed counts of zero mean no applicable config. Workspace was partial with three unsupported style diagnostics and one excluded file. Simple.css supplied root tokens. Normalize.css provided a reset stylesheet with no detected token system. No claim about broader organizational practice follows. The portfolio URL supplied was Workspace again, counted once.

For reproduction, paste https://github.com/ followed by each name and choose the indicated branch or leave blank for defaults. Compare commit before comparing metrics. Space runs across quota windows. Record overview numbers, expand the first pattern and file, compare the pinned href and line against the observation. This check passed on all five nonempty scans. In a separate checkout at cc3d68c5f78206f63960cc164463859fffce7c6d, all 474 Workspace coordinates aligned with property starts, including one camelCase TSX name. Example [source location](https://github.com/farahzn/recruiter-intelligence-workspace/blob/cc3d68c5f78206f63960cc164463859fffce7c6d/src/board/design-system.css#L7). No exhaustive check of GitHub's rendered links. Chromium clipboard text matched recorded test proposals on Intentline and Workspace. The latter paired background #fafafa with --wash. This was an interaction test without semantic approval.

Workspace had 18 single-candidate observations. In isolated in-memory probes based on the [upstream gap assertions](REAL_WORLD_VALIDATION.md), freezing the title at 4px included the control-gap token among two candidates. Freezing the badge at 6px did not recover its control-gap-plus-2 relationship. Supply explicit settings for derived intent. No other inferred labels, precision estimate or independent sign-off. Treat the observed 283 ms frame gap and unmeasured mobile memory as follow-up risks.
