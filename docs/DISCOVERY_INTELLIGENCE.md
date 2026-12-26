# How Studio orders discovery review

Start with **Patterns**. Expand one row to compare evidence across files. Switch to **Occurrences** to find individual uses. Search matches individual occurrences and filters the displayed count. Priority and repetition always refer to the full pattern. An empty First queue is valid.

## What counts as a pattern

The engine groups by classification, reason, exact property, normalized literal components, sorted unique candidate names, explicit expected role and enclosing at-rule chain. It uses the engine's scalar hex and length normalization. Component order matters. Unresolved expressions retain their original text. Selectors containing a colon, bracket opener or ampersand stay separate by selector, as do nonliteral findings. Inline TSX also retains file identity. Other selectors can share a row across files. An input index retains each duplicate, original spelling and location.

This identifies repeated syntax. Two unrelated plain classes can still have different intended roles. Legacy reports without context cannot distinguish enclosing rules. The review never applies a choice across a pattern.

## What deserves attention

| Queue | Evidence |
| --- | --- |
| First | Unknown reference, alias cycle, explicit role support for a match or a matching compatible candidate changing under a supplied setting |
| Next | Remaining repetitions or whole-value matches |
| Later | Remaining isolated observations |

Frequency breaks ties, followed by the serialized grouping key. Studio lists the reasons. An unknown reference may be provided by unscanned code. Priority does not change violation severity, Resolution Confidence, the baseline or the CLI result.

## Candidate evidence

Studio compares the supplied candidate list, bounded to 12 names per observation. Color properties accept color tokens and supported gap, margin and padding properties accept lengths. A whole-value match is ambiguous even with one candidate unless explicit roles agree. Conflicting roles or kinds are incompatible. Missing or duplicate definitions and unresolved evidence cannot support a proposal. A shorthand component match cannot stand in for the whole declaration.

Discovery reports may supply observation `expectedRole` and token `kind`, `role` and `settings` (setting name to scalar string). For example a token with value `4px` and settings `{"wide":"24px"}` differs from a frozen `4px` under wide. Unsupported expressions and incompatible units remain unresolved. These are supplied comparisons, without browser cascade evaluation. Ordinary CSS discovery provides no implicit roles or alternate settings. Verify the provenance of any enriched report.

See [external measurements](REAL_WORLD_VALIDATION.md) and [decision procedure](REVIEW_WORKFLOW.md).

## Pass 12 · Check a documented spacing dependency

A repeated literal can agree with a spec today and diverge when a control changes. Supply an independently documented relationship in a local evidence file. For a one-line badge.css containing `.badge{gap:6px}` and a separate CSS file defining `:root{--control:4px}`, use

```json
[{
  "fileName": "badge.css", "selector": ".badge", "property": "gap",
  "line": 1, "column": 8, "value": "6px", "context": [],
  "source": "Badge specification, spacing example",
  "expression": "calc(var(--control) + 2px)",
  "settings": {"wide": "24px"}
}]
```

Run `node scripts/discover.mjs --root ./example --evidence evidence.json --json > review.json`. Open review.json in Studio and search for the specification. The scanned default yields 6px. Overriding the referenced token with 24px yields 26px. Studio shows the discrepancy in First and disables scalar proposals. Check the original source before taking action. The source field is a supplied citation, with no automatic verification.

- Copy file, selector, property, one-based coordinates, raw value and enclosing context from a current scan. Omitted context means an empty chain. A missing, stale or duplicate target fails the command with exit 2. A matching location alone cannot establish provenance.
- Supply at most 1,000 entries in a 1 MiB file and 20 named settings per entry. Use unique JSON keys. A setting supplies the referenced token's value, not the result.
- One binary length addition or subtraction with one variable and a unit-compatible literal is supported. The existing calculator accepts px, em or rem with up to three fractional digits. Missing definitions, two references, runtime units and unsupported calculations remain unresolved. Differences or unresolved comparisons enter First. Fully matching comparisons follow ordinary ordering.
- Dependency evidence separates groups. It never writes an expectation or changes drift enforcement. With no evidence file the scanner does not guess the formula.
