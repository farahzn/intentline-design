# From discovery to an approved check

1. Build Intentline and run `node scripts/discover.mjs --root /path/to/project --json > discovery.json`. Open the JSON in Studio locally.
2. Expand a pattern, compare candidates, then expand a source location. Check the original selector, duplicates, conditional rules and theme behavior against the design specification. Keyboard users can Tab to each disclosure and press Enter.
3. Flag uncertain uses for review. Record a rationale for an intentional exception or explicitly choose a compatible whole-value CSS candidate and explain a proposed expectation. An exception is a note only. Neither choice suppresses findings. Clear or replace a decision as needed.
4. Use **Show drafts** to find unfinished edits across filters and views. Record or discard each draft to enable export. Drafts survive closing a row. They remain in memory only. Clearing a decision also clears its draft.
5. Export before replacing a report or closing Studio. Keep the report and download together and private. Recorded decisions across all filters are included. Studio warns before replacing work, even after a download. Browser exit warnings are best effort and can be skipped on mobile.
6. Reopen the same discovery report, then choose **Restore review** and select the exported JSON. Confirm replacement if needed. Restoration resets filters. Verify the count and decision details. A rejected file preserves the current review.

Version 2 advisory downloads contain records by original observation index, evidence, decisions, proposed rules and a SHA-256 identifier of the validated report. Use localhost or HTTPS for the browser digest. The identifier checks report compatibility. It does not authenticate the reviewer or source. Studio rebuilds proposals and compares the entire envelope, ignoring object key order. Changes to validated report fields or array order can invalidate a review. Unrecognized report metadata stripped on import does not participate. Use only trusted files, up to 8 MiB per review. Pass 11 downloads remain manually reviewable but lack the identifier needed for safe automatic association.

Identical proposal targets are deduplicated and conflicting choices block export. Restoration grants no approval.

## Validate a draft

Inspect each path and token in a trusted working copy. Create a separate draft config beside copied CSS files, preserving relative paths. Copy each approved proposal's expectation into the corresponding files array. Obtain token definitions, roles and settings from the project's authoritative sources. Preserve existing checks. For a minimal trial use button.css containing `.label{color:#aabbcc}` and draft.json containing

```json
{
  "tokens": {"--ink": {"kind": "color", "value": "#abc"}},
  "files": {"button.css": [{"selector": ".label", "property": "color", "token": "--ink"}]}
}
```

From Intentline after building, run

```sh
node scripts/drift.mjs --config /path/to/copy/draft.json --json
```

Check matched counts and diagnostics. Expect one match and exit 0. Change the copy to #aaa and expect exit 1 for new drift. Exit 2 requires resolving an input or configuration problem. Equal literals can pass. Test alternate settings to demonstrate propagation where required. A rule covers every matching selector and property in that file, including other conditional contexts. Reject an overbroad proposal. Review the diff, rerun the project's checks and only then deliberately transfer approved config edits. Keep baseline acceptance separate.

## Approval models

**Personal.** Review and explicitly approve your own local configuration. No second reviewer is required for a personal trial. This offers no independent protection.

**Team.** Require independent review of policy, workflow and baseline changes, explicit debt rationale and required checks on protected branches. Verify actual branch rules, bypass privileges and ownership enforcement before relying on them. CODEOWNERS alone cannot enforce approval. Follow [baseline governance](BASELINE_GOVERNANCE.md). Local review exports grant no exemption.
