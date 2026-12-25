# Reviewing patterns

Run [discovery](DISCOVERY_ENGINE.md) and import the JSON in Studio. Start with First, then inspect repeated Next rows. Expand a summary to compare candidates and see original locations. Use Individual occurrences for a flat list. Search narrows the visible occurrences. Evidence counts always describe the entire pattern. [Record decisions](REVIEW_WORKFLOW.md) separately at each location.

## Grouping contract

The engine's `reviewPatterns(report)` returns ordered groups with zero-based indices into the unchanged observations. Keep report and indices together. Recompute after any edit. A group represents shared review evidence. Its members can require different decisions.

- Require equal classification, reason, lowercased property, explicit role, candidate names (sorted), source language and enclosing rule or at-rule context. Old reports lack enclosing context. Rescan before relying on scope.
- For supported literals compare normalized hex including alpha or ordered length components with units. Zero lengths compare across units. Keep distinct properties even within the same category.
- Ordinary literal selectors can differ across components and files. Retain the selector for pseudo states, attributes, inline uses and unresolved declarations. Isolate unresolved inline expressions. CSS cascade, component roles, class naming conventions and application states cannot be inferred. Check each original before proposing a rule.

## Why now

First covers missing references, supported role agreement or an exact compatible scalar whose supplied setting differs. Next covers repetition or compatible scalar equality. Later covers the rest. Within a tier, larger groups precede smaller ones, then first appearance breaks ties. Priority is independent of enforcement severity, blocking policy and Resolution Confidence.

Studio rechecks candidate values using the property's color or length grammar. A shorthand component match provides partial evidence only. A conflicting kind, role or value disqualifies a suggestion. Unknown or duplicate token definitions leave evidence missing. Multiple equivalent choices can remain ambiguous even when one has role support. No token is selected automatically.

Optional metadata may be supplied by a trusted report producer. For example, an observation with `"role":"control"` may reference a token entry with `"name":"--space","kind":"length","value":"4px","role":"control","settings":{"wide":"24px"}`. Studio accepts up to 20 setting entries per token with names and values up to 100 characters. Only supported differing values are listed. This describes what a fixed literal would miss **if** that expectation applied. The CSS scanner supplies no inferred roles or settings. Missing overrides do not prove stability. The 12-candidate scan limit still applies.
