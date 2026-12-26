import { analyzeCss, discover } from "@intentline/engine";
import { writeFileSync } from "node:fs";

const tokens = {
  "--action-primary": { kind: "color", value: "#6941E6", role: "action" },
  "--text-muted": { kind: "color", value: "#667085", role: "text" },
  "--border-strong": { kind: "color", value: "#667085", role: "border" },
  "--space-md": { kind: "length", value: "16px" },
  "--surface-success": { kind: "color", value: "#16A379", role: "surface" },
  "--icon-success": { kind: "color", value: "#16A379", role: "icon" },
  "--radius-sm": { kind: "length", value: "6px" },
  "--text-danger": { kind: "color", value: "#D33155", role: "text" },
};
const findings = [
  [
    "background-color",
    "--action-primary",
    "#4285F4",
    "Button",
    "Banner",
    "Checkout",
  ],
  ["color", "--text-muted", "var(--border-strong)", "Caption", "Badge"],
  ["padding", "--space-md", "12px", "Card", "Dialog", "Panel", "Banner"],
  ["fill", "--icon-success", "var(--surface-success)", "Status", "Toast"],
  ["border-radius", "--radius-sm", "10px", "Input", "Button"],
  ["color", "--text-danger", "#F97316", "Alert"],
].flatMap(([property, token, value, ...components]) =>
  components.map((name) => {
    const selector = "." + name.toLowerCase();
    const report = analyzeCss({
      fileName: "src/components/" + name + ".css",
      source: selector + " {\n  " + property + ": " + value + ";\n}",
      tokens,
      expectations: [{ selector, property, token }],
    });
    if (report.findings.length !== 1) throw Error("Unexpected sample result");
    return report.findings[0];
  }),
);
const themes = {
  Light: tokens,
  Dark: {
    ...tokens,
    "--action-primary": { kind: "color", value: "#AC97FF" },
    "--text-muted": { kind: "color", value: "#CBD5E1", role: "text" },
    "--border-strong": { kind: "color", value: "#475569", role: "border" },
  },
  "High contrast": {
    "--icon-success": tokens["--icon-success"],
    "--surface-success": tokens["--surface-success"],
    "--action-primary": { kind: "color", value: "#3811AB" },
    "--border-strong": { kind: "color", value: "#000000" },
    "--space-md": tokens["--space-md"],
  },
};
writeFileSync(
  "sample.json",
  JSON.stringify({ themes, findings, diagnostics: [], matched: 0 }),
);

const discovery = discover([
  {
    fileName: "tokens.css",
    source: ":root{--surface:#fff;--paper:#fff;--space:8px;--control:4px}",
  },
  {
    fileName: "Card.css",
    source: ".card{background-color:#fff;gap:8px}\n.badge{gap:6px}",
  },
  {
    fileName: "Menu.css",
    source: ".menu{background-color:#fff;gap:8px;color:var(--label)}",
  },
]);
const badge = discovery.observations.find((row) => row.selector === ".badge");
if (!badge) throw Error("Missing sample badge");
badge.dependency = {
  source: "Sample badge specification",
  expression: "calc(var(--control) + 2px)",
  settings: { wide: "24px" },
};
writeFileSync("discovery-sample.json", JSON.stringify(discovery));
