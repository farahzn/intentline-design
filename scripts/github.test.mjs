import test from "node:test";
import assert from "node:assert/strict";
import { repository, permalink, retrieve } from "../apps/studio/github.ts";
const url = "https://github.com/acme/demo",
  sha = "a".repeat(40);
const meta = {
  full_name: "acme/demo",
  private: false,
  default_branch: "feat/test",
};
const branch = { name: meta.default_branch, commit: { sha } };
const file = { type: "blob", mode: "100644", path: "a.css", sha, size: 3 };
const tree = { tree: [file], truncated: false };
const blob = { sha, encoding: "base64", content: btoa("a{}") };
function stub(t, ...responses) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    calls.push([path, options]);
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return typeof next === "number"
      ? new Response(null, { status: next })
      : Response.json(next);
  });
  return calls;
}
const run = (input = {}) =>
  retrieve({ url, branch: "", exclusions: "", ...input }, () => {});
test("reject links with misleading authorities or path segments", () => {
  assert.equal(repository(url + ".git/"), "acme/demo");
  for (const bad of [
    "http://github.com/x/y",
    "https://github.com@evil.org/x/y",
    url + "/tree/main",
    url + "?token=x",
    url + "/..",
    "https://github.com/x/..",
  ])
    assert.throws(() => repository(bad));
  assert.equal(
    permalink("acme/demo", sha, "a/# b.css", 4),
    url + "/blob/" + sha + "/a/%23%20b.css#L4",
  );
  for (const path of ["../evil", "x\\y", "a//b"])
    assert.throws(() => permalink("acme/demo", sha, path, 1));
});
test("anonymous pinned reads, explicit exclusion, partial oversized and unsafe files", async (t) => {
  const calls = stub(
    t,
    meta,
    branch,
    {
      ...tree,
      tree: [
        file,
        { ...file, path: "out/b.css" },
        { ...file, path: "big.css", size: 262145 },
        { ...file, path: "../x.css" },
        { ...file, path: "link.css", mode: "120000" },
      ],
    },
    blob,
  );
  const r = await run({ exclusions: "out" });
  assert.equal(r.ignored, 1);
  assert.equal(r.skipped.length, 3);
  assert.equal(r.sources[0].source, "a{}");
  assert.deepEqual(
    calls.map((c) => c[0]),
    [
      "",
      "/branches/feat%2Ftest",
      "/git/trees/" + sha + "?recursive=1",
      "/git/blobs/" + sha,
    ].map((p) => "https://api.github.com/repos/acme/demo" + p),
  );
  for (const [, o] of calls) {
    assert.equal(o.credentials, "omit");
    assert.equal(o.redirect, "error");
    assert.equal(o.referrerPolicy, "no-referrer");
  }
});
test("stop before exceeding anonymous request budget", async (t) => {
  stub(
    t,
    meta,
    branch,
    {
      ...tree,
      tree: Array.from({ length: 34 }, (_, i) => ({
        ...file,
        path: i + ".css",
      })),
    },
    ...Array(32).fill(blob),
  );
  const r = await run();
  assert.equal(r.requests, 35);
  assert.equal(r.skipped.length, 2);
});
for (const [name, responses, reason, input] of [
  ["private", [{ ...meta, private: true }], /public/],
  ["network", [new Error()], /connection/],
  ["missing", [404], /unavailable/],
  ["rate", [429], /limit/],
  ["server", [503], /503/],
  ["branch", [meta], /valid branch/, { branch: "../main" }],
  ["truncated", [meta, branch, { ...tree, truncated: true }], /truncated/],
  ["duplicate", [meta, branch, { ...tree, tree: [file, file] }], /duplicate/],
  [
    "identity",
    [meta, branch, tree, { ...blob, sha: "b".repeat(40) }],
    /identity/,
  ],
  ["response cap", ["x".repeat(262145)], /limit/],
])
  test("reject " + name, async (t) => {
    stub(t, ...responses);
    await assert.rejects(run(input), reason);
  });

test("accept copied branch links and normalize only supported public URLs", async (t) => {
  const { target } = await import("../apps/studio/github.ts");
  assert.deepEqual(target("www.github.com/acme/demo.git#readme"), {
    repo: "acme/demo",
    branch: "",
  });
  assert.equal(
    target("github.com/tree/project?tab=readme-ov-file").repo,
    "tree/project",
  );
  for (const bad of [
    url + "/tree/../secret",
    url + "/tree/%2E%2E",
    url + "/tree/feature?token=x",
    url + "/blob/file.css",
  ])
    assert.throws(() => target(bad));
  const calls = stub(t, meta, branch, tree, blob);
  await assert.rejects(
    run({ url: url + "/tree/main", branch: "another" }),
    /disagree/,
  );
  await run({ url: url + "/tree/feat/test" });
  assert.ok(calls[1][0].endsWith("/branches/feat%2Ftest"));
});
