import type { Finding, Token } from "./contracts.js";
import { previewFix, type Themes } from "./preview.js";
import { normalize } from "./values.js";

export type Confidence = "high" | "review" | "withheld";

function scanKind(value: string): Token["kind"] {
  return value.trim().startsWith("#") ? "color" : "length";
}

/** Assess the expected token only. Recompute previews rather than trusting imported scores. */
export function assessResolution(finding: Finding, themes: Themes = {}) {
  const rows = previewFix(finding, themes);
  const blockers: string[] = [];
  const review: string[] = [];
  const support: string[] = [];
  const semantic = "observedRole" in finding ? finding : undefined;
  const reference = /^var\(\s*(--[\w-]+)\s*\)$/i.exec(
    finding.observed.trim(),
  )?.[1];
  const kind = scanKind(finding.expected);
  const actual = normalize(kind, finding.observedValue ?? finding.observed);
  const expected = normalize(kind, finding.expected);
  const invisible = finding.ruleId === "invisible-drift";

  if (
    !actual ||
    !expected ||
    (actual.unit && expected.unit && actual.unit !== expected.unit)
  ) {
    blockers.push("Scan values cannot be compared.");
  } else if ((actual.value === expected.value) !== invisible) {
    blockers.push("Scan values contradict the reported drift type.");
  } else {
    support.push(
      invisible
        ? "The scan values are equivalent."
        : "The scan confirms a value mismatch.",
    );
  }

  if (reference || semantic) {
    if (
      !semantic ||
      !reference ||
      reference !== semantic.observedToken ||
      !semantic.expectedRole?.trim() ||
      !semantic.observedRole?.trim() ||
      reference === finding.token ||
      (invisible &&
        semantic.expectedRole.trim() === semantic.observedRole.trim())
    ) {
      blockers.push(
        "Token references or roles are incomplete or inconsistent.",
      );
    } else {
      support.push(
        "Expected role: " +
          semantic.expectedRole +
          ". Current role: " +
          semantic.observedRole +
          ".",
      );
    }
  } else {
    review.push(
      /^calc\(/i.test(finding.observed)
        ? "A calculation requires review of token propagation."
        : "A literal value provides no token role to verify.",
    );
  }

  if (!rows.length) blockers.push("No themes supplied.");
  for (const row of rows) {
    const tokens = themes[row.theme]!;
    if (row.status === "unresolved") {
      blockers.push(row.theme + ": " + row.reason + ".");
      continue;
    }
    const proposed = tokens[finding.token]!;
    if (proposed.kind !== kind)
      blockers.push(row.theme + ": token kind differs from the scan.");
    if (semantic && reference) {
      for (const [id, role] of [
        [finding.token, semantic.expectedRole],
        [reference, semantic.observedRole],
      ] as const) {
        const mapped = tokens[id]?.role?.trim();
        if (!mapped)
          blockers.push(row.theme + ": missing role for " + id + ".");
        else if (mapped !== role?.trim())
          blockers.push(row.theme + ": conflicting role for " + id + ".");
      }
    }
    if (row.status === "changed")
      review.push(
        row.theme +
          ": value changes from " +
          row.before +
          " to " +
          row.after +
          ".",
      );
  }
  if (!invisible)
    review.push(
      "Confirm the intended visual change before replacing the value.",
    );
  const resolved = rows.filter((row) => row.status !== "unresolved").length;
  if (rows.length)
    support.push(
      resolved +
        " of " +
        rows.length +
        " supplied themes have comparable values.",
    );
  const level: Confidence = blockers.length
    ? "withheld"
    : review.length
      ? "review"
      : "high";
  return {
    level,
    recommendation: level === "high" ? finding.token : null,
    support,
    review,
    blockers,
    rows,
  };
}
