# Architecture and decisions

## Current boundary

Callers supply a filename and source text. The engine does no file discovery and never executes the input. Its two synchronous parser entry points expose native trees for internal use.

| Entry point | Result | Failure behavior |
| --- | --- | --- |
| `parseCss(fileName, source)` | PostCSS Root with source locations | Invalid CSS can throw CssSyntaxError |
| `parseTypeScript(fileName, source, language)` | TypeScript SourceFile using explicit ts or tsx grammar | Parser recovery can return a partial tree |

## Decisions for pass 01

1. **Keep the engine independent of React.** npm workspaces share a lockfile and local package resolution. All packages are private. Studio uses a separate strict DOM and JSX configuration.
2. **Use native parsers.** PostCSS preserves declaration locations. The TypeScript compiler distinguishes JSX from type assertions and is a runtime dependency. Native trees couple internal analysis to parser versions, so future reports should contain plain data.
3. **Compile before testing.** Strict NodeNext compilation produces the same ESM entry point the tests import. Node's test runner avoids a separate transform pipeline. The JavaScript tests exercise runtime behavior and are outside the TypeScript check.
4. **Keep processing local.** No database, authentication, hosted backend or paid AI API is required. Future automation should consume the same deterministic report as Studio.

## Planned data flow

A local caller will provide files, token definitions, theme mappings and semantic policy. Analysis will extract references and source spans, resolve aliases per theme, then evaluate rules. Findings should carry the rule ID, location, observed value, expected role and supporting evidence. Studio and CI should consume serialized findings without importing parser trees. Keep proposed edits separate from source writes.

## Technical limits

Parsing cannot determine computed styles, runtime branches, dynamic CSS-in-JS or the active theme. A SourceFile alone provides no project-wide type or import resolution. CSS analysis surfaces parse diagnostics. TS and TSX rules will need equivalent safeguards. Missing theme values, cyclic aliases and ambiguous roles must remain explicit unknowns. Equal colors alone cannot establish semantic intent or prove a replacement safe.

## Pass 02 — Visible Drift

The public CssAnalysis contract accepts one stylesheet, a token dictionary keyed by ID and explicit expectations. Supply the appropriate token kind for each property. The engine does no CSS property grammar validation. Each expectation targets an exact, case-sensitive rule selector string and property. Selector lists must match in full. Repeated declarations and rules inside media queries are checked individually regardless of cascade or active theme.

The report counts matching declarations and returns findings in expectation order, then source order. Each finding includes the token ID, selector, property, original observed and expected values, and one-based declaration line and column. The comparison accepts:

- Three, four, six and eight digit hex colors with implicit opaque alpha.
- Decimal px, rem and em lengths in the same unit, plus zero across units.

Diagnostics identify malformed stylesheets, missing expectations in source, unknown tokens, conflicting targets, unsupported values (including variables) and incompatible units. Identical expectations are deduplicated. This is static declaration analysis. It cannot prove a rendered difference, infer semantic intent or evaluate TS and TSX styles.

## Pass 03 — Invisible Drift

For a standalone var(--name), the engine looks up the exact custom property name in the supplied token dictionary. The existing selector and property expectation supplies the reference token for that context. Role strings are caller-defined, trimmed and case-sensitive. Different IDs may share a role.

| Comparable token values | Roles | Result |
| --- | --- | --- |
| Equal | Same | Match |
| Equal | Different | Invisible Drift |
| Different | Either | Visible Drift only |

Reference comparisons require both roles and compatible kinds. Missing roles, unknown references and incompatible kinds produce diagnostics. Literal CSS retains value-only checks. Invisible findings retain the original expression, both token IDs, declared values, roles, equality result and declaration location.

The dictionary supplies resolved values for one context. The scanner does not evaluate stylesheet custom property definitions, alias chains, fallbacks, composite expressions or runtime overrides. Equality uses Pass 02 normalization and cannot prove browser rendering across themes.

## Pass 04 — Visual Inconsistency Explorer

Node generates the sample from CSS fixtures before Vite starts or builds. Studio validates imported report fields with Zod and renders them as text. Only validated hex strings supply swatch colors. Filtering precedes grouping so a file search narrows the source list as well as the counts. Reports carry declaration evidence and coordinates. Opening files in an editor requires a future integration.

## Pass 05 — Cross-theme Fix Preview

