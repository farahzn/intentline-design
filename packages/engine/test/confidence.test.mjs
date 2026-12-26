import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCss, assessResolution } from "@intentline/engine";

const tokens = {
  "--ink": { kind: "color", value: "#abc", role: "text" },
  "--edge": { kind: "color", value: "#aabbcc", role: "border" },
};
function scan(value) {
  return analyzeCss({
    fileName: "title.css",
    source: ".title{color:" + value + "}",
    tokens,
    expectations: [{ selector: ".title", property: "color", token: "--ink" }],
  }).findings[0];
}
const finding = scan("var(--edge)");
const themes = { Light: tokens, Dark: tokens };

test("verified role correction preserves normalized values and inputs", () => {
  const snapshot = structuredClone({ finding, themes });
  const result = assessResolution(finding, themes);
  assert.equal(result.level, "high");
  assert.equal(result.recommendation, "--ink");
  assert.deepEqual(result, assessResolution(finding, themes));
  assert.deepEqual({ finding, themes }, snapshot);
});

test("a dark value change requires manual review", () => {
  const result = assessResolution(finding, {
    ...themes,
    Dark: {
      ...tokens,
      "--ink": { ...tokens["--ink"], value: "#fff" },
    },
  });
  assert.equal(result.level, "review");
  assert.match(result.review.join(), /Dark.*#fff/);
  assert.equal(result.recommendation, null);
});

test("literal drift has no independently verifiable role", () => {
  const result = assessResolution(scan("#123"), themes);
  assert.equal(result.level, "review");
  assert.equal(result.recommendation, null);
});

test("missing and conflicting evidence override positive results", () => {
  for (const mappings of [
    {},
    { ...themes, Custom: {} },
    ...["border", undefined].map((role) => ({
      ...themes,
      Custom: {
        ...tokens,
        "--ink": { ...tokens["--ink"], role },
      },
    })),
    {
      ...themes,
      Custom: {
        ...tokens,
        "--ink": { ...tokens["--ink"], value: "var(--alias)" },
      },
    },
  ]) {
    const result = assessResolution(finding, mappings);
    assert.equal(result.level, "withheld");
    assert.ok(result.blockers.length);
    assert.equal(result.recommendation, null);
  }
});

test("contradictory imported scan evidence blocks recommendation", () => {
  for (const patch of [
    { observedValue: "#123" },
    { observedToken: "--other" },
    { expectedRole: "border" },
  ]) {
    assert.equal(
      assessResolution({ ...finding, ...patch }, themes).level,
      "withheld",
    );
  }
});
