import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("reference selection in the production Studio analyzer", async (t) => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false },
  });
  t.after(() => server.close());
  const { analyze } = await server.ssrLoadModule(
    "/apps/studio/analysis.worker.ts",
  );
  const run = (fileName, source, css, config) =>
    analyze(
      {
        repo: "example/project",
        commit: "a".repeat(40),
        branch: "main",
        reference: fileName,
        sources: [
          { fileName, source },
          { fileName: "card.css", source: css },
        ],
        config,
        requests: 0,
        skipped: [],
        ignored: 0,
        scope: "",
        unsupported: 0,
        entries: 2,
        discovered: 2,
        imports: css.startsWith("@import")
          ? [{ from: "card.css", to: fileName, conditional: false }]
          : [],
      },
      {},
      performance.now(),
      0,
    );
  const ref = ":root{--ink:#123456;--radius:7px}";
  const uses =
    "a{color:#123456}b{color:#123456}c{color:#abccba}d{gap:7px}e{gap:7px}";
  const result = run("theme.css", ref, '@import "theme.css";\n' + uses);
  assert.equal(result.leads.length, 2);
  assert.equal(result.enforcement.findings.length, 0);
  assert.equal(result.fixes.size, 2);
  assert.equal([...result.fixes.values()][0].after, "color: var(--ink);");
  assert.equal(run("theme.css", ref, uses).fixes.size, 0);
  assert.equal(
    run("theme.css", ref, "a{color:#123456}b{color:#abcdef}").leads.length,
    0,
  );
  assert.equal(run("theme.css", ref, "a{color:var(--ink)}").leads.length, 0);
  assert.equal(
    run("theme.css", ref + ":root{--alt:#123456}", uses).leads.length,
    0,
  );
  const override = run("theme.css", ref, ":root{--ink:#654321}");
  assert.equal(override.leads.length, 1);
  assert.equal(override.fixes.size, 0);
  assert.equal(override.referenceReview.comparisons[0].value, "#123456");
  const json = run(
    "theme.json",
    '{"brand":{"ink":{"$value":"#123456"}}}',
    uses,
  );
  assert.equal(json.leads.length, 2);
  assert.equal(json.fixes.size, 0);
  assert.equal(json.referenceReview.comparisons[0].name, "brand.ink");
  assert.throws(
    () => run("theme.json", '{"ink":{"value":"#ABC","value":"#DEF"}}', uses),
    /duplicate/,
  );
  assert.throws(() => run("theme.css", "a{color:red}", uses), /No supported/);
  const config = JSON.stringify({
    tokens: { "--ink": { kind: "color", value: "#123456" } },
    files: {
      "card.css": [{ selector: "c", property: "color", token: "--ink" }],
    },
  });
  assert.equal(
    run("theme.css", ref, uses, config).enforcement.findings.length,
    1,
  );
});
