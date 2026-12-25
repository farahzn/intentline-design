# Intentline

Intentline is an independent design system integrity tool. Its goal is to explain where implementation diverges from design intent and help teams evaluate fixes across themes.

## Foundation pass 01

The private Node.js engine parses CSS, TypeScript and TSX strings. The Studio workspace reserves React for later development. No drift rules, file discovery, dashboard or remediation are available yet.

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
