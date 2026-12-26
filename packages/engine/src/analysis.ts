import { calculate } from "./calculation.js";
import { CssSyntaxError, type Declaration } from "postcss";
import type {
  CssAnalysis,
  Evidence,
  Expectation,
  Report,
  SemanticEvidence,
  Token,
} from "./contracts.js";
import { parseCss } from "./parsers.js";

import { normalize } from "./values.js";

function compare(
  report: Report,
  evidence: Evidence,
  input: CssAnalysis,
  expected: Token,
) {
  const reference = /^var\(\s*(--[a-zA-Z0-9_-]+)\s*\)$/i.exec(
    evidence.observed.trim(),
  )?.[1];
  let semantic: SemanticEvidence | undefined;
  if (reference) {
    const observed = Object.hasOwn(input.tokens, reference)
      ? input.tokens[reference]
      : undefined;
    const context = { evidence, observedToken: reference };
    if (!observed) {
      report.diagnostics.push({ reason: "unknown-reference", ...context });
      return;
    }
    if (observed.kind !== expected.kind) {
      report.diagnostics.push({ reason: "incompatible-kind", ...context });
      return;
    }
    const observedRole = observed.role?.trim();
    const expectedRole = expected.role?.trim();
    if (!observedRole || !expectedRole) {
      report.diagnostics.push({ reason: "missing-role", ...context });
      return;
    }
    semantic = {
      ...evidence,
      observedToken: reference,
      observedValue: observed.value,
      observedRole,
      expectedRole,
    };
  }

  const calculated =
    expected.kind === "length"
      ? calculate(evidence.observed, (id) => {
          const token = Object.hasOwn(input.tokens, id)
            ? input.tokens[id]
            : undefined;
          return token?.kind === "length" ? token.value : undefined;
        })
      : undefined;
  const actual = normalize(
    expected.kind,
    semantic?.observedValue ?? calculated ?? evidence.observed,
  );
  const target = normalize(expected.kind, evidence.expected);
  if (!actual || !target) {
    report.diagnostics.push({ reason: "unsupported-value", evidence });
  } else if (actual.unit && target.unit && actual.unit !== target.unit) {
    report.diagnostics.push({ reason: "incomparable-units", evidence });
  } else if (actual.value !== target.value) {
    report.findings.push({
      ruleId: "visible-drift",
      ...(semantic ?? evidence),
      ...(calculated ? { observedValue: calculated } : {}),
    });
  } else if (semantic && semantic.observedRole !== semantic.expectedRole) {
    report.findings.push({
      ruleId: "invisible-drift",
      ...semantic,
      equalValues: true,
    });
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

  const declarations = new Map<string, Declaration[]>();
  root.walkDecls((declaration) => {
    const parent = declaration.parent;
    if (parent?.type !== "rule") return;
    const key = JSON.stringify([parent.selector, declaration.prop]);
    if (!groups.has(key)) return;
    const list = declarations.get(key) ?? [];
    list.push(declaration);
    declarations.set(key, list);
  });

  for (const [key, group] of groups) {
    const expectation = group.values().next().value;
    if (!expectation) continue;
    const { token } = expectation;
    if (group.size > 1) {
      report.diagnostics.push({
        reason: "conflicting-expectations",
        expectation,
      });
      continue;
    }
    const target = Object.hasOwn(tokens, token) ? tokens[token] : undefined;
    if (!target) {
      report.diagnostics.push({ reason: "missing-token", expectation });
      continue;
    }
    const matches = declarations.get(key);
    if (!matches) {
      report.diagnostics.push({ reason: "no-declaration", expectation });
      continue;
    }
    for (const declaration of matches) {
      const start = declaration.source!.start!;
      const context: string[] = [];
      for (let node = declaration.parent?.parent; node; node = node.parent) {
        if (node.type === "atrule")
          context.unshift("@" + node.name + " " + node.params);
        if (node.type === "rule") context.unshift(node.selector);
      }
      compare(
        report,
        {
          ...expectation,
          ...(context.length ? { context } : {}),
          location: { fileName, line: start.line, column: start.column },
          observed: declaration.value,
          expected: target.value,
        },
        input,
        target,
      );
    }
  }
  return report;
}
