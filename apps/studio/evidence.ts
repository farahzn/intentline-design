import { parse } from "postcss";

type Source = { fileName: string; source: string };
export function recognize(sources: Source[]) {
  const json: { file: string; name: string; value: string }[] = [];
  const invalid: string[] = [];
  let aliases = 0,
    themeRules = 0,
    uses = 0;
  const references = new Map<string, string>();
  const declarations = new Map<string, string>();
  for (const { fileName, source } of sources) {
    if (fileName.endsWith(".json")) {
      const start = json.length;
      try {
        function visit(node: unknown, path: string[]) {
          if (
            !node ||
            typeof node !== "object" ||
            Array.isArray(node) ||
            path.length > 12
          )
            return;
          const item = node as Record<string, unknown>;
          const value = item.$value ?? item.value;
          if (
            typeof value === "string" &&
            path.length &&
            value.length <= 256 &&
            /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:\d*\.)?\d+(?:px|rem|em)|\{[\w-]+(?:\.[\w-]+)*\})$/i.test(value)
          ) {
            if (json.length >= 1000) throw Error();
            json.push({ name: path.join("."), file: fileName, value });
            return;
          }
          for (const [key, child] of Object.entries(item))
            if (!key.startsWith("$") && /^[\w-]{1,80}$/.test(key))
              visit(child, [...path, key]);
        }
        visit(JSON.parse(source), []);
        if (start === json.length) invalid.push(fileName);
      } catch {
        json.length = start;
        invalid.push(fileName);
      }
      continue;
    }
    if (!fileName.endsWith(".css")) continue;
    try {
      const root = parse(source);
      root.walkAtRules("media", (rule) => {
        if (/prefers-color-scheme/i.test(rule.params)) themeRules++;
      });
      root.walkRules((rule) => {
        if (/\[data-theme|\.dark\b|\.light\b/.test(rule.selector)) themeRules++;
      });
      root.walkDecls((d) => {
        if (d.prop.startsWith("--")) {
          if (/^var\(/.test(d.value)) {
            aliases++;
            const id = /^var\(\s*(--[\w-]+)\s*\)$/.exec(d.value)?.[1];
            if (id) references.set(d.prop, id);
          }
        } else if (/var\(\s*--/.test(d.value)) uses++;
        const start = d.source?.start,
          end = d.source?.end;
        if (
          !start ||
          !end ||
          start.line !== end.line ||
          d.important ||
          end.offset - start.offset > 512
        )
          return;
        const raw = source.slice(start.offset, end.offset);
        if (
          raw.trim().replace(/;$/, "").trim() !==
          d.prop + d.raws.between + d.value
        )
          return;
        declarations.set(
          JSON.stringify({ fileName, line: start.line, column: start.column }),
          raw,
        );
      });
    } catch {
      /* The engine reports syntax diagnostics. */
    }
  }
  return { json, invalid, aliases, themeRules, uses, declarations, references };
}

export function compatible(property: string, value: string) {
  if (
    /^(color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?-color|outline-color|fill|stroke|caret-color|accent-color)$/.test(
      property,
    )
  )
    return /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value);
  return (
    /^(?:(?:margin|padding)(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap|border-radius)$/.test(
      property,
    ) && /^(?:0|(?:\d*\.)?\d+(?:px|em|rem))$/.test(value)
  );
}

// One plain LF line with context, pinned to the analyzed revision.
export function patch(
  commit: string,
  path: string,
  source: string,
  line: number,
  before: string,
  after: string,
) {
  if (
    !/^[a-f0-9]{40}$/.test(commit) ||
    !/^\w[\w./-]*\.css$/.test(path) ||
    path.split("/").some((s) => !s || s.startsWith(".")) ||
    !source.endsWith("\n") ||
    source.includes("\r") ||
    !before.endsWith(";") ||
    /[\u0000-\u0008\u000b-\u001f]/.test(source) ||
    !/^[a-z-]+: var\(--[\w-]+\);$/.test(after)
  )
    return;
  const lines = source.slice(0, -1).split("\n"),
    i = line - 1;
  const old = lines[i];
  if (
    !old ||
    old.trimStart() !== before ||
    lines.indexOf(old) !== lines.lastIndexOf(old)
  )
    return;
  const start = Math.max(0, i - 3),
    end = Math.min(lines.length, i + 4),
    range = start + 1 + "," + (end - start);
  const context = lines.slice(start, end);
  if (context.some((s) => s.length > 512)) return;
  return [
    "Base commit " + commit,
    "--- a/" + path,
    "+++ b/" + path,
    "@@ -" + range + " +" + range + " @@",
    ...context.flatMap((s, j) =>
      j + start === i
        ? ["-" + s, "+" + s.slice(0, s.length - before.length) + after]
        : [" " + s],
    ),
    "",
  ].join("\n");
}
