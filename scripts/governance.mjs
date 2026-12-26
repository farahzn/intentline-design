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

// Explicit opt-in for this personal repository. Never inherit this exception on a fork.
const repositoryId = 1511412013;
const ownerId = 244390844;
const owner = (user) => user?.type === "User" && user.id === ownerId;

export function soloEligible(pr, collaborators, commits, reviews) {
  return (
    pr.state === "open" &&
    pr.base.ref === "main" &&
    pr.base.repo.id === repositoryId &&
    pr.head.repo?.id === repositoryId &&
    owner(pr.base.repo.owner) &&
    owner(pr.user) &&
    collaborators.length === 1 &&
    owner(collaborators[0]) &&
    collaborators[0].permissions?.admin === true &&
    commits.length > 0 &&
    commits.length === pr.commits &&
    commits.at(-1).sha === pr.head.sha &&
    commits.every((commit) => owner(commit.author)) &&
    !reviews.some((review) => review.state === "CHANGES_REQUESTED")
  );
}

export function ownerApproval(pr, comments) {
  // GitHub returns issue comments in ascending ID order. A later owner
  // directive supersedes an earlier decision, including explicit withdrawals.
  const decision = comments
    .filter(
      (comment) =>
        owner(comment.user) && /^Intentline-Owner-/.test(comment.body),
    )
    .at(-1);
  const marker = `Intentline-Owner-Approve: ${pr.head.sha} ${pr.base.sha}\n`;
  const body = decision?.body?.replaceAll("\r\n", "\n");
  if (
    decision?.created_at &&
    decision.created_at === decision.updated_at &&
    body?.startsWith(marker) &&
    body.slice(marker.length).trim().length >= 10
  ) {
    return decision.id;
  }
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
  // Explicit pagination also works on gh versions without --slurp.
  function list(path) {
    const rows = [];
    for (let page = 1; page <= 100; page++) {
      const batch = api(path + "?per_page=100&page=" + page);
      if (!Array.isArray(batch)) throw Error("Unexpected GitHub response");
      rows.push(...batch);
      if (batch.length < 100) return rows;
    }
    throw Error("GitHub review data exceeds the verification limit");
  }
  const pull = "/pulls/" + pr.number;
  const current = api(pull);
  if (current.head.sha !== pr.head.sha || current.base.sha !== pr.base.sha)
    throw Error(
      "Stale PR event. Refresh the review against the current head and base.",
    );
  const reviews = list(pull + "/reviews");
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
  if (
    current.base.repo.id === repositoryId &&
    owner(current.user) &&
    soloEligible(
      current,
      list("/collaborators"),
      list(pull + "/commits"),
      reviews,
    )
  ) {
    const id = ownerApproval(
      current,
      list("/issues/" + pr.number + "/comments"),
    );
    if (!id)
      throw Error(
        "Solo release eligible. Awaiting a separate owner decision on this PR. " +
          "Use the following first line and a rationale on the next line, then rerun Governance:\n" +
          "Intentline-Owner-Approve: " +
          current.head.sha +
          " " +
          current.base.sha,
      );
    console.log(
      "Solo owner approval (no independent review)",
      current.user.login,
      "comment",
      id,
      "head",
      current.head.sha,
      "base",
      current.base.sha,
    );
    return;
  }
  throw Error(
    "Independent approval with an Intentline-Approve rationale required on the current head. See docs/BASELINE_GOVERNANCE.md.",
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  check();
