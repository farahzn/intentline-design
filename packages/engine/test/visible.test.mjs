import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCss } from "@intentline/engine";

const color = { selector: ".button", property: "color", token: "ink" };
const gap = { ...color, property: "gap", token: "space" };
const tokens = {
  ink: { kind: "color", value: "#ABC" },
  space: { kind: "length", value: "8px" },
};
function scan(source, expectations = [color]) {
  return analyzeCss({ fileName: "ui.css", source, tokens, expectations });
}

test("reports the mismatched declaration and accepts its matching control", () => {
  const report = scan(".button {\n  color: #123; gap: 8.0px; }", [color, gap]);
  assert.deepEqual(report, {
    findings: [{
      ruleId: "visible-drift", ...color, observed: "#123", expected: "#ABC",
      location: { fileName: "ui.css", line: 2, column: 3 },
    }],
    diagnostics: [], matched: 1,
  });
  assert.deepEqual(JSON.parse(JSON.stringify(report)), report);
});

test("normalizes opaque alpha and detects changed alpha", () => {
  const result = scan(".button{color:#aabbccff} .button{color:#abc8}");
  assert.equal(result.matched, 1);
  assert.equal(result.findings[0].observed, "#abc8");
});

test("distinguishes zero from nonzero and leaves mixed units unresolved", () => {
  const result = scan(".button{gap:0;gap:.5rem;gap:12px}", [gap]);
  assert.deepEqual(result.findings.map(f => f.observed), ["0", "12px"]);
  assert.equal(result.diagnostics[0].reason, "incomparable-units");
});

test("does not guess dynamic values or match unrelated selectors", () => {
  const result = scan(".button:hover{color:#000} .button{color:var(--ink, #fff)}", [color, gap]);
  assert.deepEqual(result.diagnostics.map(d => d.reason), ["unsupported-value", "no-declaration"]);
  assert.equal(result.findings.length, 0);
  assert.equal(result.matched, 0);
});

test("rejects inherited token names and conflicting targets", () => {
  const missing = { ...color, token: "constructor" };
  assert.equal(scan("", [missing]).diagnostics[0].reason, "missing-token");
  const conflict = scan(".button{color:#000}", [color, missing]);
  assert.equal(conflict.diagnostics[0].reason, "conflicting-expectations");
  assert.equal(conflict.findings.length, 0);
});

test("duplicate expectations do not duplicate findings", () => {
  assert.equal(scan(".button{color:#000}", [color, color]).findings.length, 1);
});

test("malformed CSS produces a located diagnostic", () => {
  const result = scan("\n.button {");
  assert.equal(result.diagnostics[0].reason, "invalid-css");
  assert.equal(result.diagnostics[0].location.line, 2);
  assert.equal(result.findings.length, 0);
});
