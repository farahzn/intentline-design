// These synthetic declarations go through exactly the same worker as a public scan.
export function demo() {
  const tokens = {
    "--action": { kind: "color", value: "#176346", role: "action" },
    "--space": { kind: "length", value: "16px", role: "spacing" },
    "--text-muted": { kind: "color", value: "#526459", role: "text" },
    "--line": { kind: "color", value: "#526459", role: "border" },
    "--icon": { kind: "color", value: "#17754c", role: "icon" },
    "--success": { kind: "color", value: "#17754c", role: "surface" },
  };
  const themes = {
    Light: tokens,
    Dark: {
      ...tokens,
      "--action": { ...tokens["--action"], value: "#96e8bd" },
      "--text-muted": { ...tokens["--text-muted"], value: "#dae6df" },
      "--line": { ...tokens["--line"], value: "#586860" },
    },
  };
  const sources = [
    {
      fileName: "tokens.css",
      source:
        ":root {\n" +
        Object.entries(tokens)
          .map(([id, t]) => "  " + id + ": " + t.value + ";")
          .join("\n") +
        "\n}",
    },
    {
      fileName: "Cart.css",
      source:
        ".checkout { background-color: #445fc3; }\n.cart { padding: 10px; }\n.caption { color: var(--line); }\n.total { padding: var(--space); }",
    },
    {
      fileName: "Account.css",
      source:
        ".save { background-color: #445fc3; }\n.check { fill: var(--success); }\n.panel { padding: var(--space); }\n.bio { padding: 16px; }\n/* Approved exception for a partner logo */\n.partner { color: #842776; }",
    },
  ];
  const rule = (selector: string, property: string, token: string) => ({
    selector,
    property,
    token,
  });
  const files = {
    "Cart.css": [
      rule(".checkout", "background-color", "--action"),
      rule(".cart", "padding", "--space"),
      rule(".caption", "color", "--text-muted"),
      rule(".total", "padding", "--space"),
    ],
    "Account.css": [
      rule(".save", "background-color", "--action"),
      rule(".check", "fill", "--icon"),
      rule(".panel", "padding", "--space"),
    ],
  };
  return {
    repo: "Market · Synthetic demo",
    branch: "Synthetic project",
    commit: "",
    requests: 0,
    sources,
    config: JSON.stringify({ tokens, themes, files }),
    discovered: sources.length,
    ignored: 0,
    skipped: [] as string[],
    entries: sources.length,
    unsupported: 0,
    scope: "",
    imports: [] as { from: string; to: string; conditional: boolean }[],
  };
}
