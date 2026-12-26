import postcss from "postcss";
import ts from "typescript";

export function parseCss(fileName: string, source: string): postcss.Root {
  return postcss.parse(source, { from: fileName });
}

export function parseTypeScript(
  fileName: string,
  source: string,
  language: "ts" | "tsx",
): ts.SourceFile {
  const kind = language === "tsx" ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
}
