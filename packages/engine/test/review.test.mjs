import test from "node:test";
import assert from "node:assert/strict";
import { discover, reviewPatterns } from "@intentline/engine";

test("preserves source identity, state, scope, units and property boundaries", () => {
  const r = discover([
    {
      fileName: "a.css",
      source:
        ".a{color:#fff;background:#fff;gap:1em}.a:hover{color:#fff}@media print{.a{color:#fff}}",
    },
    { fileName: "b.css", source: ".b{color:#FFFFFFFF;gap:1rem}" },
  ]);
  const before = structuredClone(r);
  const groups = reviewPatterns(r);
  assert.deepEqual(groups[0].ids, [0, 5]);
  assert.equal(groups.length, 6);
  assert.deepEqual(groups.flatMap((g) => g.ids).sort(), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(reviewPatterns(r), groups);
  assert.deepEqual(before, r);
});

test("roles, candidate sets, settings and absent definitions bound evidence", () => {
  const r = discover([
    {
      fileName: "a.css",
      source:
        ":root{--a:4px;--b:4px}.a{gap:4px;gap:4px;gap:4px;gap:4px 8px;color:var(--unknown)}",
    },
  ]);
  const plain = reviewPatterns(r);
  assert.equal(plain[0].priority, "First");
  assert.equal(plain[1].candidates[0].status, "Ambiguous");
  assert.equal(plain[2].candidates[0].status, "Component only");
  r.observations[0].role = "control";
  r.observations[1].candidates = ["--missing"];
  Object.assign(r.tokens[0], {
    role: "control",
    settings: { wide: "8px", base: "4px" },
  });
  r.tokens[1].kind = "color";
  const groups = reviewPatterns(r);
  assert.equal(groups.length, 5);
  assert.deepEqual(
    groups[0].candidates.map((c) => c.status),
    ["Role supported", "Incompatible"],
  );
  assert.deepEqual(groups[0].candidates[0].changes, ["wide"]);
  assert.equal(
    groups.find((g) => g.ids.includes(1)).candidates[0].status,
    "Missing evidence",
  );
});
