import { CssSyntaxError } from "postcss";
import { parseCss } from "./parsers.js";
import { inlineStyles, type Usage } from "./inline.js";
import { normalize } from "./values.js";
import { calculate } from "./calculation.js";

type Source = { fileName: string; source: string };
type Resolution = { value: string } | { reason: string };
const reference = /^var\(\s*(--[\w-]+)\s*\)$/i;
const spacing =
  /^(?:(?:margin|padding)(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap)$/;
const color =
  /^(?:color|background|background-color|border(?:-(?:top|right|bottom|left))?-color|outline-color|fill|stroke|caret-color|accent-color)$/;
function identity(raw: string) {
  const kind = raw.startsWith("#") ? "color" : "length";
  const parsed = normalize(kind, raw);
  return parsed ? JSON.stringify([kind, parsed.value, parsed.unit]) : undefined;
}
export function discover(sources: readonly Source[]) {
  return inspect(sources).report;
}
// Keep the public discovery report stable. Collect conventions from resolved uses,
// including those which correctly use a token and therefore emit no observation.
export function inspect(sources: readonly Source[]) {
  const peers = new Map<string, Set<string>>();
  const definitions = new Map<string, Usage>();
  const ambiguous = new Set<string>();
  const usages: Usage[] = [];
  const diagnostics: { fileName: string; reason: string; line?: number }[] = [];
  const files = [];
  for (const { fileName, source } of sources) {
    const start = usages.length;
    let declarations = 0;
    if (/\.tsx?$/.test(fileName)) {
      const inline = inlineStyles(fileName, source);
      if (!inline) diagnostics.push({ fileName, reason: "invalid-tsx" });
      else {
        for (const loc of inline.skipped)
          diagnostics.push({ ...loc, reason: "unsupported-style" });
        for (const u of inline.usages) {
          declarations++;
          if (u.property.startsWith("--")) ambiguous.add(u.property);
          else usages.push(u);
        }
      }
    } else {
      try {
        parseCss(fileName, source).walkDecls((d) => {
          declarations++;
          const parent = d.parent;
          if (parent?.type !== "rule") return;
          const { line, column } = d.source!.start!;
          const context: string[] = [];
          for (let node = d.parent?.parent; node; node = node.parent) {
            if (node.type === "atrule")
              context.unshift("@" + node.name + " " + node.params);
            if (node.type === "rule") context.unshift(node.selector);
          }
          const row = {
            context,
            location: { fileName, line, column },
            selector: parent.selector,
            property: d.prop,
            value: d.value,
          };
          if (d.prop.startsWith("--")) {
            if (
              ![":root", "html", ":where(html)", ":where(:root)"].includes(
                parent.selector,
              ) ||
              parent.parent?.type !== "root" ||
              definitions.has(d.prop)
            )
              ambiguous.add(d.prop);
            if (!definitions.has(d.prop)) definitions.set(d.prop, row);
          } else usages.push(row);
        });
      } catch (error) {
        if (!(error instanceof CssSyntaxError)) throw error;
        diagnostics.push({ fileName, reason: "invalid-css" });
      }
    }
    files.push({
      fileName,
      declarations,
      start,
      end: usages.length,
      eligible: 0,
      analyzed: 0,
      unsupported: 0,
    });
  }
  function resolve(value: string, seen = new Set<string>()): Resolution {
    const id = reference.exec(value.trim())?.[1];
    if (!id) return { value: value.trim() };
    if (seen.has(id)) return { reason: "alias-cycle" };
    if (seen.size >= 32) return { reason: "alias-depth" };
    if (ambiguous.has(id)) return { reason: "scoped-or-conflicting" };
    const def = definitions.get(id);
    if (!def) return { reason: "unknown-reference" };
    seen.add(id);
    return resolve(def.value, seen);
  }
  const index = new Map<string, string[]>();
  const tokens = Array.from(definitions, ([name, row]) => {
    const resolved = resolve("var(" + name + ")");
    const key = "value" in resolved ? identity(resolved.value) : undefined;
    if (key) {
      const ids = index.get(key) ?? [];
      ids.push(name);
      index.set(key, ids);
    }
    return { name, location: row.location, ...resolved };
  });
  const observations: {
    context?: string[];
    location: Usage["location"];
    selector: string;
    property: string;
    value: string;
    level: "potential" | "info";
    reason: string;
    candidates: string[];
  }[] = [];
  for (const file of files) {
    for (const u of usages.slice(file.start, file.end)) {
      const property = u.property.toLowerCase();
      const length = spacing.test(property);
      const isColor = color.test(property);
      const simpleReference = reference.test(u.value.trim());
      if (!length && !isColor && !simpleReference) continue;
      file.eligible++;
      const emit = (
        reason: string,
        level: "potential" | "info",
        candidates: string[] = [],
      ) => {
        observations.push({
          ...(u.context?.length ? { context: u.context } : {}),
          location: u.location,
          selector: u.selector,
          property: u.property,
          value: u.value,
          reason,
          level,
          candidates,
        });
      };
      const resolution = resolve(u.value);
      if ("reason" in resolution) {
        emit(
          resolution.reason,
          resolution.reason === "unknown-reference" ? "potential" : "info",
        );
        file.unsupported++;
        continue;
      }
      const raw = resolution.value;
      let problem: string | undefined;
      const calculated = length
        ? calculate(raw, (id) => {
            const token = resolve("var(" + id + ")");
            if ("reason" in token) {
              problem = token.reason;
              return;
            }
            return token.value;
          })
        : undefined;
      const parts =
        length && !raw.includes("(") ? raw.split(/\s+/) : [calculated ?? raw];
      const max = /^(margin|padding)$/.test(property)
        ? 4
        : /^(gap|margin-inline|padding-inline|margin-block|padding-block)$/.test(
              property,
            )
          ? 2
          : 1;
      if (
        u.dynamic ||
        parts.length > max ||
        parts.some(
          (v) =>
            !identity(v) ||
            (length && v.startsWith("#")) ||
            (isColor && !v.startsWith("#")),
        )
      ) {
        file.unsupported++;
        emit(
          problem ?? "unsupported-value",
          problem === "unknown-reference" ? "potential" : "info",
        );
        continue;
      }
      file.analyzed++;
      if (
        simpleReference &&
        u.location.fileName.endsWith(".css") &&
        (length || isColor)
      ) {
        const id = reference.exec(u.value.trim())![1]!;
        const key = JSON.stringify([property, id, u.context ?? []]);
        const selectors = peers.get(key) ?? new Set<string>();
        selectors.add(u.selector);
        peers.set(key, selectors);
      }
      if (simpleReference || calculated) continue;
      const candidates = [
        ...new Set(parts.flatMap((v) => index.get(identity(v)!) ?? [])),
      ].sort();
      emit(
        candidates.length
          ? "literal-token-match"
          : length
            ? "literal-spacing"
            : "literal-color",
        candidates.length ? "potential" : "info",
        candidates.slice(0, 12),
      );
    }
  }
  const counts = files.map(({ start, end, ...file }) => file);
  const sum = (key: "declarations" | "eligible" | "analyzed" | "unsupported") =>
    counts.reduce((n, f) => n + f[key], 0);
  // A repeated exact color in the defining stylesheet is stronger evidence
  // than one coincidental equality. Keep this distinct from observed token use.
  const repetitions = new Map<string, Set<string>>();
  function scope(o: (typeof observations)[number]) {
    return JSON.stringify([
      o.location.fileName,
      o.context ?? [],
      o.property,
      o.candidates[0],
    ]);
  }
  for (const o of observations) {
    if (
      o.candidates.length !== 1 ||
      !o.value.startsWith("#") ||
      definitions.get(o.candidates[0]!)?.location.fileName !==
        o.location.fileName
    )
      continue;
    const key = scope(o);
    const set = repetitions.get(key) ?? new Set<string>();
    set.add(o.selector);
    repetitions.set(key, set);
  }
  const leads = observations.flatMap<{
    index: number;
    peers: number;
    repeated: boolean;
  }>((o, index) => {
    if (o.reason === "unknown-reference" && reference.test(o.value.trim()))
      return [{ index, peers: 0, repeated: false }];
    if (
      o.reason !== "literal-token-match" ||
      !o.location.fileName.endsWith(".css") ||
      o.candidates.length !== 1 ||
      !identity(o.value.trim()) ||
      parseFloat(o.value) === 0
    )
      return [];
    const selectors = peers.get(
      JSON.stringify([
        o.property.toLowerCase(),
        o.candidates[0],
        o.context ?? [],
      ]),
    );
    const count = selectors
      ? selectors.size - Number(selectors.has(o.selector))
      : 0;
    if (count >= 2) return [{ index, peers: count, repeated: false }];
    const literals = repetitions.get(scope(o))?.size ?? 0;
    return literals >= 3 ? [{ index, peers: literals, repeated: true }] : [];
  });
  return {
    leads,
    report: {
      mode: "discovery" as const,
      files: counts,
      tokens,
      observations,
      diagnostics,
      summary: {
        declarations: sum("declarations"),
        eligible: sum("eligible"),
        analyzed: sum("analyzed"),
        unsupported: sum("unsupported"),
      },
    },
  };
}
