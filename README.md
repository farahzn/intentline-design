# Intentline

## Pass 20 · v0.1 Beta candidate

[GitHub Pages deployment and verification](docs/GITHUB_PAGES.md) is the current release guide. Public deployment requires separate owner approval.

## Pass 19 · Reliable retrieval and a saved real example

See [live measurements](docs/PASS_19_VALIDATION.md) and [retrieval limits](docs/GITHUB_INTEGRATION.md).

## Pass 18 · Review and resolve

Use the [walkthrough](docs/OWNER_QUICK_START.md), [results and scope](docs/PASS_18_VALIDATION.md) and [Pages settings](docs/GITHUB_PAGES.md).

## Pass 17 · Find inconsistencies

Choose **Explore real example** or analyze a public URL. Review confirmed and potential findings, then open **Discovery report** for technical detail. See [validation](docs/PASS_17_VALIDATION.md) and [GitHub Pages instructions](docs/GITHUB_PAGES.md).

## Analyze a public GitHub repository

Paste a public GitHub URL in Studio and select **Analyze repository**. [Start here](docs/OWNER_QUICK_START.md) for a worked example. Read the [scan results](docs/REPOSITORY_ANALYSIS.md), [GitHub limits](docs/GITHUB_INTEGRATION.md) and [security model](docs/SECURITY_MODEL.md). Use local CLI discovery for private projects.

Optional comparison mode accepts a CSS or token JSON reference in the same repository. Try `src/styles.css` for Clinical AI Triage or `src/style.css` for Recruiter Intelligence Workspace. Leave the field blank for automatic discovery. See [reference evidence and recovery budgets](docs/GITHUB_INTEGRATION.md). Compare selected files retrieved, parsed source files and eligible declarations separately.

## Pass 15 — Controlled trial

Start with the [owner quick start](docs/OWNER_QUICK_START.md). Review the [integration audit](docs/FINAL_READINESS_REPORT.md) and [release gates](docs/PRODUCTION_RELEASE_PLAN.md) before distribution.

## Pass 14 — Internal evaluation

Use the [candidate preparation and verification guide](docs/RELEASE_CANDIDATE.md) to create a local, sample-only trial package. The [study protocol](docs/USABILITY_VALIDATION.md) separates automated task rehearsal from independent feedback. Keep participant responses outside the repository.

## Pass 13 — Studio first use

Run `npm ci --ignore-scripts`, then `npm run dev`. Open **Quick guide** to explore the enforcement sample or **Try discovery** to review six observations across three synthetic files. The samples run locally. Use **Enforcement sample** to return. Review the [visual system](docs/DESIGN_SYSTEM_GAPS.md) and [independent study protocol](docs/USABILITY_VALIDATION.md).

Intentline is an independent design system integrity tool. Its goal is to explain where implementation diverges from design intent and help teams evaluate fixes across themes.

## Pass 12 — Review reliability

Keep drafts across filters and [resume a saved review](docs/REVIEW_WORKFLOW.md) with its original report. Use optional [documented spacing evidence](docs/DISCOVERY_INTELLIGENCE.md) to compare a frozen literal against a supplied relationship. See [usability tests and remaining manual checks](docs/USABILITY_VALIDATION.md).

Open a discovery report in Studio to [compare patterns and occurrences](docs/DISCOVERY_INTELLIGENCE.md). Flag a use, document an exception or [export an advisory proposal for CLI validation](docs/REVIEW_WORKFLOW.md). Export recorded decisions before reloading. Source files, enforcement and baselines remain unchanged.

The private Node.js engine parses CSS, TypeScript and TSX strings. React Studio displays serialized engine reports. The engine checks explicit CSS expectations against tokens. Discovery inventories CSS and optional static TSX styles without a policy. Automatic remediation remains out of scope.

Use Node.js 22.14+ and npm 10+ at the repository root.

```sh
npm ci
npm run check
```

- `npm run typecheck` checks both workspaces and builds engine declarations for Studio.
- `npm run build` emits ESM and declarations under `packages/engine/dist` and builds Studio in `apps/studio/dist`.
- `npm test` rebuilds the engine and runs Node tests through the package export.
- `npm run check` runs typechecking, engine and CLI tests, both builds and the configured drift check.

See [product scope and milestones](docs/roadmap.md) and [architecture, decisions and limits](docs/architecture.md).

## Explore a project without configuring selectors

After building, run these commands from the Intentline root. Replace the project path with a trusted local directory.

