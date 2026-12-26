import test from "node:test";
import assert from "node:assert/strict";
import { discover } from "@intentline/engine";
import { reviewPatterns, exportReview } from "@intentline/engine/review";

function sample() {
  return discover([
    {
      fileName: "a.css",
      source:
        ":root{--ink:#fff;--other:#fff}.title{color:#FFF;color:#fff}.chip{background:#fff}",
    },
    {
      fileName: "b.css",
      source:
        ".caption{color:#ffffffff}.x:hover{color:#fff}@media print {.caption{color:#fff}}",
    },
  ]);
}
test("group normalized repeats across files without losing duplicate coordinates", () => {
  const report = sample();
  const before = structuredClone(report);
  report.observations[0].candidates.reverse();
  const groups = reviewPatterns(report);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups[0].indices, [0, 1, 3]);
  assert.equal(groups[0].files, 2);
  assert.deepEqual(groups.flatMap((g) => g.indices).sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(
    groups.map((g) => g.key),
    reviewPatterns(before).map((g) => g.key),
  );
  assert.deepEqual(report.observations[5].context, ["@media print"]);
  assert.equal(groups[0].candidates[0].status, "Ambiguous");
});
test("different classifications, candidate sets and explicit roles stay separate", () => {
  const report = sample();
  report.observations[0].expectedRole = "text";
  report.observations[1].candidates = ["--ink"];
  report.observations[3].level = "info";
  assert.equal(reviewPatterns(report).length, 6);
});
test("role support requires explicit compatible evidence and priorities cite settings", () => {
  const r = sample();
  r.observations[0].expectedRole = "text";
  r.tokens[0].role = "text";
  r.tokens[0].settings = { Dark: "#222", Print: "var(--unknown)" };
  r.tokens[1].role = "surface";
  const g = reviewPatterns(r).find((g) => g.indices.includes(0));
  assert.equal(g.priority, "First");
  assert.deepEqual(
    g.candidates.map((c) => c.status),
    ["Role supported", "Incompatible"],
  );
  assert.deepEqual(g.candidates[0].changed, ["Dark"]);
  assert.deepEqual(g.candidates[0].unresolved, ["Print"]);
  assert.ok(g.reasons.some((x) => x.includes("setting")));
  assert.throws(
    () =>
      exportReview(
        r,
        new Map([
          [0, { action: "propose", token: "--other", note: "Check text" }],
        ]),
      ),
    /compatible/,
  );
});
test("unknown references come first and missing or partial evidence cannot promote a rule", () => {
  const r = discover([
    {
      fileName: "a.css",
      source:
        ":root{--size:8px}.a{padding:8px 4px;gap:7px;color:var(--missing)}",
    },
  ]);
  const groups = reviewPatterns(r);
  assert.equal(groups[0].first.reason, "unknown-reference");
  assert.equal(groups[0].priority, "First");
  assert.equal(
    groups.find((g) => g.first.property === "gap").priority,
    "Later",
  );
  const status = () =>
    reviewPatterns(r).find((g) => g.first.property === "padding").candidates[0];
  assert.equal(status().status, "Partial match");
  assert.equal(status().eligible, false);
  r.tokens[0].kind = "color";
  assert.equal(status().status, "Incompatible");
  r.tokens = [];
  assert.equal(status().status, "Missing evidence");
});
test("export retains occurrence decisions and refuses conflicting rules and empty rationales", () => {
  const r = sample(),
    original = structuredClone(r);
  const proposal = {
    action: "propose",
    token: "--ink",
    note: "Review title color",
  };
  const choices = new Map([
    [0, proposal],
    [1, proposal],
    [2, { action: "exception", note: "Approved illustration" }],
    [3, { action: "review", note: "" }],
  ]);
  const output = exportReview(r, choices);
  assert.equal(output.records.length, 4);
  assert.equal(output.proposals.length, 1);
  assert.equal(output.mode, "advisory-review");
  assert.deepEqual(r, original);
  choices.set(1, { ...proposal, token: "--other" });
  assert.throws(() => exportReview(r, choices), /Conflicting/);
  choices.set(1, { action: "exception", note: "  " });
  assert.throws(() => exportReview(r, choices), /rationale/);
});

