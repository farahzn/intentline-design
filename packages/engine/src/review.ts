import { normalize } from "./values.js";
export const spacing =
  /^(?:(?:margin|padding)(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap)$/;
export const color =
  /^(?:color|background|background-color|border(?:-(?:top|right|bottom|left))?-color|outline-color|fill|stroke|caret-color|accent-color)$/;

type Row = {
  location: { fileName: string; line: number; column: number };
  level: string;
  reason: string;
  selector: string;
  property: string;
  value: string;
  candidates: string[];
  role?: string | undefined;
  context?: string[] | undefined;
};
type Definition = {
  name: string;
  value?: string | undefined;
  role?: string | undefined;
  kind?: "color" | "length" | undefined;
  settings?: Record<string, string> | undefined;
};

export function reviewPatterns(report: {
  observations: Row[];
  tokens: Definition[];
}) {
  const tokens = new Map<string, Definition | null>();
  for (const token of report.tokens)
    tokens.set(token.name, tokens.has(token.name) ? null : token);

  const groups = new Map<string, number[]>();
  report.observations.forEach((row, id) => {
    const property = row.property.toLowerCase();
    const kind = spacing.test(property)
      ? "length"
      : color.test(property)
        ? "color"
        : undefined;
    const parts = row.value.trim().split(/\s+/);
    const values =
      kind && row.reason.startsWith("literal-") && parts.length <= 4
        ? parts.map((part) => normalize(kind, part))
        : [];
    const literal = values.length && values.every(Boolean);
    const inline = row.location.fileName.endsWith(".tsx");
    const key = JSON.stringify([
      row.level,
      row.reason,
      property,
      row.role,
      [...row.candidates].sort(),
      row.context ?? [],
      inline,
      inline ||
      !literal ||
      row.selector.includes(":") ||
      row.selector.includes("[")
        ? row.selector
        : null,
      literal ? values : row.value,
      inline && !literal ? id : null,
    ]);
    const ids = groups.get(key) ?? [];
    ids.push(id);
    groups.set(key, ids);
  });

  return Array.from(groups.values(), (ids) => {
    const row = report.observations[ids[0]!]!;
    const prop = row.property.toLowerCase();
    const kind = spacing.test(prop)
      ? "length"
      : color.test(prop)
        ? "color"
        : undefined;
    const candidates = [...row.candidates].sort().map((name) => {
      const token = tokens.get(name);
      const value = token?.value;
      const base = kind && value ? normalize(kind, value) : undefined;
      const conflict = token?.role && row.role && token.role !== row.role;
      const parts = row.value.trim().split(/\s+/);
      const matches = (part: string) =>
        kind &&
        base &&
        JSON.stringify(normalize(kind, part)) === JSON.stringify(base);
      const exact = Boolean(base && parts.length === 1 && matches(parts[0]!));
      const status =
        conflict || (kind && token?.kind && token.kind !== kind)
          ? "Incompatible"
          : !kind || !value
            ? "Missing evidence"
            : !base || !parts.some(matches)
              ? "Incompatible"
              : !exact
                ? "Component only"
                : row.role && row.role === token?.role
                  ? "Role supported"
                  : row.candidates.length > 1
                    ? "Ambiguous"
                    : "Role unknown";
      const changes =
        exact && status !== "Incompatible"
          ? Object.entries(token?.settings ?? {})
              .filter(([, v]) => normalize(kind!, v) && !matches(v))
              .map(([key]) => key)
              .sort()
          : [];
      return { name, value, status, exact, changes, role: token?.role };
    });
    const files = new Set(
      ids.map((id) => report.observations[id]!.location.fileName),
    ).size;
    const reasons = [ids.length + " occurrences in " + files + " files"];
    if (row.reason === "unknown-reference")
      reasons.push("Reference absent from scan");
    if (candidates.some((c) => c.changes.length))
      reasons.push("Fixed literal differs under supplied settings");
    if (candidates.some((c) => c.status === "Role supported"))
      reasons.push("Explicit role agreement");
    const first = reasons.length > 1;
    const equivalent = candidates.some(
      (c) => c.exact && c.status !== "Incompatible",
    );
    if (equivalent) reasons.push("Compatible exact value available");
    else if (candidates.length)
      reasons.push("Check partial or unsupported matches");
    else if (!first) reasons.push("No candidate evidence");
    const priority = first
      ? "First"
      : ids.length > 1 || equivalent
        ? "Next"
        : "Later";
    return { ids, candidates, reasons, priority };
  }).sort(
    (a, b) =>
      ["First", "Next", "Later"].indexOf(a.priority) -
        ["First", "Next", "Later"].indexOf(b.priority) ||
      b.ids.length - a.ids.length,
  );
}
