// Regenerate from a local Simple.css clone with the historical Git objects.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { rolldown } from "rolldown";
import assert from "node:assert/strict";
const git = (...args) =>
  execFileSync("git", ["-C", process.argv[2], ...args], { encoding: "utf8" });
const commit = "ba4af949057d489331759e0118de596222e0f5b7";
const fix = "77d442224efc15854472cabf826b02980be7c875";
assert.equal(git("rev-parse", fix + "^").trim(), commit);
const source = git("show", commit + ":simple.css");
const lines = source.split("\n");
assert.equal(lines[16].trim(), "--accent: #0d47a1;");
assert.equal(lines[33].trim(), "--accent: #ffb300;");
assert.equal(lines[559], "mark a {");
assert.equal(lines[560].trim(), "color: #0d47a1;");
assert.equal(
  git("show", fix + ":simple.css")
    .split("\n")[560]
    .trim(),
  "color: var(--accent);",
);
const build = await rolldown({
  input: "apps/studio/analysis.worker.ts",
  platform: "node",
  external: ["typescript", "postcss", "jsonc-parser", "zod"],
});
const { output } = await build.generate({ format: "esm" });
import { mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
const folder = mkdtempSync(process.cwd() + "/node_modules/intentline-");
const file = folder + "/worker.mjs";
writeFileSync(file, output[0].code);
const { analyze } = await import(file);
unlinkSync(file);
rmdirSync(folder);
const theme = (value) => ({
  "--accent": { kind: "color", value, role: "link" },
});
const dark = theme("#ffb300");
const config = JSON.stringify({
  tokens: dark,
  themes: { Light: theme("#0d47a1"), Dark: dark },
  files: {
    "simple.css": [
      { selector: "mark a", property: "color", token: "--accent" },
    ],
  },
});
const result = analyze(
  {
    repo: "kevquirk/simple.css",
    commit,
    branch: "Historical snapshot · dark mode",
    requests: 0,
    sources: [{ fileName: "simple.css", source }],
    config,
    discovered: 1,
    ignored: 0,
    skipped: [],
    entries: 1,
    unsupported: 0,
    scope: "simple.css",
    imports: [],
  },
  {},
  performance.now(),
  0,
);
assert.equal(result.enforcement.findings.length, 1);
const [item] = result.enforcement.findings;
assert.equal(item.location.line, 561);
assert.equal(item.expected, "#ffb300");
assert.equal(item.observed, "#0d47a1");
// Conditional token definitions require independent verification (above).
result.fixes.set(JSON.stringify([item.location, item.token]), {
  before: lines[560].trim(),
  after: "color: var(--accent);",
});
result.saved = new Date().toISOString().slice(0, 10);
console.log(result.saved, result.leads.length, item.location);
writeFileSync(
  "apps/studio/showcase.json",
  JSON.stringify(result, (_, v) => (v instanceof Map ? [...v] : v)),
);
