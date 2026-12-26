import { test } from "node:test";
import assert from "node:assert/strict";
import { approved, protectedPath, reviewers } from "./governance.mjs";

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
