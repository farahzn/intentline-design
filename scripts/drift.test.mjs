import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "intentline-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, data) => writeFileSync(join(cwd, file), data);
  const css = (source) => write("ui.css", source);
  const config = {
    tokens: {
      "--text": { kind: "color", value: "#abc", role: "text" },
      "--edge": { kind: "color", value: "#abc", role: "border" },
    },
    files: {
      "ui.css": [{ selector: ".title", property: "color", token: "--text" }],
    },
    baseline: "base.json",
  };
  function run(status, flag = "--json") {
    write("intentline.json", JSON.stringify(config));
    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("drift.mjs", import.meta.url)), flag],
      { cwd, encoding: "utf8" },
    );
    assert.equal(result.status, status, result.stderr + result.stdout);
    return result.stdout && JSON.parse(result.stdout);
  }
  css(".title{color:#000}");
  write("base.json", JSON.stringify(run(0, "--snapshot")));
  return { run, css, config, write };
}

test("line moves retain debt but duplicates and changed values fail", (t) => {
  const { run, css } = fixture(t);
  css("\n.title{color:#000}");
  assert.equal(run(0).findings[0].status, "existing");
  css(".title{color:#000;color:#000}");
  assert.deepEqual(
    run(1).findings.map((f) => f.blocking),
    [false, true],
  );
  css(".title{color:#123}");
  assert.equal(run(1).summary.unused, 1);
  css(".title{color:#abc}");
  assert.equal(run(0).matched, 1);
});
test("rule-specific policies include all and report-only", (t) => {
  const { run, css, config } = fixture(t);
  config.policy = { "visible-drift": "all", "invisible-drift": "report" };
  assert.equal(run(1).summary.existing, 1);
  css(".title{color:var(--edge)}");
  assert.equal(run(0).findings[0].ruleId, "invisible-drift");
  delete config.policy;
  assert.equal(run(1).summary.added, 1);
});
test("incomplete scans fail and cannot become baselines", (t) => {
  const { run, css } = fixture(t);
  css(".title{");
  assert.equal(run(2).diagnostics[0].reason, "invalid-css");
  run(2, "--snapshot");
  css(".title{color:var(--missing)}");
  assert.equal(run(2).diagnostics[0].reason, "unknown-reference");
});
test("reject missing files, bad policies and invalid baselines", (t) => {
  const { run, write, config } = fixture(t);
  write("base.json", "{}");
  run(2);
  delete config.baseline;
  config.policy = { "visible-drift": "ignore" };
  run(2);
  delete config.policy;
  config.files = { "missing.css": config.files["ui.css"] };
  run(2);
});

test("reject file keys that would overwrite expectations after trimming", (t) => {
  const { config, run } = fixture(t);
  config.files[" ui.css"] = config.files["ui.css"];
  run(2);
});

test("conflicts and unsupported CSS take priority over enforcement", (t) => {
  const { config, run, css } = fixture(t);
  css(".title{color:rgb(0 0 0)}");
  assert.equal(run(2).diagnostics[0].reason, "unsupported-value");
  config.files["ui.css"].push({
    selector: ".title",
    property: "color",
    token: "--edge",
  });
  assert.equal(run(2).diagnostics[0].reason, "conflicting-expectations");
});

test("a modified baseline cannot match a different value and rejects extra fields", (t) => {
  const { run, write } = fixture(t);
  const snapshot = run(0, "--snapshot");
  snapshot.entries[0].observed = "#333";
  write("base.json", JSON.stringify(snapshot));
  assert.equal(run(1).summary.unused, 1);
  snapshot.entries[0].blocking = false;
  write("base.json", JSON.stringify(snapshot));
  run(2);
});

test("moving an accepted declaration between media contexts is new drift", (t) => {
  const { css, run, write } = fixture(t);
  css("@media print{.title{color:#000}}");
  write("base.json", JSON.stringify(run(0, "--snapshot")));
  assert.equal(run(0).summary.existing, 1);
  css("@media screen{.title{color:#000}}");
  assert.deepEqual(run(1).findings[0].context, ["@media screen"]);
});

