# Intentline

Intentline is an independent design system integrity tool. Its goal is to explain where implementation diverges from design intent and help teams evaluate fixes across themes.

## Pass 03 — Visible and Invisible Drift

The private Node.js engine parses CSS, TypeScript and TSX strings. The Studio workspace reserves React for later development. The engine checks explicit CSS expectations against tokens. File discovery, dashboard and remediation remain out of scope.

Use Node.js 22.14+ and npm 10+ at the repository root.

```sh
npm ci
npm run check
```

- `npm run typecheck` checks engine source without emitting files.
- `npm run build` emits ESM and declarations under `packages/engine/dist`.
- `npm test` rebuilds the engine and runs Node tests through the package export.
- `npm run check` runs typechecking followed by the test workflow.

See [product scope and milestones](docs/roadmap.md) and [architecture, decisions and limits](docs/architecture.md).

## Check a CSS string

After building, run this example from the workspace root with Node in ESM mode.

```js
import { analyzeCss } from "@intentline/engine";

const report = analyzeCss({
  fileName: "button.css",
  source: ".button { color: #123; gap: 8px }",
  tokens: {
    ink: { kind: "color", value: "#abc" },
    space: { kind: "length", value: "8px" },
  },
  expectations: [
    { selector: ".button", property: "color", token: "ink" },
    { selector: ".button", property: "gap", token: "space" },
  ],
});
console.log(report);
```

Expect one color finding and one matching gap. Check diagnostics before treating an empty findings array as a clean result.

## Check semantic roles

Use CSS custom property names as token IDs. Each expectation selects the token whose role and value apply to that selector and property.

```js
import { analyzeCss } from "@intentline/engine";

console.log(analyzeCss({
  fileName: "header.css",
  source: ".title { color: var(--edge) }",
  tokens: {
    "--ink": { kind: "color", role: "text", value: "#abc" },
    "--edge": { kind: "color", role: "border", value: "#aabbcc" },
  },
  expectations: [{ selector: ".title", property: "color", token: "--ink" }],
}));
```

This reports one invisible-drift finding. The colors agree, but the title uses a border token where the policy expects text.