A browser-safe engine export shares normalization with the scanner without importing PostCSS or TypeScript. Each theme supplies its own resolved token dictionary. The current side preserves a literal or looks up a standalone CSS variable. The proposed side looks up the expectation token. Missing entries never fall back to the scan value or another theme.

Rows classify normalized values as changed, unchanged or unresolved. Unsupported expressions, incompatible kinds and incomparable units stay unresolved. A changed value for Invisible Drift warrants review because the scan found equal values. This comparison cannot predict actual rendering, contrast, cascade effects or whether a change is beneficial. Theme aliases must be resolved upstream.

## Pass 06 — Resolution confidence

The browser-safe function assessResolution evaluates the expected token for one finding. It recalculates the preview from the supplied themes and checks the normalized scan values against the drift classification. Its output includes preview rows, supporting evidence, manual review reasons and blockers. The first applicable decision wins.

1. **Withheld** when evidence conflicts or is incomplete. Examples include no themes, unresolved comparisons, reference inconsistencies, kind changes and missing or contradictory semantic roles.
2. **Review needed** when any theme changes value or the finding concerns visible drift. A literal supplies no observed token role.
3. **High** when a semantic correction preserves the value in every supplied theme and both roles agree with the scan throughout.

Confidence describes the supplied evidence only. The engine cannot detect omitted themes, verify policy authorship, resolve aliases, evaluate contrast or guarantee browser rendering. The level is a deterministic decision, with no probability attached.

## Pass 07 — Automated prevention

The Node CLI validates configuration with Zod, reads CSS relative to the config and calls the same engine as the sample generator. It never writes source or baselines. JSON output can include theme mappings. Confidence remains advisory.

Version 1 baselines store one entry per occurrence. Each scan consumes matching entries once using file path, selector, property, rule, token and value evidence including available roles. Coordinates are excluded to tolerate line movement. Enclosing rules and at-rules now contribute to occurrence identity. Older baselines for nested declarations require review because they omit this context. Renames and changes to raw value spelling can count as new drift. Unused allowances can also reflect reduced coverage. Review them before accepting a snapshot.

## Pass 10 — Separate observation and enforcement paths

The Node discovery CLI owns bounded directory traversal. The pure engine takes source strings, indexes CSS definitions across the supplied files, then resolves uses independently of file order. It retains unresolved evidence and matches normalized values with no semantic inference. TSX uses TypeScript syntax diagnostics and direct JSX object fields only. See [discovery decisions](DISCOVERY_ENGINE.md).

The enforcement CLI still defaults to the base dictionary. Each explicitly supplied setting is an additional independent run of the same expectations. Setting labels are preserved in JSON and baseline entries. A shared restricted arithmetic helper supports length comparison in discovery, enforcement and preview. Confidence treats a calculated mismatch as requiring review.

Studio validates discovery separately and searches its observations. Only enforcement data reaches the existing evidence, theme and confidence components. Older reports without a mode remain on the enforcement path. The row cap includes discovery observations and diagnostics.

## Pass 11 · Review boundary

The CSS collector retains enclosing rules and at-rules as optional context. The browser-safe engine subpath @intentline/engine/review exposes pure reviewPatterns and exportReview functions. Studio validates incoming JSON, derives groups once per report, filters by occurrence and stores decisions in memory keyed by original index. A successful replacement resets state. Invalid input preserves it. A local download serializes decisions and proposed rules. No write path links this UI to project files or baseline acceptance.

[Grouping and candidate rules](DISCOVERY_INTELLIGENCE.md) intentionally preserve uncertainty. [Manual adoption](REVIEW_WORKFLOW.md) uses the existing CLI contract. Enforcement reports retain their separate preview and confidence path.

## Pass 12 · Session and evidence boundaries

Drafts and recorded decisions are scoped to one loaded report. Export serializes only recorded work. Restore validates decisions, recomputes proposals and checks the version 2 envelope against a canonical digest of the parsed Studio report. Arrays retain input order. No browser storage, remote service, reviewer authentication or automatic adoption is involved.

The optional discovery evidence file uses the same duplicate-key guard as enforcement. It attaches a citation and settings to one matching observation. The browser-safe review module evaluates the supplied expression using the existing bounded calculator. Unsupported comparisons remain visible. Neither the baseline nor CI drift logic consumes this annotation.