```sh
npm run --silent discover -- --root ../project --json > /tmp/intentline-discovery.json
npm run dev
```

Open Studio and import the JSON. Review equal-value candidates and unresolved references. Discovery is advisory and never modifies a baseline. To enforce a specific expectation, use the drift command below. Add optional named settings to check whether a literal stops following a token when its value changes.

See [discovery and propagation](docs/DISCOVERY_ENGINE.md) and [coverage measurements](docs/DETECTION_COVERAGE.md). Keep reports private because they contain source metadata and values.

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

## Explore findings

Run `npm run dev` from the root and open the local Vite URL. Studio starts with a sample generated by the engine. Choose **Import report** to read a local JSON file containing the complete return value of `analyzeCss`. Data stays in memory and reload restores the sample.

Search by selector, token, value, role or filename. Tabs count matching occurrences. Each group combines identical evidence across selectors and source locations. Select a row to compare values, inspect roles and read file paths with one-based lines and columns. Diagnostics are listed separately by reason.

After building, run `python apps/studio/smoke.py` for desktop and mobile checks with Python Playwright and Chromium installed separately.

## Preview a replacement across themes

In the sample report, choose Invisible and select `--text-muted`. The current border token matches the text color in Light, differs in Dark and lacks a replacement mapping in High contrast. The preview uses the expected token from the finding. It never writes CSS.

To enable this panel for your own report, add a top-level `themes` dictionary before saving the report as JSON. For example, with the semantic example above, store the result of `analyzeCss` in `report` and use the following mapping.

```js
const themes = {
  Light: {
    "--ink": { kind: "color", value: "#abc" },
    "--edge": { kind: "color", value: "#aabbcc" }
  },
  Dark: {
    "--ink": { kind: "color", value: "#fff" },
    "--edge": { kind: "color", value: "#444" }
  }
};
const json = JSON.stringify({ ...report, themes });
```

Add custom theme names using the same structure. Reports without themes still open. To compute rows separately, import `previewFix` from `@intentline/engine/preview` and call `previewFix(finding, themes)`.

## Assess a proposed resolution

Studio shows the evidence for each selected group above the theme preview. In the sample, inspect `--icon-success` for a supported role correction, `--action-primary` for manual review and `--text-muted` for a missing replacement.

For semantic checks, include a `role` string on both token entries in each supplied theme. The preview example above intentionally supplies values only. Add `role: "text"` to each ink entry and `role: "border"` to each edge entry to verify the roles.

```js
import { assessResolution } from "@intentline/engine/confidence";

const assessment = assessResolution(report.findings[0], themes);
console.log(assessment.level, assessment.recommendation, assessment.blockers);
```

Only high confidence returns a recommended token ID. No assessment applies an edit.

## Prevent new drift

Run these commands from the repository root. Build the engine after a fresh install or after changing scanner code.

```sh
npm ci
npm run build -w packages/engine
npm run drift
npm run --silent drift -- --json > report.json
```

Import the JSON into Studio for inspection. The CLI adds a status and blocking flag to each finding and a summary to the report. Studio displays the underlying drift and per-occurrence baseline status. The CLI controls enforcement.

Edit [intentline.json](intentline.json) or supply `--config path/to/intentline.json`. File and baseline paths resolve from the config directory. Only explicitly listed CSS files and exact selector/property expectations are checked. The included config checks 18 Studio color definitions and three uses. Add optional theme dictionaries for Studio previews.

| Policy per rule | Effect |
| --- | --- |
| new (default) | Block occurrences beyond the accepted baseline |
| all | Block every occurrence including accepted debt |
| report | Show findings without blocking |

Exit 0 means the configured policy passed. Exit 1 indicates blocking drift. Exit 2 indicates diagnostics or a configuration, input or CLI error. Invalid inputs may produce only stderr. Diagnostics take priority even for report-only rules.

### Review a baseline

Omit the baseline setting to treat all findings as new. To propose an updated baseline, generate a separate file and review the diff before replacing the configured file.

```sh
npm run --silent drift -- --snapshot > candidate.json
git diff --no-index intentline.baseline.json candidate.json
```

Snapshots include every current finding and refuse incomplete scans. Never redirect into the active baseline. Remove unused allowances after fixes so reintroduced debt fails. Review policy and baseline edits alongside the CSS.

The GitHub Actions workflow runs on pull requests and pushes to main. Repository administrators can require the drift job in branch protection.
