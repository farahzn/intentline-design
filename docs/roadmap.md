# Product scope and milestones

Intentline helps design system maintainers and developers find drift, inspect evidence and decide whether a token replacement preserves intent. For example, text and border tokens can share a color in light mode but diverge in dark mode.

Only milestone 1 is in this pass. Each later milestone has a proposed acceptance check.

| Milestone | Outcome | Acceptance check |
| --- | --- | --- |
| 1. Foundation | Private workspaces and parser entry points | Clean install, strict compile and CSS, TS and TSX smoke tests pass |
| 2. Visible Drift | Compare observed styles with explicit token expectations | A fixture reports a mismatched value at its source line and accepts a matching control |
| 3. Invisible Drift | Apply semantic rules to token roles | Flag a border token used for text even when colors match. Leave unconfigured roles unresolved |
| 4. Visual Inconsistency Explorer | Group related findings in React Studio | Trace each group to individual source locations and rule evidence |
| 5. Cross-theme Fix Preview | Compare original and proposed values in each configured theme | Show a dark-mode regression and identify missing mappings without changing files |
| 6. Resolution Confidence | Explain support for a proposed fix using role fit, alias resolution and theme coverage | Show evidence and uncertainty. Withhold a recommendation when evidence conflicts |
| 7. Automated drift prevention | Run local checks in CI against an accepted baseline | Fail on a new policy violation while keeping existing findings visible |

Package distribution, deployment and hosted services are outside the foundation scope.
