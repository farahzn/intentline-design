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
import { createHash } from "node:crypto";
function id(text) {
  return createHash("sha1")
    .update("blob " + Buffer.byteLength(text) + "\0" + text)
    .digest("hex");
}
const file = {
  type: "blob",
  mode: "100644",
  path: "a.css",
  sha: id("a{}"),
  size: 3,
};
const tree = { tree: [file], truncated: false };
const blob = "a{}";
function stub(t, ...responses) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    calls.push([path, options]);
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return typeof next === "number"
      ? new Response(null, { status: next })
      : next instanceof Response
        ? next
        : path.startsWith("https://raw.")
          ? new Response(next)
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
    ["", "/branches/feat%2Ftest", "/git/trees/" + sha + "?recursive=1"]
      .map((p) => "https://api.github.com/repos/acme/demo" + p)
      .concat("https://raw.githubusercontent.com/acme/demo/" + sha + "/a.css"),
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
  assert.equal(r.requests, 3);
  assert.equal(r.transfer.rawRequests, 1);
  assert.equal(r.sources.length, 32);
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
  ["identity", [meta, branch, tree, "b{}"], /identity/],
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

test("scope and transitive local imports stay in the pinned tree", async (t) => {
  const { relativeStyle } = await import("../apps/studio/github.ts");
  assert.equal(
    relativeStyle("src/pages/card.css", "../tokens.css"),
    "src/tokens.css",
  );
  for (const p of [
    "../../outside.css",
    "https://example.net/style.css",
    "/private.css",
    "evil.css?query",
  ])
    assert.equal(relativeStyle("src/a.css", p), undefined);
  const css =
    '@import "tailwindcss";@import "./z.css";@import "./y.css" print;';
  const files = [
    "src/index.css",
    "src/b.css",
    "src/c.css",
    "src/d.css",
    "src/y.css",
    "src/z.css",
    "other/a.css",
  ];
  const calls = stub(
    t,
    meta,
    branch,
    {
      ...tree,
      tree: files.map((path, i) => ({
        ...file,
        path,
        sha: id(i ? blob : css),
        size: i ? 3 : css.length,
      })),
    },
    css,
    blob,
  );
  const r = await run({ scope: "src" });
  assert.equal(calls.length, 5);
  assert.equal(r.ignored, 1);
  assert.deepEqual(
    r.imports.map((e) => [e.to, e.conditional]),
    [
      ["src/z.css", false],
      ["src/y.css", true],
    ],
  );
  assert.equal(r.sources[3].fileName, "src/z.css");
  assert.match(r.skipped[0], /unsupported import/);
});

test("recognize supported JSON leaves and aliases without fabricating CSS names", async () => {
  const { recognize, compatible, patch } =
    await import("../apps/studio/evidence.ts");
  const e = recognize([
    {
      fileName: "tokens.json",
      source: JSON.stringify({
        color: { ink: { $value: "#123456" }, muted: { value: "{color.ink}" } },
      }),
    },
    {
      fileName: "a.css",
      source:
        "html{--base:#123456;--ink:var(--base)}.a{color:var(--ink)!important}",
    },
  ]);
  assert.deepEqual(
    e.json.map((t) => t.name),
    ["color.ink", "color.muted"],
  );
  assert.equal(e.references.get("--ink"), "--base");
  assert.equal(e.declarations.size, 2);
  assert.equal(compatible("gap", "#123456"), false);
  assert.equal(compatible("color", "10px"), false);
  assert.equal(compatible("padding", "8px"), true);
  for (const path of ["../evil.css", "a b.css", "x.tsx"])
    assert.equal(
      patch(sha, path, "color:red;\n", 1, "color:red;", "color: var(--ink);"),
      undefined,
    );
  assert.equal(
    patch(
      sha,
      "a.css",
      "color:red;\ncolor:red;\n",
      1,
      "color:red;",
      "color: var(--ink);",
    ),
    undefined,
  );
});
test("stop when GitHub reports zero remaining", async (t) => {
  const calls = stub(
    t,
    Response.json(meta, {
      headers: {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 60),
      },
    }),
  );
  await assert.rejects(run(), /Retry after/);
  assert.equal(calls.length, 1);
});
test("preserve successful files when a sibling times out", async (t) => {
  stub(
    t,
    meta,
    branch,
    { ...tree, tree: [file, { ...file, path: "b.css", sha: id("b{}") }] },
    blob,
    new DOMException("timeout", "TimeoutError"),
  );
  const r = await run();
  assert.equal(r.sources.length, 1);
  assert.match(r.transfer.retry, /connection|timed out/);
});

