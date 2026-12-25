import ts from "typescript";
import type { Location } from "./contracts.js";
import { parseTypeScript } from "./parsers.js";

export interface Usage {
  context?: string[];
  location: Location;
  selector: string;
  property: string;
  value: string;
  dynamic?: boolean;
}

export function inlineStyles(fileName: string, source: string) {
  const tree = parseTypeScript(fileName, source, "tsx");
  const options: ts.CompilerOptions = {
    noLib: true,
    noResolve: true,
    jsx: ts.JsxEmit.Preserve,
  };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = () => tree;
  const program = ts.createProgram([fileName], options, host);
  if (program.getSyntacticDiagnostics(tree).length) return undefined;
  const usages: Usage[] = [];
  const skipped: Location[] = [];
  function locate(node: ts.Node) {
    const pos = tree.getLineAndCharacterOfPosition(node.getStart(tree));
    return { fileName, line: pos.line + 1, column: pos.character + 1 };
  }
  function visit(node: ts.Node) {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(tree);
      const attrs = node.attributes.properties;
      const styles = attrs
        .filter(ts.isJsxAttribute)
        .filter((a) => a.name.getText(tree) === "style");
      for (const style of styles) {
        const init = style.initializer;
        const obj =
          init && ts.isJsxExpression(init) ? init.expression : undefined;
        if (
          !/^[a-z][a-z0-9]*$/.test(tag) ||
          styles.length !== 1 ||
          attrs.some(ts.isJsxSpreadAttribute) ||
          !obj ||
          !ts.isObjectLiteralExpression(obj) ||
          obj.properties.some(
            (p) =>
              !ts.isPropertyAssignment(p) ||
              !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)),
          )
        ) {
          skipped.push(locate(style));
          continue;
        }
        const fields = obj.properties.filter(ts.isPropertyAssignment);
        const names = fields.map((p) =>
          p.name.getText(tree).replace(/^['"]|['"]$/g, ""),
        );
        if (new Set(names).size !== names.length) {
          skipped.push(locate(style));
          continue;
        }
        fields.forEach((field, i) => {
          const key = names[i]!;
          const property = key.startsWith("--")
            ? key
            : key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
          const expr = field.initializer;
          const literal =
            ts.isStringLiteral(expr) ||
            ts.isNoSubstitutionTemplateLiteral(expr);
          const number =
            ts.isNumericLiteral(expr) &&
            /^\d+(?:\.\d+)?$/.test(expr.getText(tree)) &&
            !key.startsWith("--");
          usages.push({
            location: locate(field),
            selector: tag,
            property,
            value: literal
              ? expr.text
              : number
                ? expr.text + "px"
                : "[dynamic]",
            dynamic: !literal && !number,
          });
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return { usages, skipped };
}
