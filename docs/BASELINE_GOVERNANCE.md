# Baseline governance

## Current state and release gate

On the audited repository the branch API reported main unprotected, required checks off, no active rules for main and an empty ruleset list. CODEOWNERS was absent. The collaborator listing exposed one account with push permission. The connected user has admin rights, but the integration received HTTP 403 on the detailed protection endpoint. Repository admin rights and integration permissions differ. No settings, permissions, owners or accepted allowances were changed.

**Enforcement is pending.** An identical allowance can legitimately appear more than once. Editing the baseline or weakening a policy can still suppress a failure if an author can bypass review. Duplicate JSON object keys now fail with exit 2, including escaped duplicates. Repeated entries in arrays remain distinguishable occurrences.

## Review procedure

1. Generate a candidate in a private local path using `npm run --silent drift -- --snapshot > /tmp/intentline-candidate.json`. Check the command status first. Never redirect into the active baseline. Use `git diff --no-index intentline.baseline.json /tmp/intentline-candidate.json` and inspect counts including identical entries, CSS context, selectors, role, value and token. Exit 1 from diff indicates differences.
2. Keep the public branch free of sensitive evidence. For each requested allowance record owner, issue, affected count, business reason and retirement date in the review. Include before/after policy modes and explain removed coverage. Test using the last accepted config and baseline on the changed CSS before accepting the new files. Review any unused allowances. Do not waive unresolved diagnostics.
3. A separate human with write, maintain or admin permission must approve the exact PR head with a line such as `Intentline-Approve: Retain two legacy spacing deviations until issue 42 closes`. The rationale must contain at least ten characters. The checker verifies the marker and reviewer identity. Humans verify the substance, debt duration and independence from the change.
4. After a push, obtain a fresh review. Recheck the latest run after review edits or dismissal. Require the GitHub review itself even if a past job was green.

## Implemented checks

Governance / policy-review runs on PR and review events with read-only contents and pull-request permissions. It lists changed paths using a merge-base diff with rename detection off, checks GitHub reviews and queries effective collaborator permission. It covers the root baseline and policy, ownership files, .github, scripts, engine and package manifests. A config pointing at a different baseline requires extending the protected paths before adopting it. A missing permission response fails the check. The first installation uses the proposed checker, requiring manual inspection. Subsequent runs use the base checker. The workflow definition itself is still mutable.

Unit tests exercise path coverage, self and bot rejection, missing rationale, outdated and dismissed reviews, changes requested and write versus read access. Push CI exercises these tests. No live PR approval/dismissal cycle was performed. A green push does not verify required-check enforcement.

## Administrator actions requiring approval

- Designate a second eligible maintainer. On this personal repository use explicit individual owners with write access. Add .github/CODEOWNERS to the base branch covering itself, all workflows, scripts, package and engine changes and both root intentline JSON files. CODEOWNERS routes requests. It cannot require approval alone.
- With repository administration write permission, configure branch protection or an active ruleset on main. Require PRs, code-owner review, at least one independent approval, dismissal of stale reviews and approval of the latest push by someone else. Restrict direct pushes, bypasses, deletions and force pushes including administrators. Require up-to-date branches and the drift and policy-review checks from the expected GitHub Actions source after their first verified runs.
- Test on a disposable PR before relying on enforcement. Change an allowance and a mode, verify failure without approval, approve with a rationale, push again, dismiss approval and verify each transition including merge eligibility. Test a workflow edit and a rename. Resolve discrepancies between PR and review-event check contexts before enabling a required gate.

Reinspect with `gh api repos/OWNER/REPO/branches/main`, `rules/branches/main`, `rulesets`, `collaborators` and `branches/main/protection` under the same repo endpoint. Detailed protection reads require administration read permission. See GitHub’s [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) and [branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) guidance.
