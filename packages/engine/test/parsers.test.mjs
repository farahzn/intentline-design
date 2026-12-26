import assert from "node:assert/strict";
import { test } from "node:test";
import ts from "typescript";
import { parseCss, parseTypeScript } from "@intentline/engine";

test("CSS keeps declaration locations for future evidence", () => {
  const root = parseCss("button.css", "button {\n  color: var(--ink);\n}");
  const declaration = root.first.first;
  assert.equal(declaration.value, "var(--ink)");
  assert.equal(declaration.source.start.line, 2);
});

test("CSS syntax errors reach the caller", () => {
  assert.throws(() => parseCss("bad.css", ".button {"), { name: "CssSyntaxError" });
});

test("TS preserves angle-bracket type assertions", () => {
  const file = parseTypeScript("token.ts", "const ink = <string>value;", "ts");
  assert.ok(ts.isTypeAssertionExpression(file.statements[0].declarationList.declarations[0].initializer));
});

test("TSX exposes JSX elements without executing input", () => {
  const file = parseTypeScript("view.tsx", "<Button tone='primary' />", "tsx");
  assert.ok(ts.isJsxSelfClosingElement(file.statements[0].expression));
});
