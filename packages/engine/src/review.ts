import { calculate } from "./calculation.js";
import { normalize } from "./values.js";
import type { Location, Token } from "./contracts.js";

export interface Dependency {
  source: string;
  expression: string;
  settings: Record<string, string>;
}
export interface Observation {
  location: Location;
  selector: string;
  property: string;
  level: "info" | "potential";
  reason: string;
  value: string;
  candidates: string[];
  context?: string[] | undefined;
  dependency?: Dependency | undefined;
  expectedRole?: string | undefined;
}
interface Metadata {
  name: string;
  kind?: Token["kind"] | undefined;
  role?: string | undefined;
  value?: string | undefined;
  reason?: string | undefined;
  settings?: Record<string, string> | undefined;
}
export interface ReviewInput {
  observations: Observation[];
  tokens: Metadata[];
}
export type Decision =
  | { action: "review" | "exception"; note: string }
  | { action: "propose"; note: string; token: string };

function scalar(raw: string) {
  const kind = raw.trim().startsWith("#") ? "color" : "length";
  const parsed = normalize(kind, raw);
  if (parsed)
    return {
      kind,
      key: JSON.stringify([kind, parsed.value, parsed.unit]),
      unit: parsed.unit,
    };
}
function category(property: string) {
  if (
    /^(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?-color|outline-color|fill|stroke|caret-color|accent-color)$/i.test(
      property,
    )
  )
    return "color";
  if (
    /^(?:(?:margin|padding)(?:-(?:top|bottom|left|right|block|inline|(?:block|inline)-(?:start|end)))?|(?:column-|row-)?gap)$/i.test(
      property,
    )
  )
    return "length";
}
function signature(o: Observation, index: number) {
  const literal = o.reason.startsWith("literal-");
  const normalized = literal
    ? o.value
        .trim()
        .split(/\s+/)
        .map((v) => scalar(v)?.key ?? v)
    : o.value;
  // Keep unresolved, stateful and inline uses scoped to their original selector.
  const inline = o.location.fileName.endsWith(".tsx");
  const isolated = inline || !literal || /[:[&]/.test(o.selector);
  return JSON.stringify([
    o.level,
    o.reason,
    o.property,
    normalized,
    [...new Set(o.candidates)].sort(),
    o.expectedRole,
    o.dependency,
    o.context ?? [],
    isolated ? o.selector : null,
    inline ? o.location.fileName : null,
    // Distinct dynamic expressions share a placeholder, never a proven value.
    inline && !literal ? index : null,
  ]);
}
function compare(o: Observation, id: string, token: Metadata | undefined) {
  const observed = scalar(o.value);
  const target = token?.value ? scalar(token.value) : undefined;
  const kind = category(o.property);
  const mismatch =
    kind &&
    ((token?.kind && token.kind !== kind) ||
      (target && target.kind !== kind) ||
      (token?.role && o.expectedRole && token.role !== o.expectedRole));
  const exact = !!target && observed?.key === target.key;
  const partial =
    !!target &&
    !exact &&
    o.value
      .trim()
      .split(/\s+/)
      .some((v) => scalar(v)?.key === target.key);
  const supported = !!o.expectedRole && token?.role === o.expectedRole;
  const status = mismatch
    ? "Incompatible"
    : !kind || !target || token?.reason
      ? "Missing evidence"
      : partial
        ? "Partial match"
        : !exact
          ? "Missing evidence"
          : supported
            ? "Role supported"
            : "Ambiguous";
  const changed: string[] = [],
    unresolved: string[] = [];
  for (const [name, value] of Object.entries(token?.settings ?? {})) {
    const v = scalar(value);
    if (
      !v ||
      !observed ||
      v.kind !== observed.kind ||
      (v.unit && observed.unit && v.unit !== observed.unit)
    )
      unresolved.push(name);
    else if (v.key !== observed.key) changed.push(name);
  }
  return {
    id,
    status,
    exact,
    changed,
    unresolved,
    value: token?.value,
    role: token?.role,
    eligible:
      !o.dependency &&
      exact &&
      (status === "Role supported" || status === "Ambiguous") &&
      o.location.fileName.endsWith(".css") &&
      o.reason === "literal-token-match",
  };
}

// Only evaluate a documented single-token relationship. Never fit a formula to a literal.
function evaluateDependency(
  o: Observation,
  tokens: Map<string, Metadata | undefined>,
) {
  const d = o.dependency;
  if (!d) return;
  const refs = [...d.expression.matchAll(/var\(\s*(--[\w-]+)\s*\)/gi)];
  const id = refs[0]?.[1];
  const token = id && tokens.get(id);
  const observed = normalize("length", o.value);
  const valid =
    category(o.property) === "length" &&
    refs.length === 1 &&
    token &&
    !token.reason &&
    (!token.kind || token.kind === "length") &&
    token.value &&
    observed;
  function check(name: string, value?: string) {
    const expected =
      valid && value ? calculate(d!.expression, () => value) : undefined;
    const parsed = expected && normalize("length", expected);
    const status =
      !parsed ||
      !observed ||
      (parsed.unit && observed.unit && parsed.unit !== observed.unit)
        ? "unresolved"
        : parsed.value === observed.value
          ? "matches"
          : "differs";
    return { name, expected, status };
  }
  return [
    check("Scanned default", token ? token.value : undefined),
    ...Object.entries(d.settings).map(([name, value]) =>
      check("Setting " + name, value),
    ),
  ];
}

export function reviewPatterns(report: ReviewInput) {
  const tokens = new Map<string, Metadata | undefined>();
  for (const t of report.tokens)
    tokens.set(t.name, tokens.has(t.name) ? undefined : t);
  const groups = new Map<string, number[]>();
  report.observations.forEach((o, index) => {
    const key = signature(o, index);
    const list = groups.get(key) ?? [];
    list.push(index);
    groups.set(key, list);
  });
  const patterns = Array.from(groups, ([key, indices]) => {
    const first = report.observations[indices[0]!]!;
    const candidates = [...new Set(first.candidates)]
      .sort()
      .map((id) => compare(first, id, tokens.get(id)));
    const files = new Set(
      indices.map((i) => report.observations[i]!.location.fileName),
    ).size;
    const reasons: string[] = [];
    const dependency = evaluateDependency(first, tokens);
    if (dependency?.some((d) => d.status === "differs"))
      reasons.push(
        "The literal differs from the documented expression in a tested setting.",
      );
    else if (dependency?.some((d) => d.status === "unresolved"))
      reasons.push(
        "The documented expression could not be verified in every setting.",
      );
    if (first.reason === "unknown-reference")
      reasons.push("The reference is absent from the scanned definitions.");
    if (first.reason === "alias-cycle")
      reasons.push("An alias cycle prevents resolution.");
    if (
      candidates.some(
        (c) => c.exact && c.changed.length && c.status !== "Incompatible",
      )
    )
      reasons.push("A matching token changes in a supplied setting.");
    if (candidates.some((c) => c.status === "Role supported"))
      reasons.push("Explicit role metadata supports a value match.");
    const firstPass = reasons.length > 0;
    if (indices.length > 1)
      reasons.push(
        indices.length + " occurrences across " + files + " file(s).",
      );
    if (candidates.some((c) => c.exact))
      reasons.push("A candidate has the same normalized value.");
    if (!reasons.length)
      reasons.push("One occurrence without a verified whole-value match.");
    const priority = firstPass
      ? "First"
      : indices.length > 1 || candidates.some((c) => c.exact)
        ? "Next"
        : "Later";
    return {
      key,
      indices,
      first,
      candidates,
      dependency,
      priority,
      reasons,
      files,
    };
  });
  const order = { First: 0, Next: 1, Later: 2 } as Record<string, number>;
  return patterns.sort(
    (a, b) =>
      order[a.priority]! - order[b.priority]! ||
      b.indices.length - a.indices.length ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
}

export function exportReview(
  report: ReviewInput,
  decisions: ReadonlyMap<number, Decision>,
) {
  const patterns = reviewPatterns(report);
  const byIndex = new Map(
    patterns.flatMap((p) => p.indices.map((i) => [i, p] as const)),
  );
  const targets = new Map<string, string>();
  const proposals = [];
  const records = [];
  for (const [index, decision] of [...decisions].sort(([a], [b]) => a - b)) {
    const observation = report.observations[index];
    if (!observation) throw Error("Unknown occurrence.");
    if (decision.action !== "review" && !decision.note.trim())
      throw Error("A rationale is required.");
    records.push({ index, observation, decision });
    if (decision.action !== "propose") continue;
    if (
      !byIndex
        .get(index)
        ?.candidates.some((c) => c.id === decision.token && c.eligible)
    )
      throw Error("Choose a compatible whole-value CSS candidate.");
    const {
      selector,
      property,
      location: { fileName },
    } = observation;
    const key = JSON.stringify([fileName, selector, property]);
    if (targets.has(key) && targets.get(key) !== decision.token)
      throw Error(
        "Conflicting proposals for " +
          fileName +
          " " +
          selector +
          " " +
          property +
          ". Review those choices.",
      );
    if (!targets.has(key))
      proposals.push({
        fileName,
        expectation: { selector, property, token: decision.token },
      });
    targets.set(key, decision.token);
  }
  return { version: 1, mode: "advisory-review", records, proposals };
}
