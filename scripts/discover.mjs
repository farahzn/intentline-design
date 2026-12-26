import { attachEvidence } from "./evidence.mjs";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, matchesGlob } from "node:path";
import { parseArgs } from "node:util";
import { discover } from "@intentline/engine";

function run() {
  const { values } = parseArgs({
    options: {
      evidence: { type: "string" },
      root: { type: "string", default: "." },
      include: { type: "string", multiple: true },
      exclude: { type: "string", multiple: true },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help)
    return console.log(
      "npm run discover -- [--root folder] [--include glob] [--exclude glob] [--evidence file.json] [--json]",
    );
  const root = resolve(values.root);
  const include = values.include ?? ["**/*.css"];
  const exclude = values.exclude ?? [];
  const ignored = new Set([
    "node_modules",
    "dist",
    "build",
    "coverage",
    "vendor",
  ]);
  let bytes = 0,
    visited = 0;
  const files = [];
  function walk(dir, depth) {
    if (depth > 32) throw Error("Directory nesting exceeds 32");
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (++visited > 50000) throw Error("Too many directory entries");
      if (
        entry.name.startsWith(".") ||
        entry.isSymbolicLink() ||
        ignored.has(entry.name)
      )
        continue;
      const fileName = dir ? dir + "/" + entry.name : entry.name;
      if (exclude.some((glob) => matchesGlob(fileName, glob))) continue;
      if (entry.isDirectory()) {
        walk(fileName, depth + 1);
        continue;
      }
      if (
        !entry.isFile() ||
        !/(\.css|\.tsx)$/.test(fileName) ||
        !include.some((glob) => matchesGlob(fileName, glob))
      )
        continue;
      const path = join(root, fileName);
      const size = statSync(path).size;
      bytes += size;
      if (files.length >= 500 || size > 1048576 || bytes > 10485760)
        throw Error("Discovery limit exceeded. Narrow --root or --include.");
      files.push(fileName);
    }
  }
  walk("", 0);
  if (!files.length) throw Error("No matching CSS or TSX files");
  const report = discover(
    files.sort().map((fileName) => ({
      fileName,
      source: readFileSync(join(root, fileName), "utf8"),
    })),
  );
  if (values.evidence !== undefined) {
    if (!values.json) throw Error("--evidence requires --json");
    attachEvidence(report, values.evidence);
  }
  if (values.json) console.log(JSON.stringify(report));
  else {
    console.log("Discovery only", files.length, "files", report.summary);
    for (const row of report.observations)
      console.log(
        row.location.fileName,
        row.location.line,
        row.level,
        row.reason,
        row.property,
        row.candidates.join(", "),
      );
    for (const d of report.diagnostics) console.log(d.fileName, d.reason);
  }
}
try {
  run();
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