const remaining = (payload, n = 30) =>
  Response.json(payload, { headers: { "x-ratelimit-remaining": String(n) } });
const gitBlob = (text) => ({
  encoding: "base64",
  sha: id(text),
  content: btoa(text),
});
const unavailable = () => new DOMException("timeout", "TimeoutError");
test("recover a stalled single file from its tree blob and verify bytes", async (t) => {
  const calls = stub(
    t,
    meta,
    branch,
    remaining(tree),
    unavailable(),
    gitBlob(blob),
  );
  const report = await run();
  assert.equal(report.sources[0].source, blob);
  assert.equal(report.requests, 4);
  assert.equal(report.transfer.blobReads, 1);
  assert.equal(report.transfer.retry, "");
  assert.equal(
    calls[4][0],
    "https://api.github.com/repos/acme/demo/git/blobs/" + file.sha,
  );
  assert.equal(calls[4][1].credentials, "omit");
  assert.equal(calls[3][1].cache, "force-cache");
});
test("reject blob recovery whose bytes disagree with the claimed identity", async (t) => {
  stub(t, meta, branch, remaining(tree), unavailable(), {
    ...gitBlob(blob),
    content: btoa("b{}"),
  });
  await assert.rejects(run(), /identity/);
});
test("never spend reserved REST quota or retry a denial", async (t) => {
  for (const [n, error] of [
    [3, unavailable()],
    [30, 403],
    [30, 429],
    [30, 404],
  ]) {
    const calls = stub(t, meta, branch, remaining(tree, n), error);
    await assert.rejects(run());
    assert.equal(calls.length, 4);
    t.mock.restoreAll();
  }
});
test("keep siblings and stop retries on a rate-limited batch", async (t) => {
  const files = ["a", "b", "c"].map((c) => ({
    ...file,
    path: c + ".css",
    sha: id(c + "{}"),
  }));
  const calls = stub(
    t,
    meta,
    branch,
    remaining({ ...tree, tree: files }),
    blob,
    unavailable(),
    429,
  );
  const report = await run();
  assert.equal(report.sources.length, 1);
  assert.equal(calls.length, 6);
  assert.match(report.transfer.retry, /limit/);
});
test("after a host stall recover beyond six files when quota remains", async (t) => {
  const values = [..."abcdefgh"].map((c) => c + "{}");
  const files = values.map((s, i) => ({
    ...file,
    path: i + ".css",
    sha: id(s),
  }));
  const calls = stub(
    t,
    meta,
    branch,
    remaining({ ...tree, tree: files }),
    unavailable(),
    unavailable(),
    unavailable(),
    ...values.map((s) => remaining(gitBlob(s))),
  );
  const report = await run();
  assert.equal(report.sources.length, 8);
  assert.equal(report.requests, 11);
  assert.equal(report.transfer.rawRequests, 3);
  assert.equal(calls.length, 14);
  assert.equal(report.transfer.retry, "");
  assert.equal(
    report.skipped.filter((s) => s.includes("unfinished")).length,
    0,
  );
});

const smallTree = () =>
  Response.json(tree, {
    headers: {
      "x-ratelimit-limit": "60",
      "x-ratelimit-remaining": "57",
    },
  });
