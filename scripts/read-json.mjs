import { visit } from "jsonc-parser";
import { readFileSync } from "node:fs";

export function read(path) {
  const source = readFileSync(path, "utf8");
  const parsed = JSON.parse(source);
  // Inspect decoded property names before schema validation loses duplicate keys.
  const scopes = [];
  visit(source, {
    onObjectBegin() {
      scopes.push(new Set());
    },
    onObjectProperty(name, offset) {
      const current = scopes.at(-1);
      if (current.has(name))
        throw Error("Duplicate JSON key at offset " + offset);
      current.add(name);
    },
    onObjectEnd() {
      scopes.pop();
    },
  });
  return parsed;
}
