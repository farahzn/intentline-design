import test from "node:test";
import assert from "node:assert/strict";
import { previewFix } from "@intentline/engine/preview";

const finding = { observed: "var(--edge)", token: "--ink" };
const color = value => ({ kind: "color", value });
const length = value => ({ kind: "length", value });

test("equal light tokens diverge in dark mode without editing the report", () => {
  const themes = {
    Light: { "--edge": color("#abc"), "--ink": color("#AABBCCFF") },
    Dark: { "--edge": color("#333"), "--ink": color("#fff") },
    Custom: { "--edge": color("#000") },
  };
  const saved = structuredClone({ themes, finding });
  assert.deepEqual(previewFix(finding, themes), [
    { theme: "Light", before: "#abc", after: "#AABBCCFF", status: "unchanged" },
    { theme: "Dark", before: "#333", after: "#fff", status: "changed" },
    { theme: "Custom", before: "#000", after: null, status: "unresolved", reason: "Missing replacement" },
  ]);
  assert.deepEqual({ themes, finding }, saved);
});

test("literals stay fixed and incompatible units remain unresolved", () => {
  const rows = previewFix({ observed: "12px", token: "gap" }, {
    Dense: { gap: length("12.0px") },
    Spacious: { gap: length("1rem") },
  });
  assert.equal(rows[0].status, "unchanged");
  assert.equal(rows[1].reason, "Different units");
});

test("missing, incompatible and unsupported values never imply equality", () => {
  const rows = previewFix(finding, {
    missing: {}, partial: { "--ink": color("#abc") },
    kinds: { "--edge": length("0"), "--ink": color("#abc") },
    alias: { "--edge": color("var(--alias)"), "--ink": color("#abc") },
  });
  assert.ok(rows.every(row => row.status === "unresolved"));
  assert.deepEqual(rows.map(row => row.reason), [
    "Missing both tokens", "Missing current token", "Incompatible kinds", "Unsupported value"
  ]);
  assert.deepEqual(previewFix(finding, {}), []);
});
