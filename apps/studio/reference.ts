import { parse } from "postcss";
import { inspect } from "@intentline/engine";
import { compatible, recognize } from "./evidence";
import { ScanError } from "./github";
import { visit } from "jsonc-parser";

type Source = { fileName: string; source: string };
type Report = ReturnType<typeof inspect>["report"];
type Definition = { name: string; value: string; line?: number };
const scalar =
  /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:\d*\.)?\d+(?:px|em|rem))$/i;
function normalized(value: string) {
  const v = value.toLowerCase();
  return /^#[a-f0-9]{3,4}$/.test(v) ? v.replace(/[a-f0-9]/g, (c) => c + c) : v;
}

function definitions(file: Source): Definition[] {
  if (file.fileName.endsWith(".json")) {
    const stack: Set<string>[] = [];
    visit(file.source, {
      onObjectBegin() {
        stack.push(new Set());
      },
      onObjectEnd() {
        stack.pop();
      },
      onObjectProperty(name) {
        const keys = stack.at(-1);
        if (!keys || keys.has(name))
          throw new ScanError("Reference contains duplicate token keys.");
        keys.add(name);
      },
    });
    const evidence = recognize([file]);
    if (evidence.invalid.length) return [];
    return evidence.json
      .filter((t) => scalar.test(t.value))
      .map((t) => ({ name: t.name, value: t.value }));
  }
  const report = inspect([file]).report;
  if (report.diagnostics.length) return [];
  return report.tokens.flatMap((t) =>
    "value" in t && scalar.test(t.value)
      ? [{ name: t.name, value: t.value, line: t.location.line }]
      : [],
  );
}

// A reference narrows review evidence. Only project rules can confirm violations.
export function compareReference(
  path: string,
  sources: Source[],
  report: Report,
) {
  const file = sources.find((s) => s.fileName === path);
  if (!file)
    throw new ScanError(
      "Reference file unavailable. Check the path and scope.",
    );
  const defs = definitions(file);
  const byName = new Map(defs.map((t) => [t.name, t]));
  if (byName.size !== defs.length || defs.length > 5000)
    throw new ScanError("Ambiguous or oversized reference inventory.");
  const byValue = new Map<string, Definition | null>();
  for (const t of defs) {
    const key = normalized(t.value);
    byValue.set(key, byValue.has(key) ? null : t);
  }
  const comparisons: Record<number, Definition> = {};
  // Keep conflicting root definitions reviewable without choosing a winner.
  const first = new Map<string, Definition>();
  if (path.endsWith(".css") || defs.some((t) => t.name.startsWith("--")))
    for (const f of [file, ...sources.filter((s) => s !== file)]) {
      if (!f.fileName.endsWith(".css")) continue;
      let root;
      try {
        root = parse(f.source);
      } catch {
        continue;
      }
      root.walkDecls((d) => {
        const rule = d.parent,
          start = d.source?.start;
        if (
          !start ||
          rule?.type !== "rule" ||
          rule.parent !== root ||
          rule.selector !== ":root" ||
          !d.prop.startsWith("--") ||
          !scalar.test(d.value) ||
          d.important
        )
          return;
        const original = f === file ? first.get(d.prop) : byName.get(d.prop);
        if (f === file && !original)
          first.set(d.prop, { name: d.prop, value: d.value, line: start.line });
        if (!original || normalized(original.value) === normalized(d.value))
          return;
        const i = report.observations.length;
        report.observations.push({
          location: {
            fileName: f.fileName,
            line: start.line,
            column: start.column,
          },
          property: d.prop,
          selector: ":root",
          value: d.value,
          reason: "reference-definition-conflict",
          level: "potential",
          candidates: [],
        });
        comparisons[i] = original;
      });
    }
  if (!defs.length && !Object.keys(comparisons).length)
    throw new ScanError(
      "No supported reference definitions. Use root CSS tokens or JSON color and length tokens with value or $value.",
    );
  const groups = new Map<string, Set<string>>();
  const hits = new Map<number, { key: string; def: Definition }>();
  report.observations.forEach((o, i) => {
    if (
      o.context?.length ||
      !scalar.test(o.value) ||
      !compatible(o.property, o.value) ||
      parseFloat(o.value) === 0 ||
      !o.location.fileName.endsWith(".css")
    )
      return;
    const def = byValue.get(normalized(o.value));
    if (
      !def ||
      (!o.value.startsWith("#") &&
        !/(?:^|[-.])(?:space|spacing|step|gap|inset)(?:[-.]|$)/i.test(def.name))
    )
      return;
    const key = JSON.stringify([o.location.fileName, o.property, def.name]);
    const set = groups.get(key) ?? new Set<string>();
    set.add(o.selector);
    groups.set(key, set);
    hits.set(i, { key, def });
  });
  for (const [i, { key, def }] of hits) {
    if (groups.get(key)!.size < 2) continue;
    const row = report.observations[i]!;
    row.level = "potential";
    row.reason = "literal-token-match";
    row.candidates = [def.name];
    comparisons[i] = def;
  }
  return { path, definitions: defs.length, comparisons };
}
