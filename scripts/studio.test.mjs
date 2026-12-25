import { test } from "node:test";
import assert from "node:assert/strict";
import { read } from "./read-json.mjs";

const { tokens } = read(new URL("../intentline.json", import.meta.url));

function luminance(name) {
  const hex = tokens["--" + name].value;
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((pair) => {
      const channel = parseInt(pair, 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function check(foregrounds, backgrounds, threshold) {
  for (const fg of foregrounds) {
    for (const bg of backgrounds) {
      const a = luminance(fg),
        b = luminance(bg);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= threshold, fg + " on " + bg + " measured " + ratio);
    }
  }
}

const surfaces = ["surface", "canvas", "selected", "subtle"];
test("Studio semantic text pairs maintain 4.5:1 contrast", () => {
  check(["ink", "muted", "accent", "hover"], surfaces, 4.5);
  check(["contrast"], ["accent", "hover"], 4.5);
  check(["warning"], ["caution", "surface"], 4.5);
  check(["info"], ["notice"], 4.5);
  check(["highlight", "surface"], ["code"], 4.5);
});

test("Studio field boundaries and focus colors maintain 3:1 contrast", () => {
  check(["control", "focus"], surfaces, 3);
  check(["contrast"], ["accent", "hover"], 3);
});
