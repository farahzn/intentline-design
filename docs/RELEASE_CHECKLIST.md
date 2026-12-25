# Limited public MVP release checklist

**Decision: NO-GO.** Internal evaluation with trusted local inputs can continue. A checked item records evidence for this audit only. Recheck the exact candidate before release.

## Verified locally

- [x] Confirm Pass 07 ancestry, clean start, configured GitHub author and separate Pass 08 branch.
- [x] Run `npm ci --ignore-scripts`, then `npm run check`. Inspect the two Lucide warnings and the number of declarations actually checked.
- [x] Run `npm audit`, `npm audit signatures` and `git diff --check origin/main HEAD`.
- [x] Run `python apps/studio/smoke.py` after building. Confirm mixed findings, repeated import, diagnostic details, empty states, keyboard activation, preview and confidence.
- [x] Inspect desktop and narrow screenshots and run axe on the sample and imported evidence. Record limitations in [the audit](MVP_READINESS_AUDIT.md).

## Required before public access

- [ ] Engineering and repository owner review the full diff from main. Protect policy, workflow and baseline changes with required review. Verify a PR cannot silently weaken the gate by editing its own controls.
- [ ] Product and engineering agree on a supported CSS subset. Review nested declarations newly exposed by context-aware baseline matching and retire obsolete allowances.
- [ ] Validate an independently maintained design system with its owner. Record coverage, missed drift, false positives and acceptable report sizes. Set an import limit or demonstrate responsive behavior within documented bounds.
- [ ] Verify keyboard-only operation and announcements with a screen reader, physical touch use, zoom and contrast. Address critical issues and record owner sign-off. Treat [brand migration](DESIGN_SYSTEM_GAPS.md) as a separate review.
- [ ] Require green hosted checks on the final reviewed SHA. Inspect browser steps individually. Preserve logs, confirm no secrets or private fixture contents in artifacts and remove the temporary audit branch trigger when retiring the branch.
- [ ] Review public documentation for exact CSS scope, local data handling, report contents, diagnostic exit codes and advisory confidence. Agree on support, rollback owner and explicit release approval.

## Integration and rollback

Use one reviewed comparison of the cumulative Pass 08 tip against main. Earlier tips are ancestors. Avoid merging each branch individually. Require the drift check, keep original history and obtain explicit merge approval. No merge, branch protection change, publishing or deployment was performed during this audit.

If a later release fails, stop promotion. Reproduce against the last reviewed SHA, revert the offending change through a reviewed commit and repeat the same checks. Restore policy and baseline together when necessary. Never regenerate a baseline merely to make CI pass.
