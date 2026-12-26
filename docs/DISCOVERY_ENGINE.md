# Discovery and enforcement

Discovery helps choose what to investigate before a policy exists. Enforcement checks explicit expectations. Both run locally. Neither writes source.

## Start with discovery

From the Intentline root, install with `npm ci --ignore-scripts` and build with `npm run build -w packages/engine`. Use a trusted local project directory.

```sh
npm run discover -- --root ../project
npm run --silent discover -- --root ../project --include 'src/**/*.css' --include 'src/**/*.tsx' --exclude '**/*.test.tsx' --json > /tmp/intentline-discovery.json
```

The default includes **/*.css. Repeating --include replaces the default with the union of supplied patterns. Patterns are Node path.matchesGlob patterns against root-relative paths. Quote them to prevent shell expansion. Exclusion wins. Hidden entries, symlinks beneath the root, node_modules, vendor, build, dist and coverage are skipped. The scanner follows no stylesheet imports. Include definition files explicitly if narrowing the search.

The CLI sorts paths and caps traversal at 32 directory levels, 50,000 entries, 500 files, 1 MiB per file and 10 MiB total. Narrow the scan if a limit is exceeded. A completed discovery returns 0 even with observations. Read diagnostics for malformed CSS, invalid TSX and skipped styles. Usage, I/O, no matching files and traversal limit errors return 2. Discovery never runs as part of the default drift gate.

Import the compact JSON into Studio for a searchable advisory list. File paths, selectors, declaration values and token data can be sensitive. Keep reports private. Studio accepts 1 MiB and 1,000 observations plus diagnostics combined. Narrow the input for larger scans, keeping shared token definitions in scope.

## Reading evidence

The engine API `discover([{ fileName, source }])` accepts CSS and TSX source strings. Its discovery report has files, tokens, observations, diagnostics and summary fields. The summary counts declarations, eligible uses, analyzed uses and unresolved uses. Every eligible occurrence is counted once. Observations include unresolved uses. They are not a count of defects.

| Evidence | Meaning | Follow-up |
| --- | --- | --- |
| Potential · literal-token-match | At least one normalized literal equals an available token value. For shorthand spacing a candidate can match just one component. | Check which component matched, role, theme and propagation before selecting a token. |
| Potential · unknown-reference | A supported reference or alias target was absent from the scanned definitions. | Check excluded files, imports and runtime providers. |
| Information · literal-color or literal-spacing | Supported literal with no candidate in this scan. | Review repetition and policy before declaring drift. |
| Information · unresolved | Unsupported syntax, scoped or conflicting definitions, cycle or alias limit. | Inspect source. Do not treat unresolved input as compliant. |
| Enforcement finding | A configured comparison found visible or invisible drift. | Inspect setting, baseline status, preview and confidence. |

Only direct, unique top-level :root declarations supply global candidates. Other definitions conservatively disqualify that ID even if their values agree. The inventory records one entry per CSS name with a resolved terminal string or reason. Standalone var references can follow up to 32 simple aliases. No fallback evaluation, specificity, import ordering, shadow roots or runtime substitution. File selection can change candidates. Suggestions are sorted and limited to 12 per observation. Equal values carry no semantic authority.

## Static subset

- Consider foreground, background, border color longhands, outline-color, fill, stroke, caret-color and accent-color. Accept a single hex color with 3, 4, 6 or 8 digits. RGB, gradients, named colors and compound background syntax are outside the comparison grammar.
- Consider margin, padding, logical and physical variants, gap, row-gap and column-gap. Accept zero or decimal px, rem and em lengths and simple whitespace-separated literal shorthands. Percentages, mixed literal/reference lists and functions outside the supported calculation are unresolved.
- Also examine a standalone custom property reference on other properties for resolvability. Resolving a scalar does not validate that property's CSS grammar. Embedded references outside supported forms may be skipped. Token definitions themselves are not usage findings.
- For optional TSX, the TypeScript parser and syntax diagnostics inspect direct JSX style object literals on lowercase intrinsic elements. String literals, substitution-free templates and ordinary numeric spacing values are supported. React numeric lengths are converted to px. Dynamic values stay unresolved. Spreads, nonliteral style objects, custom components, computed names and duplicate fields are skipped with diagnostics. No source is executed. A standalone TS object lacks a reliable link to rendered styles, so .ts files are excluded. There is no general React, CSS-in-JS or Tailwind analysis.

## Check propagation with approved settings

The existing enforcement config accepts optional settings. For example, to require a title to follow a documented spacing change, use this complete config beside card.css.

```json
{
  "tokens": {"--gap": {"kind":"length","value":"4px","role":"spacing"}},
  "settings": {"wide":{"--gap":{"kind":"length","value":"24px","role":"spacing"}}},
  "files": {"card.css":[{"selector":".title","property":"gap","token":"--gap"}]}
}
```

Run `npm run --silent drift -- --config /path/to/intentline.json --json`. A fixed 4px matches the base and fails wide. A direct reference follows both. Every setting replaces whole token entries over the base dictionary. Supply derived expected lengths explicitly in each setting. Roles are still required for semantic comparisons. Each evaluation contributes to matched, finding and diagnostic counts. A setting name participates in baseline identity. Old unlabelled entries apply only to base checks. Settings drive enforcement. Themes remain separately supplied preview evidence.

One binary calc addition or subtraction is supported with whitespace around the operator. Operands must be literals or direct resolved references in the same px, rem or em unit. Up to eight integer and three fractional digits are accepted. Arithmetic uses integer thousandths and negative results stay unresolved. No nesting, multiplication, percentages, cross-unit conversions or viewport math. Discovery follows simple operand aliases. Enforcement and preview require resolved token dictionaries. The raw expression is preserved when a calculated mismatch is emitted.
