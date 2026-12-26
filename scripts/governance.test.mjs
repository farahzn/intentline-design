import { test } from "node:test";
import assert from "node:assert/strict";
import {
  approved,
  protectedPath,
  reviewers,
  soloEligible,
  ownerApproval,
} from "./governance.mjs";

test("policy, debt, enforcement and ownership files require review", () => {
  for (const path of [
    "intentline.json",
    "intentline.baseline.json",
    "scripts/drift.mjs",
    ".github/CODEOWNERS",
    ".github/workflows/intentline.yml",
    "packages/engine/src/analysis.ts",
    "package.json",
    "package-lock.json",
  ])
    assert.ok(protectedPath(path));
  assert.equal(protectedPath("apps/studio/style.css"), false);
});

test("accept only explicit, independent, current approvals", () => {
  const approval = {
    state: "APPROVED",
    commit_id: "head",
    user: { login: "reviewer", type: "User" },
    body: "Intentline-Approve: audited spacing debt",
  };
  const pr = { user: { login: "owner" }, head: { sha: "head" } };
  assert.equal(
    approved([approval], pr, () => "read"),
    undefined,
  );
  assert.equal(
    approved([approval], pr, () => "write"),
    "reviewer",
  );
  const eligible = (...reviews) => reviewers(reviews, "owner", "head");
  assert.deepEqual(eligible(approval), ["reviewer"]);
  for (const patch of [
    { state: "DISMISSED" },
    { state: "CHANGES_REQUESTED" },
    { commit_id: "old" },
    { body: "LGTM" },
  ])
    assert.deepEqual(eligible(approval, { ...approval, ...patch }), []);
  for (const user of [
    { type: "User", login: "owner" },
    { type: "Bot", login: "bot" },
  ])
    assert.deepEqual(eligible({ ...approval, user }), []);
});

const maintainer = {
  type: "User",
  id: 244390844,
  permissions: { admin: true },
};
const repository = { id: 1511412013, owner: maintainer };
const head = "a".repeat(40);
const base = "b".repeat(40);
const release = {
  user: maintainer,
  state: "open",
  commits: 1,
  head: { repo: repository, sha: head },
  base: { repo: repository, sha: base, ref: "main" },
};
const commits = [{ author: maintainer, sha: head }];

test("solo eligibility requires the one named personal repository and complete owner-only history", () => {
  const eligible = (pr) => soloEligible(pr, [maintainer], commits, []);
  assert.equal(eligible(release), true);
  for (const change of [
    { state: "closed" },
    { user: { ...maintainer, type: "Bot" } },
    { user: { ...maintainer, id: 42 } },
    { head: { ...release.head, repo: null } },
    { head: { ...release.head, repo: { id: 42 } } },
    { base: { ...release.base, ref: "other" } },
    { base: { ...release.base, repo: { ...repository, id: 42 } } },
    {
      base: {
        ...release.base,
        repo: { ...repository, owner: { type: "Organization" } },
      },
    },
    { commits: 2 },
  ])
    assert.equal(eligible({ ...release, ...change }), false);
  for (const team of [
    [],
    [maintainer, { id: 42 }],
    [{ ...maintainer, permissions: {} }],
  ])
    assert.equal(soloEligible(release, team, commits, []), false);
  for (const history of [
    [],
    [{ sha: head, author: null }],
    [{ sha: head, author: { id: 42, type: "User" } }],
    [{ sha: base, author: maintainer }],
  ])
    assert.equal(soloEligible(release, [maintainer], history, []), false);
  assert.equal(
    soloEligible(release, [maintainer], commits, [
      { state: "CHANGES_REQUESTED" },
    ]),
    false,
  );
});

test("solo decision is an original owner comment bound to head and base, with rationale and withdrawal", () => {
  const marker = `Intentline-Owner-Approve: ${head} ${base}`;
  const comment = {
    user: maintainer,
    id: 12,
    created_at: "t",
    updated_at: "t",
    body: marker + "\r\nFixture rationale for policy test",
  };
  assert.equal(ownerApproval(release, [comment]), 12);
  assert.equal(ownerApproval(release, []), undefined);
  for (const patch of [
    { user: { ...maintainer, id: 42 } },
    { user: { ...maintainer, type: "Bot" } },
    { updated_at: "later" },
    { body: marker },
    { body: marker + "\n  short      " },
    { body: "Quoted " + comment.body },
    { body: comment.body.replace(head, base) },
    { body: comment.body.replace(base, head) },
  ])
    assert.equal(ownerApproval(release, [{ ...comment, ...patch }]), undefined);
  assert.equal(
    ownerApproval(release, [
      comment,
      { ...comment, body: "Intentline-Owner-Revoke" },
    ]),
    undefined,
  );
});
