# Baseline governance

## Owner decision for a solo release

The owner revised this policy for the solo-maintained non-commercial portfolio beta. This supersedes older release notes that require a second maintainer in every case. The first installation on PR #1 uses the proposed checker because main lacks it. Inspect the workflow and checker manually before deciding. Subsequent runs use the checker from the base branch.

Independent human review remains the default for protected changes. An alternative is explicitly scoped to the personal Intentline repository (ID 1511412013) and its owner (GitHub user ID 244390844). Governance verifies the open PR targets main from the same repository, the owner opened it, the full commit list resolves to the owner as author and ends at the current head, and the collaborator list consists of the owner alone with admin permission. Any additional collaborator, fork, unresolved or different commit author, repository transfer or changes-requested review disables this path. GitHub lists at most 250 PR commits, so longer histories need independent review. API errors fail closed. Commit attribution alone cannot prove who wrote a change. For outside contributions or team work use the independent process even when GitHub attributes all commits to the owner.

1. Inspect the entire diff, policy and baseline, test results, security findings, known limitations and any workflow modifications. All engineering, security, browser and drift checks still apply. A non-commercial use case is a policy condition, not something the checker can infer.
2. On the PR Conversation tab, the owner posts a **new top-level comment** with exactly this first line and a substantive rationale on the following line. Use full 40-character hashes from the latest Governance log, head first. Do not include brackets, quotes or code fences.

```text
Intentline-Owner-Approve: <head SHA> <base SHA>
<owner's own reason for accepting this exact change and its risks>
```

3. Use at least ten characters of explanation after trimming surrounding whitespace. Do not edit the comment. The latest owner comment starting with `Intentline-Owner-` supersedes previous directives. To withdraw, post `Intentline-Owner-Revoke` and rerun Governance. Preserve the audit trail. A new head or base needs a new decision. An ordinary PR comment does not automatically refresh checks. In Actions open the latest Governance run for the current PR and choose **Re-run all jobs**. If the event is stale, refresh the PR against main and wait for a fresh run.
4. Require the latest policy-review result to record the owner, comment ID and both SHAs, or an eligible independent reviewer. Recheck live collaborator status, comment and hashes immediately before merging. Never treat a previous green check as continuous monitoring. Obtain final merge authorization. Publication remains a separate decision on the tested main SHA.

**Trade-offs.** This removes the need to grant an outsider repository write access. It loses independent scrutiny, concentrates risk in the owner account and relies on an honest bootstrap and current GitHub metadata. A compromised owner account or mutable workflow remains a risk. No team approval is implied. The checker does not prevent direct pushes without GitHub branch rules. No repository settings are changed by this policy. When a team forms, require independent reviews and the protections below. Do not set a mandatory GitHub peer-review count for a solo branch that relies on the documented owner decision.

## Review procedure

1. Generate a candidate in a private local path using `npm run --silent drift -- --snapshot > /tmp/intentline-candidate.json`. Check the command status first. Never redirect into the active baseline. Use `git diff --no-index intentline.baseline.json /tmp/intentline-candidate.json` and inspect counts including identical entries, CSS context, selectors, role, value and token. Exit 1 from diff indicates differences.
2. Keep the public branch free of sensitive evidence. For each requested allowance record owner, issue, affected count, business reason and retirement date in the review. Include before/after policy modes and explain removed coverage. Test using the last accepted config and baseline on the changed CSS before accepting the new files. Review any unused allowances. Do not waive unresolved diagnostics.
3. For the independent path, a separate human with write, maintain or admin permission must approve the exact PR head with a line such as `Intentline-Approve: Retain two legacy spacing deviations until issue 42 closes`. The rationale must contain at least ten characters. The checker verifies the marker and reviewer identity. Humans verify the substance, debt duration and independence from the change.
4. After a push, obtain a fresh review. Recheck the latest run after review edits or dismissal. Require a current decision under the applicable path even if a past job was green.

## Implemented checks

Governance / policy-review runs on PR and review events with read-only contents and pull-request permissions. It lists changed paths using a merge-base diff with rename detection off, checks GitHub reviews and queries effective collaborator permission. It covers the root baseline and policy, ownership files, .github, scripts, engine and package manifests. A config pointing at a different baseline requires extending the protected paths before adopting it. A missing permission response fails the check. The first installation uses the proposed checker, requiring manual inspection. Subsequent runs use the base checker. The workflow definition itself is still mutable.

Unit tests exercise path coverage, self and bot rejection, missing rationale, outdated and dismissed reviews, changes requested and write versus read access. Push CI exercises these tests. No live PR approval/dismissal cycle was performed. A green push does not verify required-check enforcement.

## Team administrator actions requiring approval

- Designate a second eligible maintainer. On this personal repository use explicit individual owners with write access. Add .github/CODEOWNERS to the base branch covering itself, all workflows, scripts, package and engine changes and both root intentline JSON files. CODEOWNERS routes requests. It cannot require approval alone.
- With repository administration write permission, configure branch protection or an active ruleset on main. Require PRs, code-owner review, at least one independent approval, dismissal of stale reviews and approval of the latest push by someone else. Restrict direct pushes, bypasses, deletions and force pushes including administrators. Require up-to-date branches and the drift and policy-review checks from the expected GitHub Actions source after their first verified runs.
- Test on a disposable PR before relying on enforcement. Change an allowance and a mode, verify failure without approval, approve with a rationale, push again, dismiss approval and verify each transition including merge eligibility. Test a workflow edit and a rename. Resolve discrepancies between PR and review-event check contexts before enabling a required gate.

Reinspect with `gh api repos/OWNER/REPO/branches/main`, `rules/branches/main`, `rulesets`, `collaborators` and `branches/main/protection` under the same repo endpoint. Detailed protection reads require administration read permission. See GitHub’s [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) and [branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) guidance.