test("conflicting duplicate JSON keys fail closed before validation", (t) => {
  const { write, run } = fixture(t);
  write(
    "base.json",
    String.raw`{"version":1,"entries":[{}],"entr\u0069es":[]}`,
  );
  run(2);
});

test("conflicting definitions for one token reject the configuration", (t) => {
  const path = join(
    mkdtempSync(join(tmpdir(), "intentline-config-")),
    "duplicate.json",
  );
  t.after(() => rmSync(join(path, ".."), { recursive: true, force: true }));
  writeFileSync(
    path,
    '{"tokens":{"ink":{"kind":"color","value":"#fff"},"ink":{"kind":"color","value":"#000"}}}',
  );
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("drift.mjs", import.meta.url)), "--config", path],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Duplicate JSON key/);
});

test("settings expose frozen literals with independent baseline allowances", (t) => {
  const { config, css, run, write } = fixture(t);
  config.tokens["--text"] = { kind: "length", value: "4px", role: "spacing" };
  config.files["ui.css"][0].property = "gap";
  config.settings = {
    wide: { "--text": { kind: "length", value: "24px", role: "spacing" } },
  };
  css(".title{gap:4px}");
  const result = run(1);
  assert.equal(result.mode, "enforcement");
  assert.equal(result.matched, 1);
  assert.equal(result.findings[0].setting, "wide");
  write("base.json", JSON.stringify(run(0, "--snapshot")));
  assert.equal(run(0).summary.existing, 1);
  config.settings.large = config.settings.wide;
  assert.equal(run(1).summary.added, 1);
  css(".title{gap:var(--text)}");
  assert.equal(run(0).matched, 3);
});

test("discovery is independent of policies, accepts glob filters and skips generated files", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "discover-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = "a.css";
  writeFileSync(join(dir, file), ".x{color:#abc}");
  writeFileSync(join(dir, "b.css"), ".x{color:#fff}");
  writeFileSync(join(dir, ".hidden.css"), "broken{");
  writeFileSync(join(dir, "ui.tsx"), "<div style={{gap:4}}/>");
  const run = (...args) =>
    spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL("discover.mjs", import.meta.url)),
        "--root",
        dir,
        "--json",
        ...args,
      ],
      { encoding: "utf8" },
    );
  const result = run("--exclude", "b.css");
  assert.equal(result.status, 0);
  assert.deepEqual(
    JSON.parse(result.stdout).files.map((f) => f.fileName),
    [file],
  );
  assert.equal(
    JSON.parse(run("--include", "**/*.tsx").stdout).summary.analyzed,
    1,
  );
  assert.equal(run("--include", "**/*.scss").status, 2);
});

test("discovery binds evidence only to one exact occurrence", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "evidence-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, "a.css"), ".a{gap:6px;gap:6px}");
  const entry = {
    fileName: "a.css",
    selector: ".a",
    property: "gap",
    line: 1,
    column: 4,
    value: "6px",
    source: "Test spec",
    expression: "calc(var(--base) + 2px)",
    settings: { large: "24px" },
  };
  function scan(entries, code) {
    writeFileSync(join(cwd, "notes.json"), JSON.stringify(entries));
    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL("./discover.mjs", import.meta.url)),
        "--json",
        "--evidence",
        "notes.json",
      ],
      { cwd, encoding: "utf8" },
    );
    assert.equal(result.status, code, result.stderr);
    return result.stdout;
  }
  const { observations } = JSON.parse(scan([entry], 0));
  assert.equal(observations[0].dependency.source, entry.source);
  assert.equal(observations[1].dependency, undefined);
  for (const entries of [
    [entry, entry],
    [{ ...entry, column: 1 }],
    [{ ...entry, value: "7px" }],
    [{ ...entry, context: ["@media print"] }],
    [{ ...entry, settings: { large: 24 } }],
  ]) {
    assert.equal(scan(entries, 2), "");
  }
});
