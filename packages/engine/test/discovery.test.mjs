import test from "node:test";
import assert from "node:assert/strict";
import { discover, analyzeCss, previewFix } from "@intentline/engine";

const scan = (source, fileName = "style.css") =>
  discover([{ source, fileName }]);

test("equal literals surface all candidate aliases without assigning intent", () => {
  const r = discover([
    {
      fileName: "a.css",
      source: ":root{--surface:#fff;--card:var(--surface);--gap:8px}",
    },
    {
      fileName: "b.css",
      source: ".x{color:#FFFFFFFF;padding:8px 12px;gap:var(--gap);margin:7px}",
    },
  ]);
  assert.deepEqual(r.summary, {
    declarations: 7,
    eligible: 4,
    analyzed: 4,
    unsupported: 0,
  });
  assert.deepEqual(r.observations[0].candidates, ["--card", "--surface"]);
  assert.deepEqual(r.observations[1].candidates, ["--gap"]);
  assert.equal(r.observations[2].reason, "literal-spacing");
  assert.equal(r.observations[0].location.fileName, "b.css");
  assert.equal(r.mode, "discovery");
  assert.equal(r.findings, undefined);
});

test("cycle, missing reference, competing scope and dynamic values stay unresolved", () => {
  const r = scan(
    ":root{--a:var(--b);--b:var(--a);--c:#fff}.other{--c:#000}.x{color:var(--a);fill:var(--missing);background:var(--c);padding:10%;gap:calc(var(--absent) + 2px)}",
  );
  assert.deepEqual(
    r.observations.map((o) => o.reason),
    [
      "alias-cycle",
      "unknown-reference",
      "scoped-or-conflicting",
      "unsupported-value",
      "unknown-reference",
    ],
  );
  assert.equal(r.summary.unsupported, 5);
  assert.equal(r.summary.analyzed, 0);
  assert.equal(scan(".x{").diagnostics[0].reason, "invalid-css");
});

test("TSX reads simple intrinsic style objects without executing code", () => {
  const r = scan(
    'const view=<div style={{backgroundColor:"#123",marginTop:8,color:fail()}}/>',
    "ui.tsx",
  );
  assert.equal(r.summary.analyzed, 2);
  assert.deepEqual(
    r.observations.map((o) => o.property),
    ["background-color", "margin-top", "color"],
  );
  assert.equal(r.observations[2].reason, "unsupported-value");
  for (const source of [
    '<div style={{...props,color:"#abc"}}/>',
    "<Button style={{gap:4}}/>",
    "<div style={{gap:2,gap:3}}/>",
  ]) {
    assert.equal(
      scan(source, "x.tsx").diagnostics[0].reason,
      "unsupported-style",
    );
  }
  assert.equal(
    scan("<div style={{", "x.tsx").diagnostics[0].reason,
    "invalid-tsx",
  );
});

test("single-operation calc respects units, scope and value precision", () => {
  const gap = { kind: "length", value: "4px" };
  const run = (expr) =>
    analyzeCss({
      fileName: "x.css",
      source: ".x{gap:" + expr + "}",
      tokens: { "--base": gap, target: { ...gap, value: "6px" } },
      expectations: [{ selector: ".x", property: "gap", token: "target" }],
    });
  assert.equal(run("calc(var(--base) + 2px)").matched, 1);
  assert.equal(run("calc(6.1px - 0.1px)").matched, 1);
  const [finding] = run("calc(10px - 2px)").findings;
  assert.equal(finding.observedValue, "8px");
  assert.equal(
    previewFix(finding, { Light: { target: gap } })[0].before,
    "8px",
  );
  for (const expr of [
    "calc(1rem + 2px)",
    "calc(2px * 3)",
    "calc(50% - 1px)",
    "calc(var(--missing) + 2px)",
    "calc(1px + 2px + 3px)",
    "calc(1px+2px)",
    "calc(1px - 2px)",
  ]) {
    assert.equal(run(expr).diagnostics[0].reason, "unsupported-value");
  }
});
