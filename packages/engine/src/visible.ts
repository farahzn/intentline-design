import { CssSyntaxError } from "postcss";
import type { CssAnalysis, Evidence, Expectation, Report, Token } from "./contracts.js";
import { parseCss } from "./parsers.js";

function normalize(kind: Token["kind"], raw: string) {
  const value = raw.trim().toLowerCase();
  if (kind === "color") {
    if (!/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(value)) return;
    const hex = value.slice(1);
    const expanded = hex.length <= 4 ? hex.replace(/./g, "$&$&") : hex;
    return { value: expanded.padEnd(8, "f"), unit: "" };
  }
  const length = /^([+-]?(?:\d*\.)?\d+)(px|rem|em)?$/.exec(value);
  if (!length) return;
  const number = Number(length[1]);
  if (!Number.isFinite(number) || (!length[2] && number !== 0)) return;
  return { value: number, unit: number === 0 ? "" : length[2] };
}

function compare(report: Report, evidence: Evidence, kind: Token["kind"]) {
  const actual = normalize(kind, evidence.observed);
  const target = normalize(kind, evidence.expected);
  if (!actual || !target) {
    report.diagnostics.push({ reason: "unsupported-value", evidence });
  } else if (actual.unit && target.unit && actual.unit !== target.unit) {
    report.diagnostics.push({ reason: "incomparable-units", evidence });
  } else if (actual.value !== target.value) {
    report.findings.push({ ruleId: "visible-drift", ...evidence });
  } else {
    report.matched++;
  }
}

export function analyzeCss(input: CssAnalysis): Report {
  const { fileName, source, tokens, expectations } = input;
  const report: Report = { findings: [], diagnostics: [], matched: 0 };
  let root;
  try {
    root = parseCss(fileName, source);
  } catch (error) {
    if (!(error instanceof CssSyntaxError)) throw error;
    report.diagnostics.push({
      reason: "invalid-css",
      location: { fileName, line: error.line ?? 1, column: error.column ?? 1 },
      message: error.reason,
    });
    return report;
  }

  const groups = new Map<string, Map<string, Expectation>>();
  for (const expectation of expectations) {
    const key = JSON.stringify([expectation.selector, expectation.property]);
    const group = groups.get(key) ?? new Map<string, Expectation>();
    group.set(expectation.token, expectation);
    groups.set(key, group);
  }

  for (const group of groups.values()) {
    const expectation = group.values().next().value;
    if (!expectation) continue;
    const { selector, property, token } = expectation;
    if (group.size > 1) {
      report.diagnostics.push({ reason: "conflicting-expectations", expectation });
      continue;
    }
    const target = Object.hasOwn(tokens, token) ? tokens[token] : undefined;
    if (!target) {
      report.diagnostics.push({ reason: "missing-token", expectation });
      continue;
    }
    let found = false;
    root.walkDecls(property, declaration => {
      const parent = declaration.parent;
      const start = declaration.source?.start;
      if (parent?.type !== "rule" || parent.selector !== selector || !start) return;
      found = true;
      compare(report, {
        ...expectation,
        location: { fileName, line: start.line, column: start.column },
        observed: declaration.value,
        expected: target.value,
      }, target.kind);
    });
    if (!found) report.diagnostics.push({ reason: "no-declaration", expectation });
  }
  return report;
}
