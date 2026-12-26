import { calculate } from "./calculation.js";
import type { Evidence, Token } from "./contracts.js";
import { normalize } from "./values.js";

export type Themes = Readonly<Record<string, Readonly<Record<string, Token>>>>;

export interface ThemePreview {
  theme: string;
  before: string | null;
  after: string | null;
  status: "changed" | "unchanged" | "unresolved";
  reason?:
    | "Missing both tokens"
    | "Missing current token"
    | "Missing replacement"
    | "Incompatible kinds"
    | "Unsupported value"
    | "Different units";
}

export function previewFix(
  finding: Pick<Evidence, "observed" | "token">,
  themes: Themes,
): ThemePreview[] {
  const reference = /^var\(\s*(--[a-zA-Z0-9_-]+)\s*\)$/i.exec(
    finding.observed.trim(),
  )?.[1];
  return Object.entries(themes).map(([theme, tokens]): ThemePreview => {
    const lookup = (id: string) =>
      Object.hasOwn(tokens, id) ? tokens[id] : undefined;
    const current = reference ? lookup(reference) : undefined;
    const proposed = lookup(finding.token);
    const before = reference
      ? (current?.value ?? null)
      : (calculate(finding.observed, (id) => {
          const token = lookup(id);
          return token?.kind === "length" ? token.value : undefined;
        }) ?? finding.observed);
    const after = proposed?.value ?? null;
    const row = { theme, before, after };
    const unknown = (
      reason: NonNullable<ThemePreview["reason"]>,
    ): ThemePreview => ({ ...row, status: "unresolved", reason });
    if (before === null)
      return unknown(
        proposed ? "Missing current token" : "Missing both tokens",
      );
    if (!proposed) return unknown("Missing replacement");
    if (current && current.kind !== proposed.kind)
      return unknown("Incompatible kinds");
    const a = normalize(proposed.kind, before);
    const b = normalize(proposed.kind, proposed.value);
    if (!a || !b) return unknown("Unsupported value");
    if (a.unit && b.unit && a.unit !== b.unit)
      return unknown("Different units");
    return { ...row, status: a.value === b.value ? "unchanged" : "changed" };
  });
}
