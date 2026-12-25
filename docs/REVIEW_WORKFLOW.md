# Local review workflow

1. From the repository run `npm ci --ignore-scripts`, then `npm run build`. Run `npm run --silent discover -- --root ../project --json > /tmp/discovery.json`. Start Studio with `npm run dev` and import the report. Keep source paths and values private.
2. Expand a row with Enter. Compare definitions, source context and any documented roles. Verify against the component specification or a test. Mark Further review when evidence is incomplete. An Exception requires a nonblank rationale. It suppresses nothing. To propose enforcement for CSS, type a token ID explicitly. TSX discovery cannot create CSS rules.
3. Export advisory review before replacing the report or closing Studio. Decisions live in memory only. Changing a decision resets its fields. Export includes hidden decisions too. Clear a decision with Unreviewed. Check every draft, including exceptions, for completeness. The download contains a decision log and a proposedConfig.files fragment. Studio has no approval or reimport mechanism for this download.
4. Work beside the target project's config in a separate draft file. Verify paths against the trusted checkout. Reconcile duplicate or conflicting expectations. A selector/property pair covers every match in a file, including other nesting contexts. Never adopt a location-specific exception as a global rule. Copy only reviewed entries into the existing files arrays. Supply verified tokens and overrides, retaining the existing baseline and policy. Do not feed the whole download to drift.

For example, a standalone draft beside button.css could contain

```json
{"tokens":{"--gap":{"kind":"length","value":"4px"}},"files":{"button.css":[{"selector":".label","property":"gap","token":"--gap"}]}}
```

Run `npm run --silent drift -- --config ../project/intentline.draft.json --json` from Intentline. Inspect matches, diagnostics and findings in every setting. Exit 2 requires correction or investigation, 1 signals blocking drift and 0 still requires evidence review. Compare the draft with the existing config. After explicit approval, apply only the approved diff and rerun against the active config. Never take a baseline snapshot as part of adoption.

## Operating models

**Personal.** Scan, evaluate and approve changes locally. Independent review is optional where existing policy permits. This offers no independent governance guarantee.

**Team.** Submit configuration, policy and any separate baseline changes for independent review. Require CI checks and use protected branches where configured. Follow [baseline governance](BASELINE_GOVERNANCE.md). Local review exports confer no approval and cannot override repository safeguards.
