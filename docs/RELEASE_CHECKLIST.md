# Limited public MVP release checklist

## v0.1 Beta · current gates

- [ ] Verify the [solo owner decision or independent review](BASELINE_GOVERNANCE.md) against the current PR head and base. Historical team requirements below apply to multi-contributor releases.
- [ ] Check CI, dependency audit and signatures, regression tests, packaged browser workflows, and drift. Reconfirm final owner merge authorization.
- [ ] Check main after merge and obtain separate owner publication approval for its exact SHA. Follow [Pages instructions](GITHUB_PAGES.md) and verify the deployed URL before sharing.

## Pass 14 · Internal evaluation candidate

- [x] Run a clean build, audit dependencies and rehearse both study orders in Chromium, including fresh-session restoration.
- [x] Recheck Workspace evidence and query branch protection without modifying settings.
- [ ] For each distribution, verify the [candidate archive](RELEASE_CANDIDATE.md) and the hosted Chromium, Firefox and WebKit jobs against its exact commit.
- [ ] Collect independent results, address errors and complete manual accessibility, brand and team governance review. No public release authorized.

## Pass 13 · Product experience

- [x] Apply light semantic colors, ship local font licenses and test configured contrast pairs.
- [x] Exercise keyboard entry and dismissal of the guide, switching samples and reduced motion.
- [ ] Obtain approval of the mark, palette, typography and wording. Verify zoom, physical devices, screen readers and forced colors manually.
- [ ] Run [independent sessions](USABILITY_VALIDATION.md) and review comprehension, mistakes, abandoned tasks and lost work before a public decision.

## Pass 12 review reliability

- [x] Reconcile the default Workspace report and test the frozen badge at two settings with an independently documented relationship.
- [x] Exercise review export, reload and restoration at desktop and narrow widths. Test stale evidence, incompatible units and changed report metadata.
- [ ] Verify hosted browser results for the proposed release commit. Keep the two Pass 11 histories separate until a deliberate integration decision.
- [ ] Run the [human validation protocol](USABILITY_VALIDATION.md), assess interrupted mobile sessions and obtain independent sign-off before public release.

## Pass 11 review gates

- [x] Reconcile occurrence indices and original evidence with Pass 10. Compare grouped and individual counts on the external report.
- [x] Test incompatible candidates, conflicting proposals, required rationale and unchanged report input.
- [x] Exercise keyboard disclosures, invalid metadata recovery and export through a temporary CLI draft. Local Chromium, Firefox and WebKit passed at 1280, 375 and 320 CSS pixels.
- [ ] Verify hosted Chromium, Firefox and WebKit results for the exact release SHA.
- [ ] Obtain independent labels for mixed-role groups and derived dependencies. Measure human review effort against the ungrouped view.
- [ ] Test disclosure, filtering, decision changes and downloads with screen readers and physical devices. Validate team controls separately before any protected-governance claim.

**Decision: NO-GO.** Internal evaluation with trusted local inputs can continue. A checked item records evidence for this audit only. Recheck the exact candidate before release.

## Pass 10 update

- [x] Compare discovery against the same external revision and separate static coverage from enforcement labels. See [measurements](DETECTION_COVERAGE.md).
- [x] Exercise clean and mutated cases across both upstream settings. Confirm setting-specific baselines, diagnostics, opt-in TSX and unchanged enforcement defaults.
- [x] Import discovery and legacy enforcement reports. Verify discovery offers no automated recommendation, preview or enforcement outcome.
- [ ] Obtain independent labels for candidate relevance and larger enforcement coverage. Exercise production theme mappings and representative TSX style objects.
- [ ] Retain Pass 09 governance, physical-device and assistive-technology gates.

## Pass 09 update

- [x] Run a pinned external CSS study against upstream assertions. Record exclusions, unsupported expressions, injected outcomes and the existing validator comparison in [validation](REAL_WORLD_VALIDATION.md).
- [x] Test malformed reports, combined row and size caps, named controls, Enter, Space, Escape and focus recovery. Record [capacity limits](PERFORMANCE_LIMITS.md).
- [x] Test duplicate-key rejection and review decision logic. Verify [current protection state](BASELINE_GOVERNANCE.md) without changing settings.
- [ ] Obtain independent maintainer sign-off on a larger prelabelled set including cross-theme semantic cases. Freeze labels before scanning.
- [ ] Confirm an eligible second reviewer, enable protections with owner authorization and verify the live negative and positive PR paths. Unit tests alone cannot close this gate.

## Verified locally

- [x] Confirm Pass 07 ancestry, clean start, configured GitHub author and separate Pass 08 branch.
- [x] Run `npm ci --ignore-scripts`, then `npm run check`. Inspect the two Lucide warnings and the number of declarations actually checked.
- [x] Run `npm audit`, `npm audit signatures` and `git diff --check origin/main HEAD`.
- [x] Run `python apps/studio/smoke.py` after building. Confirm mixed findings, repeated import, diagnostic details, empty states, keyboard activation, preview and confidence.
- [x] Inspect desktop and narrow screenshots and run axe on the sample and imported evidence. Record limitations in [the audit](MVP_READINESS_AUDIT.md).

## Required before public access

- [ ] Engineering and repository owner review the full diff from main. Protect policy, workflow and baseline changes with required review. Verify a PR cannot silently weaken the gate by editing its own controls.
- [ ] Product and engineering agree on a supported CSS subset. Review nested declarations newly exposed by context-aware baseline matching and retire obsolete allowances.
- [ ] Validate an independently maintained design system with its owner. Record coverage, missed drift, false positives and acceptable report sizes. Validate the import limits on representative hardware.
- [ ] Verify keyboard-only operation and announcements with a screen reader, physical touch use, zoom and contrast. Address critical issues and record owner sign-off. Treat [brand migration](DESIGN_SYSTEM_GAPS.md) as a separate review.
- [ ] Require green hosted checks on the final reviewed SHA. Inspect browser steps individually. Preserve logs, confirm no secrets or private fixture contents in artifacts and remove the temporary audit branch trigger when retiring the branch.
- [ ] Review public documentation for exact CSS scope, local data handling, report contents, diagnostic exit codes and advisory confidence. Agree on support, rollback owner and explicit release approval.

## Integration and rollback

Use one reviewed comparison of the cumulative Pass 10 tip against main. Earlier tips are ancestors. Avoid merging each branch individually. Require the drift check, keep original history and obtain explicit merge approval. No merge, branch protection change, publishing or deployment was performed during this audit.

If a later release fails, stop promotion. Reproduce against the last reviewed SHA, revert the offending change through a reviewed commit and repeat the same checks. Restore policy and baseline together when necessary. Never regenerate a baseline merely to make CI pass.