test("explicit dependencies split a pattern and prevent scalar substitution", () => {
  const r = discover([
    {
      fileName: "badge.css",
      source: ":root{--base:4px;--other:6px}.a{gap:6px}.b{gap:6px}",
    },
  ]);
  assert.equal(reviewPatterns(r).length, 1);
  const dependency = {
    source: "Badge spacing specification",
    expression: "calc(var(--base) + 2px)",
    settings: { large: "24px", incompatible: "2em", runtime: "10vw" },
  };
  r.observations[0].dependency = dependency;
  const groups = reviewPatterns(r);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].priority, "First");
  assert.deepEqual(
    groups[0].dependency.map((d) => [d.expected, d.status]),
    [
      ["6px", "matches"],
      ["26px", "differs"],
      [undefined, "unresolved"],
      [undefined, "unresolved"],
    ],
  );
  assert.throws(
    () =>
      exportReview(
        r,
        new Map([[0, { action: "propose", token: "--other", note: "Equal" }]]),
      ),
    /compatible/,
  );
  for (const expression of [
    "calc(var(--missing) + 2px)",
    "calc(var(--base) + var(--base))",
    "var(--base)",
    "calc(4px + 2px)",
  ]) {
    dependency.expression = expression;
    assert.ok(
      reviewPatterns(r)[0].dependency.every((d) => d.status === "unresolved"),
    );
  }
});

test("dynamic inline placeholders do not establish equal evidence", () => {
  const report = discover([
    {
      fileName: "cards.tsx",
      source:
        "const cards = <><div style={{gap:first}}/><div style={{gap:second}}/></>",
    },
  ]);
  assert.deepEqual(
    report.observations.map((o) => o.value),
    ["[dynamic]", "[dynamic]"],
  );
  assert.deepEqual(
    reviewPatterns(report).map((p) => p.indices),
    [[0], [1]],
  );
});

test("typed style constants are parsed without evaluating TS", () => {
  const r = discover([
    {
      fileName: "card.ts",
      source:
        'const styles: React.CSSProperties = {color:"#abc",gap:4}; const unrelated={color:"#fff"}; const dynamic:CSSProperties={gap:read()};',
    },
  ]);
  assert.deepEqual(
    r.observations.map((o) => [o.selector, o.value]),
    [
      ["const styles", "#abc"],
      ["const styles", "4px"],
      ["const dynamic", "[dynamic]"],
    ],
  );
  assert.equal(r.summary.unsupported, 1);
});

test("review leads require an unresolved reference or a repeated same-property convention", async () => {
  const { inspect } = await import("@intentline/engine");
  const scan = (source) => inspect([{ fileName: "test.css", source }]);
  const base =
    ":root{--a:8px;--zero:0px}.one{gap:var(--a);margin:var(--zero)}.two{gap:var(--a);margin:var(--zero)}";
  const { leads, report } = scan(
    base +
      ".card{gap:8px;margin:0px;padding:8px;color:var(--missing);padding:calc(1em + 2px)}",
  );
  assert.deepEqual(
    leads.map((l) => [report.observations[l.index].property, l.peers]),
    [
      ["gap", 2],
      ["color", 0],
    ],
  );
  for (const css of [
    base + "@media print{.card{gap:8px}}",
    base + ":root{--b:8px}.card{gap:8px}",
    base + ".one{gap:8px}",
    base + ".card{gap:8px 3px}",
  ])
    assert.equal(scan(css).leads.length, 0);
});

test("repeated color evidence stays within its stylesheet and context", async () => {
  const { inspect } = await import("@intentline/engine");
  const source =
    ":root{--wash:#fafafa}.a{background:#fafafa}.b{background:#fafafa}";
  const scan = (css) =>
    inspect([{ fileName: "card.css", source: source + css }]).leads;
  assert.equal(
    scan(".c{background:#fafafa}").filter((l) => l.repeated).length,
    3,
  );
  assert.equal(scan("@media print{.c{background:#fafafa}}").length, 0);
  assert.equal(scan(".a{background:#fafafa}").length, 0);
  assert.equal(scan(".c{color:#fafafa}").length, 0);
});

test("recognize low-specificity document token roots while preserving scoped ambiguity", () => {
  const scan = (selector) =>
    discover([
      {
        fileName: "a.css",
        source: selector + "{--size:8px;--gap:var(--size)}.x{gap:var(--gap)}",
      },
    ]);
  for (const root of ["html", ":where(html)", ":where(:root)"])
    assert.equal(scan(root).summary.analyzed, 1);
  assert.equal(scan(".component").summary.unsupported, 1);
});
