import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function protectedPath(path) {
  return (
    /^(intentline(?:\.baseline)?\.json|package(?:-lock)?\.json|CODEOWNERS|docs\/CODEOWNERS)$/.test(
      path,
    ) ||
    [".github/", "scripts/", "packages/engine/"].some((prefix) =>
      path.startsWith(prefix),
    )
  );
}

export function reviewers(reviews, author, sha) {
  const decisions = new Map();
  for (const review of reviews) {
    const login = review.user?.login;
    if (
      !login ||
      login === author ||
      review.user.type !== "User" ||
      review.state === "COMMENTED"
    )
      continue;
    decisions.set(login, review);
  }
  return [...decisions]
    .filter(
      ([, r]) =>
        r.state === "APPROVED" &&
        r.commit_id === sha &&
        /^Intentline-Approve: [^\s].{9,}$/m.test(r.body ?? ""),
    )
    .map(([name]) => name);
}

export function approved(reviews, pr, permissionFor) {
  return reviewers(reviews, pr.user.login, pr.head.sha).find((login) =>
    ["write", "maintain", "admin"].includes(permissionFor(login)),
  );
}

function check() {
  const { pull_request: pr } = JSON.parse(
    readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
  );
  const changed = execFileSync(
    "git",
    [
      "diff",
      "--name-only",
      "--no-renames",
      "-z",
      pr.base.sha + "..." + pr.head.sha,
    ],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(protectedPath);
  if (!changed.length) return;
  console.log("Governance review required for", JSON.stringify(changed));
  const repo = "repos/" + process.env.GITHUB_REPOSITORY;
  const api = (endpoint, ...args) =>
    JSON.parse(
      execFileSync("gh", ["api", repo + endpoint, ...args], {
        encoding: "utf8",
      }),
    );
  const reviews = api(
    "/pulls/" + pr.number + "/reviews?per_page=100",
    "--paginate",
    "--slurp",
  ).flat();
  const reviewer = approved(
    reviews,
    pr,
    (login) =>
      api("/collaborators/" + encodeURIComponent(login) + "/permission")
        .permission,
  );
  if (reviewer) {
    console.log("Approved by", reviewer, "for", pr.head.sha);
    return;
  }
  throw Error(
    "Independent approval with an Intentline-Approve rationale required on the current head. See docs/BASELINE_GOVERNANCE.md.",
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  check();