test("small public scan stays on verified API host with ordinary quota", async (t) => {
  const calls = stub(t, meta, branch, smallTree(), remaining(gitBlob(blob)));
  const r = await run();
  assert.equal(r.sources[0].source, blob);
  assert.equal(r.transfer.rawRequests, 0);
  assert.ok(calls.every(([url]) => new URL(url).hostname === "api.github.com"));
});
test("interrupted blob body falls back to pinned raw and reports phase", async (t) => {
  const bad = new Response(
    new ReadableStream({
      start(c) {
        c.error(new Error("interrupted"));
      },
    }),
  );
  const calls = stub(t, meta, branch, smallTree(), bad, blob);
  const r = await run();
  assert.equal(r.sources[0].source, blob);
  assert.match(r.transfer.events[0], /blob body/);
  assert.equal(
    calls[4][0],
    "https://raw.githubusercontent.com/acme/demo/" + sha + "/a.css",
  );
});
test("two failed transports identify both stages without a retry loop", async (t) => {
  const calls = stub(
    t,
    meta,
    branch,
    smallTree(),
    unavailable(),
    unavailable(),
  );
  await assert.rejects(run(), /raw headers.*blob headers.*blob reads 1/);
  assert.equal(calls.length, 5);
});
test("rate denial on primary blob stops the scan, next fresh scan can recover", async (t) => {
  const calls = stub(
    t,
    meta,
    branch,
    smallTree(),
    429,
    meta,
    branch,
    smallTree(),
    gitBlob(blob),
  );
  await assert.rejects(run(), /anonymous request limit/);
  assert.equal(calls.length, 4);
  assert.equal((await run()).sources[0].source, blob);
});

test("pin reference links to the scanned repository and revision", async () => {
  const { referencePath } = await import("../apps/studio/github.ts");
  const ref = (s) => referencePath(s, "acme/demo", "feat/test", sha);
  for (const s of [
    "src/theme.css",
    url + "/blob/feat/test/src/theme.css#L3",
    "https://raw.githubusercontent.com/acme/demo/" + sha + "/src/theme.css",
  ])
    assert.equal(ref(s), "src/theme.css");
  for (const bad of [
    "../theme.css",
    "https://evil.example/x.css",
    url + "/blob/main/theme.css",
    url + "/blob/feat/test/%2e%2e/theme.css",
    "intentline.json",
    "src/a.js",
    "https://github.com/acme/other/blob/feat/test/a.css",
  ])
    assert.throws(() => ref(bad));
});
test("reference wins over scope and missing references fail closed", async (t) => {
  const files = [
    file,
    { ...file, path: "theme/color.json", sha: id("{}"), size: 2 },
  ];
  const calls = stub(
    t,
    meta,
    branch,
    { ...tree, tree: files },
    "{}",
    meta,
    branch,
    tree,
  );
  const report = await run({ reference: "theme/color.json", scope: "src" });
  assert.ok(calls[3][0].endsWith("/theme/color.json"));
  assert.equal(report.reference, "theme/color.json");
  await assert.rejects(
    run({ reference: "missing.css" }),
    /Reference unavailable/,
  );
});
test("after raw host failure recovery respects the shared quota reserve", async (t) => {
  const texts = [..."abcdefgh"].map((c) => c + "{}");
  const files = texts.map((text, i) => ({
    ...file,
    path: String(i).padStart(2, "0") + ".css",
    sha: id(text),
  }));
  const calls = stub(
    t,
    meta,
    branch,
    remaining({ ...tree, tree: files }, 7),
    unavailable(),
    unavailable(),
    unavailable(),
    ...texts.map((text, i) => remaining(gitBlob(text), 6 - i)),
  );
  const r = await run();
  assert.equal(r.transfer.retrieved, 4);
  assert.equal(r.transfer.selected, 8);
  assert.equal(calls.length, 10);
  assert.match(r.transfer.retry, /quota low/);
  assert.equal(r.skipped.filter((p) => p.includes("unfinished")).length, 4);
});
test("recover all selected Chota-sized files on a declining anonymous budget", async (t) => {
  const texts = [..."abcdefghijk"].map((c) => c + "{}");
  const files = texts.map((text, i) => ({
    ...file,
    path: String(i).padStart(2, "0") + ".css",
    sha: id(text),
  }));
  const response = (body, n) =>
    Response.json(body, {
      headers: {
        "x-ratelimit-limit": "60",
        "x-ratelimit-remaining": String(n),
      },
    });
  stub(
    t,
    meta,
    branch,
    response({ ...tree, tree: files }, 39),
    unavailable(),
    unavailable(),
    unavailable(),
    ...texts.map((text, i) => response(gitBlob(text), 38 - i)),
  );
  const r = await run();
  assert.equal(r.transfer.budget.remaining, 28);
  assert.equal(r.transfer.blobReads, 11);
  assert.equal(r.transfer.retrieved, r.transfer.selected);
  assert.deepEqual(r.skipped, []);
});
