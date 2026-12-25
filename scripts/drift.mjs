import { visit } from "jsonc-parser";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { analyzeCss } from "@intentline/engine";

const text = z
  .string()
  .min(1)
  .refine((value) => value === value.trim(), "Remove surrounding whitespace");
const tokens = z.record(
  text,
  z.strictObject({
    kind: z.enum(["color", "length"]),
    value: text,
    role: text.optional(),
  }),
);
const mode = z.enum(["new", "all", "report"]).default("new");
const configSchema = z.strictObject({
  settings: z.record(text, tokens).optional(),
  tokens,
  themes: z.record(text, tokens).optional(),
  files: z
    .record(
      text,
      z
        .array(z.strictObject({ selector: text, property: text, token: text }))
        .min(1),
    )
    .refine(
      (files) => Object.keys(files).length > 0,
      "At least one CSS file is required",
    ),
  baseline: text.optional(),
  policy: z
    .strictObject({ "visible-drift": mode, "invisible-drift": mode })
    .prefault({}),
});
const entry = z.strictObject({
  setting: text.optional(),
  context: z.array(z.string()).optional(),
  fileName: text,
  ruleId: z.enum(["visible-drift", "invisible-drift"]),
  selector: text,
  property: text,
  token: text,
  observed: text,
  expected: text,
  observedRole: text.optional(),
  expectedRole: text.optional(),
  observedValue: text.optional(),
});
const baselineSchema = z.strictObject({
  version: z.literal(1),
  entries: z.array(entry),
});
function read(path) {
  const source = readFileSync(path, "utf8");
  const parsed = JSON.parse(source);
  // Inspect decoded property names before schema validation loses duplicate keys.
  const scopes = [];
  visit(source, {
    onObjectBegin() {
      scopes.push(new Set());
    },
    onObjectProperty(name, offset) {
      const current = scopes.at(-1);
      if (current.has(name))
        throw Error("Duplicate JSON key at offset " + offset);
      current.add(name);
    },
    onObjectEnd() {
      scopes.pop();
    },
  });
  return parsed;
}

function run() {
  const { values } = parseArgs({
    options: {
      config: { type: "string", default: "intentline.json" },
      json: { type: "boolean" },
      snapshot: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(
      "npm run --silent drift -- [--config path] [--json | --snapshot]",
    );
    return 0;
  }
  if (values.json && values.snapshot)
    throw Error("Choose either --json or --snapshot");
  const config = configSchema.parse(read(values.config));
  const relative = (file) => resolve(dirname(values.config), file);
  const findings = [],
    diagnostics = [];
  let matched = 0;
  for (const [fileName, expectations] of Object.entries(config.files)) {
    const source = readFileSync(relative(fileName), "utf8");
    function evaluate(tokens, setting) {
      const result = analyzeCss({ fileName, source, expectations, tokens });
      const label = setting ? { setting } : {};
      findings.push(...result.findings.map((f) => ({ ...f, ...label })));
      diagnostics.push(
        ...result.diagnostics.map((d) => ({ ...d, fileName, ...label })),
      );
      matched += result.matched;
    }
    evaluate(config.tokens);
    for (const [name, overrides] of Object.entries(config.settings ?? {})) {
      evaluate({ ...config.tokens, ...overrides }, name);
    }
  }
  // Coordinates move as lines are inserted. Keep one allowance per occurrence.
  const entries = findings.map(
    ({ location, observedToken, equalValues, ...fields }) =>
      entry.parse({ fileName: location.fileName, ...fields }),
  );
  if (values.snapshot) {
    if (diagnostics.length)
      throw Error(
        "Resolve diagnostics before creating a baseline: " +
          JSON.stringify(diagnostics),
      );
    console.log(JSON.stringify({ version: 1, entries }, null, 2));
    return 0;
  }
  const allowances = new Map();
  if (config.baseline) {
    for (const item of baselineSchema.parse(read(relative(config.baseline)))
      .entries) {
      const key = JSON.stringify(item);
      allowances.set(key, (allowances.get(key) ?? 0) + 1);
    }
  }
  const results = findings.map((finding, i) => {
    const key = JSON.stringify(entries[i]);
    const remaining = allowances.get(key) ?? 0;
    if (remaining) allowances.set(key, remaining - 1);
    const policy = config.policy[finding.ruleId];
    return {
      ...finding,
      status: remaining ? "existing" : "new",
      blocking: policy === "all" || (policy === "new" && !remaining),
    };
  });
  const added = results.filter((f) => f.status === "new").length;
  const blocking = results.filter((f) => f.blocking).length;
  const unused = [...allowances.values()].reduce((a, b) => a + b, 0);
  const exitCode = diagnostics.length ? 2 : blocking ? 1 : 0;
  const summary = {
    added,
    existing: results.length - added,
    blocking,
    unused,
    exitCode,
  };
  if (values.json) {
    console.log(
      JSON.stringify(
        {
          mode: "enforcement",
          findings: results,
          diagnostics,
          matched,
          themes: config.themes,
          summary,
        },
        null,
        2,
      ),
    );
  } else {
    for (const {
      location: l,
      status,
      setting,
      ruleId,
      selector,
      property,
      observed,
      expected,
      blocking,
    } of results)
      console.log(
        l.fileName + ":" + l.line + ":" + l.column,
        status,
        setting ?? "default",
        ruleId,
        selector,
        property,
        observed,
        "→",
        expected,
        blocking ? "[blocking]" : "",
      );
    for (const d of diagnostics) console.error(JSON.stringify(d));
    console.log(
      added,
      "new,",
      summary.existing,
      "existing,",
      blocking,
      "blocking,",
      matched,
      "matched,",
      diagnostics.length,
      "diagnostics,",
      unused,
      "unused baseline entries",
    );
  }
  return exitCode;
}
try {
  process.exitCode = run();
} catch (error) {
  console.error("Intentline:", error.message);
  process.exitCode = 2;
}
