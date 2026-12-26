import { demo } from "./demo";
import { analyzeCss, inspect } from "@intentline/engine";
import { visit } from "jsonc-parser";
import { z } from "zod";
import { retrieve, ScanError, type Input } from "./github";

const label = z
  .string()
  .min(1)
  .max(512)
  .refine((s) => s.trim() === s);
const tokens = z.record(
  label,
  z.strictObject({
    kind: z.enum(["color", "length"]),
    value: label,
    role: label.optional(),
  }),
);
const mode = z.enum(["new", "all", "report"]).optional();
const configSchema = z.strictObject({
  tokens,
  themes: z.record(label, tokens).optional(),
  settings: z.record(label, tokens).optional(),
  files: z.record(
    label,
    z
      .array(z.strictObject({ selector: label, property: label, token: label }))
      .min(1),
  ),
  baseline: label.optional(),
  policy: z
    .strictObject({ "visible-drift": mode, "invisible-drift": mode })
    .optional(),
});
function configuration(raw: string) {
  const scopes: Set<string>[] = [];
  const data: unknown = JSON.parse(raw);
  visit(raw, {
    onObjectBegin() {
      scopes.push(new Set());
    },
    onObjectProperty(name) {
      const keys = scopes.at(-1)!;
      if (
        keys.has(name) ||
        ["__proto__", "constructor", "prototype"].includes(name)
      )
        throw Error();
      keys.add(name);
    },
    onObjectEnd() {
      scopes.pop();
    },
  });
  const c = configSchema.parse(data);
  if (
    !Object.keys(c.files).length ||
    Object.keys(c.themes ?? {}).length > 20 ||
    Object.keys(c.settings ?? {}).length > 10 ||
    Object.values(c.files).flat().length > 500
  )
    throw Error();
  return c;
}
// Count repeated selectors, contexts and aliases before allocating the JSON string.
function fitsReport(data: unknown) {
  let remaining = 3000000;
  function visitValue(value: unknown): boolean {
    remaining -= typeof value === "string" ? value.length + 2 : 1;
    if (remaining < 0) return false;
    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        remaining -= key.length;
        if (!visitValue(child)) return false;
      }
    }
    return true;
  }
  return visitValue(data) && JSON.stringify(data).length <= 3000000;
}
async function scan(input: Input & { demo?: boolean }) {
  const start = performance.now();
  const { sources, config, ...meta } = input.demo
    ? demo()
    : await retrieve(input, (stage, requests) =>
        self.postMessage({ stage, requests }),
      );
  for (const { source } of sources) {
    let depth = 0;
    for (const c of source) {
      if (c === "{" && ++depth > 96)
        throw new ScanError(
          "File nesting exceeds the browser limit. Narrow the scope.",
        );
      if (c === "}") depth = Math.max(0, depth - 1);
    }
  }
  const { report, leads } = inspect(sources);
  self.postMessage({ stage: "Looking for inconsistencies" });
  const discovery = {
    ...report,
    repository: { repo: meta.repo, commit: meta.commit, branch: meta.branch },
  };

  const issues = [...meta.skipped];
  const tokenKinds = { colors: 0, lengths: 0 };
  for (const t of discovery.tokens) {
    if (
      "value" in t &&
      /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t.value)
    )
      tokenKinds.colors++;
    if ("value" in t && /^[+-]?(?:\d*\.)?\d+(px|rem|em)$/i.test(t.value))
      tokenKinds.lengths++;
  }
  const governed = new Set<string>();
  const checks: ReturnType<typeof analyzeCss>[] = [];
  let themes = {},
    configured = false;
  if (config !== undefined) {
    let c;
    try {
      c = configuration(config);
    } catch {
      issues.push(
        "Invalid, ambiguous or oversized intentline.json. Explicit checks skipped.",
      );
    }
    if (c) {
      configured = true;
      themes = c.themes ?? {};
      for (const [fileName, expectations] of Object.entries(c.files)) {
        const source = sources.find(
          (s) => s.fileName === fileName && fileName.endsWith(".css"),
        );
        if (!source) {
          issues.push("Configured CSS file unavailable: " + fileName);
          continue;
        }
        for (const e of expectations)
          governed.add(JSON.stringify([fileName, e.selector, e.property]));
        for (const [setting, values] of [
          ["", c.tokens] as const,
          ...Object.entries(c.settings ?? {}),
        ]) {
          const check = analyzeCss({
            ...source,
            tokens: { ...c.tokens, ...values },
            expectations,
          });
          if (check.findings.length + check.diagnostics.length > 1000)
            throw new ScanError("Too many configured results. Use the CLI.");
          if (setting)
            for (const finding of check.findings)
              Object.assign(finding, { setting });
          for (const d of check.diagnostics)
            issues.push(fileName + " · " + d.reason);
          checks.push(check);
        }
      }
    }
  }
  const enforcement = {
    mode: "enforcement" as const,
    themes,
    matched: checks.reduce((n, c) => n + c.matched, 0),
    diagnostics: checks.flatMap((c) => c.diagnostics),
    findings: checks.flatMap((c) => c.findings),
  };
  self.postMessage({ stage: "Preparing findings" });
  const total = discovery.observations.length;
  const counts = {
    potential: discovery.observations.filter((o) => o.level === "potential")
      .length,
  };

  if (total > 1000) {
    issues.push(
      "Review limited to the first 1,000 of " +
        total +
        " observations. Narrow the scope or use the CLI.",
    );
    discovery.observations.length = 1000;
  }
  if (
    discovery.tokens.length > 5000 ||
    enforcement.findings.length + enforcement.diagnostics.length > 1000 ||
    discovery.diagnostics.length > 1000 ||
    !fitsReport([discovery, enforcement])
  )
    throw new ScanError(
      "Report exceeds safe browser limits. Exclude folders or use the CLI.",
    );
  const lines = new Map(
    sources.map((s) => [s.fileName, s.source.split(/\r\n?|\n/)]),
  );
  const excerpts = new Map<string, string>();
  for (const o of [
    ...discovery.observations,
    ...discovery.tokens,
    ...enforcement.findings,
  ]) {
    const { fileName, line, column } = o.location;
    const text = lines.get(fileName)?.[line - 1];
    if (text !== undefined)
      excerpts.set(
        JSON.stringify(o.location),
        text.slice(Math.max(0, column - 61), column + 179),
      );
  }
  return {
    ...meta,
    leads: leads.filter((l) => {
      const row = discovery.observations[l.index];
      return (
        row &&
        (row.reason === "unknown-reference" ||
          !governed.has(
            JSON.stringify([row.location.fileName, row.selector, row.property]),
          ))
      );
    }),
    issues,
    configured,
    tokenKinds,
    discovery,
    enforcement,
    total,
    counts,
    excerpts,
    elapsed: Math.round(performance.now() - start),
  };
}
export type Result = Awaited<ReturnType<typeof scan>>;
self.onmessage = (event: MessageEvent<Input>) => {
  scan(event.data)
    .then((result) => self.postMessage({ result }))
    .catch((e: unknown) =>
      self.postMessage({
        error:
          e instanceof ScanError
            ? e.message
            : "GitHub returned invalid or excessive data. Narrow the scope or try the local CLI.",
      }),
    );
};
