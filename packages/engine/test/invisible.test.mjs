import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCss } from "@intentline/engine";

const tokens = {
  "--ink": { kind: "color", role: "text", value: "#abc" },
  "--edge": { kind: "color", role: "border", value: "#AABBCCFF" },
  "--label": { kind: "color", role: "text", value: "#abc" },
  "--dark": { kind: "color", role: "border", value: "#123" },
  "--gap": { kind: "length", role: "spacing", value: "8px" },
  "--raw": { kind: "color", value: "#abc" },
};
const ink = { selector: ".title", property: "color", token: "--ink" };
function scan(source, expectations = [ink]) {
  return analyzeCss({ fileName: "header.css", source, tokens, expectations });
}

test("equal normalized values expose the wrong contextual role with portable evidence", () => {
  const report = scan(".title {\n  color: var(--edge); border-color: var(--edge) }", [
    ink, { ...ink, property: "border-color", token: "--edge" },
  ]);
  assert.deepEqual(report, {
    matched: 1, diagnostics: [],
    findings: [{
      ...ink, ruleId: "invisible-drift", equalValues: true,
      observed: "var(--edge)", observedToken: "--edge", observedValue: "#AABBCCFF",
      expected: "#abc", observedRole: "border", expectedRole: "text",
      location: { fileName: "header.css", line: 2, column: 3 },
    }],
  });
  assert.deepEqual(JSON.parse(JSON.stringify(report)), report);
});

test("same-role alternatives match and unrelated selectors stay out of scope", () => {
  assert.deepEqual(scan(".title{color:var( --label )}.icon{color:var(--edge)}"),
    { findings: [], diagnostics: [], matched: 1 });
});

test("different values produce only visible drift", () => {
  const result = scan(".title{color:var(--dark)}");
  assert.deepEqual(result.findings.map(f => f.ruleId), ["visible-drift"]);
  assert.equal(result.findings[0].observedValue, "#123");
});

test("unknown references, absent roles and incompatible kinds stay unresolved", () => {
  const result = scan(".title{color:var(--Edge);color:var(--raw);color:var(--gap)}");
  assert.deepEqual(result.diagnostics.map(d => d.reason),
    ["unknown-reference", "missing-role", "incompatible-kind"]);
  assert.equal(result.matched, 0);
  assert.equal(result.findings.length, 0);
  assert.equal(scan(".title{color:var(--ink)}", [{ ...ink, token: "--raw" }])
    .diagnostics[0].reason, "missing-role");
});
