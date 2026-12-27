import { compareReference } from "./reference";
import { demo } from "./demo";
import { themeCandidates, recognize, compatible, patch } from "./evidence";
import { analyzeCss, inspect, assessResolution } from "@intentline/engine";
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
type Snapshot = Awaited<ReturnType<typeof retrieve>> | ReturnType<typeof demo>;
type Job = Input & { demo?: boolean; launched?: number };
async function scan(input: Job) {
  const start = performance.now();
  const init = Math.round(
    performance.timeOrigin +
      start -
      (input.launched ?? performance.timeOrigin + start),
  );
  const snapshot = input.demo
    ? demo()
    : await retrieve(input, (stage, requests) =>
        self.postMessage({ stage, requests }),
      );
  if (snapshot.sources.length > 6) {
    try {
      const checkpoint = analyze(
        {
          ...snapshot,
          sources: snapshot.sources.slice(0, 6),
          skipped: [
            "Only the first six files were analyzed.",
            ...snapshot.skipped,
          ],
        },
        input,
        start,
        init,
      );
      self.postMessage({ checkpoint });
    } catch {
      /* A full snapshot can still resolve missing dependencies. */
    }
  }
  self.postMessage({ stage: "Looking for inconsistencies" });
  return analyze(snapshot, input, start, init);
}
export function analyze(
  snapshot: Snapshot,
  input: Job,
  start: number,
  init: number,
) {
  const { sources, config, ...meta } = snapshot;
  const analysis = performance.now();
  const transfer = "transfer" in snapshot ? snapshot.transfer : null;
  const safe = sources.filter(({ source, fileName }) => {
    let depth = 0;
    for (const c of source) {
      if (c === "{" && ++depth > 96) {
        meta.skipped.push(fileName + " · nesting limit");
        return false;
      }
      if (c === "}") depth = Math.max(0, depth - 1);
    }
    return true;
  });
  const { declarations, references, ...evidence } = recognize(safe);
  const { report, leads } = inspect(
    safe.filter((s) => !s.fileName.endsWith(".json")),
  );
  const parsed = performance.now();
  const discovery = {
    ...report,
    repository: { repo: meta.repo, commit: meta.commit, branch: meta.branch },
  };

  const issues = [
    ...meta.skipped,
    ...evidence.invalid.map((name) => name + " · unsupported token JSON"),
  ];
  if (meta.unsupported)
    issues.push(
      meta.unsupported + " Sass, Less or Stylus files outside parser support.",
    );
  const themesDetected =
    evidence.themeRules + meta.imports.filter((e) => e.conditional).length;
  const supportedTokens = report.tokens.filter((t) => "value" in t);
  const recognized = !!(
    evidence.json.length ||
    supportedTokens.length >= 2 ||
    (report.tokens.length &&
      (evidence.uses || themesDetected || evidence.aliases))
  );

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
        const source = safe.find(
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

  const referenceReview =
    "reference" in snapshot && snapshot.reference
      ? compareReference(snapshot.reference, safe, report)
      : null;
  if (referenceReview) {
    leads.length = 0;
    for (const index of Object.keys(referenceReview.comparisons).map(Number))
      leads.push({ index, repeated: true, peers: 0 });
  }
  const referenceRows = new Set(
    referenceReview ? leads.map((l) => discovery.observations[l.index]) : [],
  );
  const contrasts = new Map<string, string>();
  if (!referenceReview && themesDetected && !report.diagnostics.length) {
    const candidate = themeCandidates(safe);
    for (const [index, row] of discovery.observations
      .slice(0, 1000)
      .entries()) {
      if (
        row.context?.length ||
        row.reason !== "literal-color" ||
        row.candidates.length
      )
        continue;
      const match = candidate(
        row.location.fileName,
        row.selector,
        row.property,
        row.value,
      );
      if (!match) continue;
      row.reason = "literal-token-match";
      row.level = "potential";
      row.candidates = [match.token];
      contrasts.set(JSON.stringify(row.location), match.dark);
      leads.push({ index, repeated: false, peers: match.peers });
    }
  }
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
  const system = {
    ...evidence,
    themesDetected: themesDetected + Object.keys(themes).length,
    recognized: recognized || configured || !!referenceReview,
    unsupported: meta.unsupported > 0 || evidence.invalid.length > 0,
  };
  const fixes = new Map<
    string,
    { before: string; after: string; diff?: string }
  >();
  const byToken = new Map(report.tokens.map((t) => [t.name, t]));
  const byFile = new Map(sources.map((s) => [s.fileName, s.source]));
  function reachable(
    from: string,
    to: string,
    seen = new Set<string>(),
  ): boolean {
    if (from === to || input.demo) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return meta.imports.some(
      (e) => !e.conditional && e.from === from && reachable(e.to, to, seen),
    );
  }
  function available(file: string, id: string) {
    for (let depth = 0; depth <= 32; depth++) {
      const def = byToken.get(id);
      if (!def || !("value" in def) || !reachable(file, def.location.fileName))
        return false;
      const dep = references.get(id);
      if (!dep) return true;
      id = dep;
    }
    return false;
  }
  for (const row of [...enforcement.findings, ...discovery.observations]) {
    const { location, property } = row;
    const key = JSON.stringify(location);
    const before = declarations.get(key);
    if (!before || !location.fileName.endsWith(".css")) continue;
    const finding = "ruleId" in row ? row : undefined;
    const token =
      "token" in row
        ? row.token
        : row.candidates.length === 1
          ? row.candidates[0]
          : undefined;
    if (!token || !/^--[a-zA-Z_][\w-]*$/.test(token)) continue;
    if (
      !("ruleId" in row) &&
      referenceReview &&
      (!referenceRows.has(row) || referenceReview.path.endsWith(".json"))
    )
      continue;
    if (!finding && contrasts.has(key)) {
      fixes.set(JSON.stringify([location, token]), {
        before,
        after: property + ": var(" + token + ");",
      });
      continue;
    }
    const def = byToken.get(token);
    if (
      !def ||
      !("value" in def) ||
      !compatible(property, def.value) ||
      !available(location.fileName, token)
    )
      continue;
    if (finding) {
      if (
        def.value.toLowerCase() !== finding.expected.toLowerCase() ||
        assessResolution(finding, themes).level === "withheld"
      )
        continue;
      if (/^var\(/i.test(finding.observed)) {
        const actual = byToken.get(finding.observedToken ?? "");
        if (
          !actual ||
          !("value" in actual) ||
          actual.value !== finding.observedValue ||
          !available(location.fileName, actual.name)
        )
          continue;
      }
    } else if (
      !("value" in row) ||
      !compatible(property, row.value) ||
      def.value.toLowerCase() !== row.value.toLowerCase()
    )
      continue;
    const after = property + ": var(" + token + ");";
    const diff =
      finding &&
      !Object.hasOwn(finding, "setting") &&
      assessResolution(finding, themes).level === "high" &&
      !issues.length &&
      !report.diagnostics.length &&
      !report.summary.unsupported &&
      !meta.ignored &&
      !meta.scope &&
      patch(
        meta.commit,
        location.fileName,
        byFile.get(location.fileName)!,
        location.line,
        before,
        after,
      );
    fixes.set(JSON.stringify([location, token]), {
      before,
      after,
      ...(diff ? { diff } : {}),
    });
  }
  return {
    ...meta,
    system,
    fixes,
    referenceReview,
    themeContrasts: Object.fromEntries(contrasts),
    leads: leads.filter((l) => {
      const row = discovery.observations[l.index];
      return (
        system.recognized &&
        row &&
        (referenceReview?.comparisons[l.index] ||
          (row.reason === "literal-token-match" &&
            (contrasts.has(JSON.stringify(row.location)) ||
              available(row.location.fileName, row.candidates[0]!)))) &&
        !governed.has(
          JSON.stringify([row.location.fileName, row.selector, row.property]),
        )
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
    metrics: {
      init,
      parseAndInspect: Math.round(parsed - analysis),
      analysis: Math.round(performance.now() - analysis),
      transfer,
    },
    retry: transfer?.retry
      ? {
          reference: input.reference ?? "",
          url: input.url,
          branch: input.branch,
          scope: input.scope ?? "",
          exclusions: input.exclusions,
        }
      : null,
    saved: "",
    elapsed: Math.round(performance.now() - start),
  };
}
export type Result = Awaited<ReturnType<typeof scan>>;
if (typeof self !== "undefined")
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
