import { z } from "zod";
import { read } from "./read-json.mjs";
import { statSync } from "node:fs";

const text = z.string().trim().min(1).max(500);
const schema = z
  .array(
    z.strictObject({
      fileName: text,
      selector: text,
      value: text,
      context: z.array(text).default([]),
      property: text,
      line: z.number().int().positive(),
      column: z.number().int().positive(),
      source: text,
      expression: text,
      settings: z.record(text, text).refine((s) => Object.keys(s).length <= 20),
    }),
  )
  .min(1)
  .max(1000);

export function attachEvidence(report, path) {
  if (statSync(path).size > 1048576) throw Error("Evidence exceeds 1 MiB");
  const entries = schema.parse(read(path));
  for (const {
    fileName,
    selector,
    value,
    context,
    property,
    line,
    column,
    ...dependency
  } of entries) {
    const matches = report.observations.filter(
      (o) =>
        o.location.fileName === fileName &&
        o.selector === selector &&
        o.value === value &&
        JSON.stringify(o.context ?? []) === JSON.stringify(context) &&
        o.property === property &&
        o.location.line === line &&
        o.location.column === column &&
        o.reason.startsWith("literal-"),
    );
    if (matches.length !== 1 || matches[0].dependency)
      throw Error(
        "Expected one unique literal observation for evidence at " +
          fileName +
          ":" +
          line,
      );
    matches[0].dependency = dependency;
  }
}
