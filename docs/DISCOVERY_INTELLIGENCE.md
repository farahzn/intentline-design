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
