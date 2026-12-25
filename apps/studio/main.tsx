import { assessResolution } from "@intentline/engine/confidence";
import { type Themes } from "@intentline/engine/preview";
import { reviewPatterns } from "@intentline/engine/review";
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Upload,
  Layers,
  Search,
  Eye,
  EyeOff,
  FileCode2,
  ChevronRight,
  ScanLine,
  Ruler,
  MapPin,
} from "lucide-react";
import { z } from "zod";
import raw from "./sample.json?raw";
import "./style.css";

const maxBytes = 1024 * 1024;
const maxRows = 1000;
const str = z.string().refine((value) => value.trim().length > 0);
const semantic = {
  observedRole: str,
  expectedRole: str,
  observedToken: str,
  observedValue: str,
};
const base = z.object({
  setting: str.optional(),
  context: z.array(str).optional(),
  status: z.enum(["new", "existing"]).optional(),
  blocking: z.boolean().optional(),
  selector: str,
  property: str,
  token: str,
  expected: str,
  observed: str,
  location: z.object({
    fileName: str,
    line: z.number().int().positive(),
    column: z.number().int().positive(),
  }),
});
const schema = z.object({
  mode: z.literal("enforcement").optional(),
  themes: z
    .record(
      str.refine((name) => name.trim() === name),
      z.record(
        str,
        z.object({
          kind: z.enum(["color", "length"]),
          value: str,
          role: str.optional(),
        }),
      ),
    )
    .optional(),
  matched: z.number().int().nonnegative(),
  diagnostics: z.array(
    z.object({
      reason: str,
      setting: str.optional(),
      fileName: str.optional(),
      message: str.optional(),
      location: z
        .object({ fileName: str, line: z.number(), column: z.number() })
        .optional(),
      evidence: z
        .object({
          selector: str,
          property: str,
          location: z.object({
            fileName: str,
            line: z.number(),
            column: z.number(),
          }),
        })
        .optional(),
      expectation: z.object({ selector: str, property: str }).optional(),
    }),
  ),
  findings: z.array(
    z.discriminatedUnion("ruleId", [
      base
        .extend({ ruleId: z.literal("visible-drift") })
        .extend(z.object(semantic).partial().shape),
      base.extend({
        ...semantic,
        ruleId: z.literal("invisible-drift"),
        equalValues: z.literal(true),
      }),
    ]),
  ),
});
const sample = schema.parse(JSON.parse(raw));
type Item = (typeof sample.findings)[number];
const invisible = (f: Item) => f.ruleId === "invisible-drift";
const color = (v: string) =>
  /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(v);
function Preview({ item, themes }: { item: Item; themes: Themes }) {
  const { rows, level, recommendation, support, review, blockers } =
    assessResolution(item, themes);
  const changed = rows.filter((row) => row.status === "changed").length;
  const unresolved = rows.filter((row) => row.status === "unresolved").length;
  return (
    <div className="preview">
      <div className="confidence">
        <h3>
          Resolution confidence{" "}
          <small
            className={
              level === "high"
                ? "unchanged"
                : level === "withheld"
                  ? "unresolved"
                  : "changed"
            }
          >
            {
              { high: "High", review: "Review needed", withheld: "Withheld" }[
                level
              ]
            }
          </small>
        </h3>
        <strong>
          {recommendation
            ? "Recommended token: " + recommendation
            : level === "review"
              ? "Review the proposed change manually."
              : "No recommendation until the evidence is complete and consistent."}
        </strong>
        <ul>
          {[...blockers, ...review, ...support].map((reason, i) => (
            <li key={i}>{reason}</li>
          ))}
        </ul>
      </div>
      <h3>
        <Layers size={18} />
        Cross-theme fix preview
      </h3>
      {!rows.length ? (
        <p>Include theme mappings in the report to preview this replacement.</p>
      ) : (
        <>
          <div className="proposal">
            <code>{item.observed}</code>
            <ArrowRight size={16} />
            <code>
              {/^--[\w-]+$/.test(item.token)
                ? "var(" + item.token + ")"
                : item.token}
            </code>
          </div>
          <p>
            {changed} changed · {rows.length - changed - unresolved} unchanged ·{" "}
            {unresolved} unresolved
          </p>
          {item.ruleId === "invisible-drift" && changed > 0 && (
            <p className="warning">
              The values matched in the scan. This role correction changes
              appearance in {changed} {changed === 1 ? "theme" : "themes"}.
            </p>
          )}
          {rows.map((row) => (
            <div className="theme" key={row.theme}>
              <div className="between">
                <strong>{row.theme}</strong>
                <small className={row.status}>{row.status}</small>
              </div>
              <div className="values">
                {[row.before, row.after].map((v, i) => (
                  <div key={i}>
                    <span>{i ? "Proposed" : "Current"}</span>
                    <code>
                      {v && color(v) && <i style={{ background: v }} />}
                      {v || "Unavailable"}
                    </code>
                  </div>
                ))}
              </div>
              {row.reason && <div className="reason">{row.reason}</div>}
            </div>
          ))}
          <p>Value comparison only. Source files stay unchanged.</p>
        </>
      )}
    </div>
  );
}
function Badge({ item }: { item: Item }) {
  const hidden = invisible(item),
    Icon = hidden ? EyeOff : Eye;
  return (
    <span className={hidden ? "badge purple" : "badge"}>
      <Icon size={14} />
      {hidden ? "Invisible" : "Visible"} drift
    </span>
  );
}
function Explorer({ report }: { report: typeof sample }) {
  const [query, search] = useState(""),
    [tab, filter] = useState("All"),
    [selected, select] = useState("");
  const groups = new Map<string, Item[]>();
  const counts: Record<string, number> = { All: 0, Visible: 0, Invisible: 0 };
  for (const f of report.findings) {
    const { location, selector, status, blocking, ...values } = f;
    const type = invisible(f) ? "Invisible" : "Visible";
    if (
      ![
        ...Object.values(values),
        selector,
        location.fileName,
        status,
        blocking ? "blocking" : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      continue;
    counts.All!++;
    counts[type]!++;
    if (tab !== "All" && tab !== type) continue;
    const key = JSON.stringify(values);
    const list = groups.get(key) ?? [];
    list.push(f);
    groups.set(key, list);
  }
  const active = groups.get(selected) ?? groups.values().next().value ?? [];
  const item = active[0];
  return (
    <>
      {report.diagnostics.length > 0 && (
        <details>
          <summary>{report.diagnostics.length} unresolved checks</summary>
          {report.diagnostics.map((d, i) => {
            const loc = d.location ?? d.evidence?.location;
            const target = d.evidence ?? d.expectation;
            return (
              <p key={i}>
                {loc
                  ? [loc.fileName, loc.line, loc.column].join(":")
                  : d.fileName}{" "}
                {d.setting} {target?.selector} {target?.property} — {d.reason}{" "}
                {d.message}
              </p>
            );
          })}
        </details>
      )}
      <div className="layout">
        <section>
          <div className="controls">
            <label>
              <Search size={18} />
              <input
                aria-label="Search findings"
                type="search"
                placeholder="Search tokens, selectors, files…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <nav>
              {Object.entries(counts).map(([name, n]) => (
                <button
                  key={name}
                  aria-pressed={tab === name}
                  onClick={() => filter(name)}
                >
                  {name} <small>{n}</small>
                </button>
              ))}
            </nav>
          </div>
          <div className="groups">
            <b>{groups.size} groups</b>
            <span>Occurrences</span>
          </div>
          {[...groups].map(([key, list]) => {
            const f = list[0]!,
              v = f.observedValue ?? f.observed;
            return (
              <button
                key={key}
                className="row"
                aria-pressed={list === active}
                aria-controls="evidence"
                aria-description={[
                  invisible(f) ? "Invisible drift" : "Visible drift",
                  f.observed,
                  "to",
                  f.expected,
                ].join(" ")}
                onClick={(event) => {
                  select(key);
                  if (
                    event.detail === 0 ||
                    window.matchMedia("(max-width: 850px)").matches
                  ) {
                    const panel = document.getElementById("evidence");
                    panel?.focus({ preventScroll: true });
                    panel?.scrollIntoView();
                  }
                }}
              >
                <span className="pair">
                  {color(v) ? (
                    <>
                      <i style={{ background: v }} />
                      <i
                        style={{
                          background: color(f.expected)
                            ? f.expected
                            : undefined,
                        }}
                      />
                    </>
                  ) : (
                    <Ruler size={21} />
                  )}
                </span>
                <span className="name">
                  <strong>{f.token}</strong>
                  <span>
                    {invisible(f) ? <EyeOff size={14} /> : <Eye size={14} />}
                    {f.property}
                  </span>
                </span>
                <small>{list.length}</small>
                <ChevronRight size={16} />
              </button>
            );
          })}
          {!item && <p>No groups to display</p>}
        </section>
        <section
          id="evidence"
          tabIndex={-1}
          aria-label="Finding evidence"
          className="detail"
          onKeyDown={(event) => {
            if (event.key === "Escape")
              document
                .querySelector<HTMLButtonElement>('.row[aria-pressed="true"]')
                ?.focus();
          }}
        >
          {item ? (
            <>
              <div className="between">
                <Badge item={item} />
                <code>{item.property}</code>
              </div>
              <h2>{item.token}</h2>
              {item.setting && <p>Setting · {item.setting}</p>}
              <p>
                {invisible(item)
                  ? "The values match, but the token roles differ."
                  : "The observed value differs from the expected token value."}
              </p>
              <div className="compare">
                {[item.observedValue ?? item.observed, item.expected].map(
                  (v, i) => (
                    <article key={i}>
                      <div
                        className="swatch"
                        style={{ background: color(v) ? v : undefined }}
                      >
                        {!color(v) && <b>{v}</b>}
                      </div>
                      <div className="caption">
                        {i ? "Expected" : "Observed"}
                        <strong>{v}</strong>
                        <code>
                          {i
                            ? item.token
                            : (item.observedToken ??
                              (item.observed.startsWith("calc(")
                                ? "Calculated value"
                                : "Literal value"))}
                        </code>
                        {(i ? item.expectedRole : item.observedRole) && (
                          <div>
                            Role · {i ? item.expectedRole : item.observedRole}
                          </div>
                        )}
                      </div>
                    </article>
                  ),
                )}
                <span className="arrow">
                  <ArrowRight size={18} />
                </span>
              </div>
              {item.context && <p>{item.context.join(" → ")}</p>}
              <Preview item={item} themes={report.themes ?? {}} />
              <h3>
                <ScanLine size={18} />
                Declaration
              </h3>
              <pre>
                {item.property}: <em>{item.observed}</em>;
              </pre>
              <h3>
                <MapPin size={18} />
                Source locations <small>{active.length}</small>
              </h3>
              {active.map(({ location: l, selector, status, blocking }, i) => (
                <div className="file" key={i}>
                  <FileCode2 size={17} />
                  <code>
                    {l.fileName}:{l.line}:{l.column}
                  </code>
                  <span>{selector}</span>
                  {status && (
                    <small>
                      {status}
                      {blocking ? " · blocking" : ""}
                    </small>
                  )}
                </div>
              ))}
            </>
          ) : (
            <>
              <h2>
                {report.findings.length
                  ? "No matching findings"
                  : "No drift findings"}
              </h2>
              <p>
                {report.matched} matched declarations ·{" "}
                {report.diagnostics.length} unresolved checks
              </p>
              <button
                onClick={() => {
                  search("");
                  filter("All");
                  document
                    .querySelector<HTMLInputElement>('input[type="search"]')
                    ?.focus();
                }}
              >
                Reset filters
              </button>
            </>
          )}
        </section>
      </div>
    </>
  );
}
const count = z.number().int().nonnegative();
const discoverySchema = z.object({
  mode: z.literal("discovery"),
  summary: z.object({
    eligible: count,
    analyzed: count,
    unsupported: count,
    declarations: count,
  }),
  files: z.array(z.object({ fileName: str })),
  tokens: z.array(
    z.object({
      name: str,
      value: z.string().optional(),
      kind: z.enum(["color", "length"]).optional(),
      role: str.optional(),
      settings: z
        .record(z.string().trim().min(1).max(100), z.string().max(100))
        .refine((v) => Object.keys(v).length <= 20)
        .optional(),
    }),
  ),
  diagnostics: z.array(z.object({ fileName: str, reason: str })),
  observations: z.array(
    z.object({
      level: z.enum(["potential", "info"]),
      reason: str,
      selector: str,
      property: str,
      value: z.string(),
      candidates: z.array(str).max(12),
      role: str.optional(),
      context: z.array(str).optional(),
      location: base.shape.location,
    }),
  ),
});
type Discovery = z.infer<typeof discoverySchema>;
function ReviewRow({
  summary,
  render,
}: {
  summary: React.ReactNode;
  render: () => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details
      className="file"
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>{summary}</summary>
      {expanded && render()}
    </details>
  );
}
function DiscoveryList({ report }: { report: Discovery }) {
  const [query, search] = useState("");
  const patterns = useMemo(() => reviewPatterns(report), [report]);
  const [priority, filter] = useState("");
  const [individual, toggle] = useState(false);
  type Decision = { action: string; rationale: string; token: string };
  const [notes, setNotes] = useState<Record<number, Decision>>({});
  const decisions = Object.entries(notes).map(([id, note]) => {
    const { location, selector, property, value, context } =
      report.observations[Number(id)]!;
    return {
      location,
      selector,
      property,
      value,
      context,
      action: note.action,
      rationale: note.rationale,
      expectation:
        note.action === "Propose"
          ? { selector, property, token: note.token }
          : undefined,
    };
  });
  const incomplete = decisions.some(
    (d) =>
      (d.action === "Exception" && !d.rationale.trim()) ||
      (d.expectation && !d.expectation.token.trim()),
  );
  function download() {
    const files = Object.create(null);
    for (const d of decisions)
      if (d.expectation)
        (files[d.location.fileName] ??= []).push(d.expectation);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { advisory: true, decisions, proposedConfig: { files } },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    link.download = "intentline-review.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const items = patterns
    .filter((p) => !priority || priority === p.priority)
    .flatMap((p) => {
      const ids = p.ids.filter((id) => {
        const o = report.observations[id]!;
        return [
          o.reason,
          o.selector,
          o.property,
          o.value,
          o.location.fileName,
          o.role,
          ...(o.context ?? []),
          ...o.candidates,
          notes[id]?.action,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      });
      return individual
        ? ids.map((id) => ({ p, ids: [id] }))
        : ids.length
          ? [{ p, ids }]
          : [];
    });
  function occurrence(id: number) {
    const o = report.observations[id]!;
    const note = notes[id];
    const location = [
      o.location.fileName,
      o.location.line,
      o.location.column,
    ].join(":");
    return (
      <fieldset key={id}>
        <legend>{location}</legend>
        <code>
          {o.context?.join(" / ")} {o.selector} · {o.property}: {o.value}
        </code>
        <label>
          Decision
          <select
            value={note?.action ?? ""}
            onChange={(e) => {
              const next = { ...notes };
              if (e.target.value)
                next[id] = { action: e.target.value, rationale: "", token: "" };
              else delete next[id];
              setNotes(next);
            }}
          >
            <option value="">Unreviewed</option>
            <option>Further review</option>
            <option>Exception</option>
            {o.location.fileName.endsWith(".css") && (
              <option value="Propose">Propose expectation</option>
            )}
          </select>
        </label>
        {note?.action === "Exception" && (
          <label>
            Required rationale
            <input
              required
              maxLength={500}
              value={note.rationale}
              onChange={(e) =>
                setNotes({
                  ...notes,
                  [id]: { ...note, rationale: e.target.value },
                })
              }
            />
          </label>
        )}
        {note?.action === "Propose" && (
          <>
            <label>
              Expected token ID
              <input
                required
                maxLength={200}
                value={note.token}
                onChange={(e) =>
                  setNotes({
                    ...notes,
                    [id]: { ...note, token: e.target.value.trim() },
                  })
                }
              />
            </label>
            <p>
              Applies to every matching selector and property in this file.
              Check duplicates before adoption.
            </p>
          </>
        )}
      </fieldset>
    );
  }
  return (
    <section className="detail">
      <h2>Discovery observations</h2>
      <p>
        Advisory only. Equal values do not establish intent. No enforcement
        policy was applied.
      </p>
      <p>
        {report.summary.analyzed} of {report.summary.eligible} eligible
        declarations analyzed · {report.summary.unsupported} unresolved ·{" "}
        {report.tokens.length} token names
      </p>
      {report.diagnostics.map((d, i) => (
        <p key={i}>
          {d.fileName} · {d.reason}
        </p>
      ))}
      <label>
        <Search size={18} />
        <input
          aria-label="Search observations"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Search observations"
        />
      </label>
      <div className="review">
        <label>
          Review priority
          <select value={priority} onChange={(e) => filter(e.target.value)}>
            <option value="">All priorities</option>
            <option>First</option>
            <option>Next</option>
            <option>Later</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={individual}
            onChange={(e) => toggle(e.target.checked)}
          />
          Individual occurrences
        </label>
        <p>
          Open a row to compare tokens and record decisions. Priority orders
          inspection only. Export before replacing or closing this report.
          Changing a decision clears its details.
        </p>
        <button disabled={!decisions.length || incomplete} onClick={download}>
          Export advisory review ({decisions.length})
        </button>
        <p role="status">
          {incomplete &&
            "Complete required rationales or token IDs before export. "}
          {items.length} {individual ? "occurrences" : "patterns"} shown ·{" "}
          {report.observations.length} total observations
        </p>
        {items.map(({ p, ids }) => {
          const o = report.observations[ids[0]!]!;
          return (
            <ReviewRow
              key={String(individual) + ids[0]}
              summary={
                <>
                  <strong>
                    {p.priority} · {o.property}: {o.value}
                  </strong>{" "}
                  · {o.level} · {o.reason} · {ids.length} shown
                  <div>{p.reasons.join(" · ")}</div>
                  {!!p.candidates.length && (
                    <div>
                      Value candidates ·{" "}
                      {p.candidates.map((c) => c.name).join(", ")}
                    </div>
                  )}
                </>
              }
              render={() => (
                <>
                  {o.role && <p>Expected role · {o.role}</p>}
                  {p.candidates.map((c) => (
                    <p key={c.name}>
                      <code>
                        {c.name} {c.value}
                      </code>{" "}
                      · {c.exact && "Exact value · "}
                      {c.status} {c.role}{" "}
                      {c.changes.length > 0 &&
                        "· Differs in " + c.changes.join(", ")}
                    </p>
                  ))}
                  {ids.map(occurrence)}
                </>
              )}
            />
          );
        })}
      </div>
    </section>
  );
}
function App() {
  const [revision, reset] = useState(0);
  const [data, set] = useState<{
      name: string;
      report: typeof sample | Discovery;
    }>({ name: "Sample report", report: sample }),
    [error, fail] = useState("");
  return (
    <>
      <header>
        <div className="wrap between">
          <div className="brand">
            <span className="logo">
              <Layers />
            </span>
            Intentline <span>/</span> <b>Studio</b>
          </div>
          <button
            className="import"
            onClick={() => document.getElementById("load")?.click()}
          >
            <Upload size={16} />
            Import report
          </button>
          <input
            hidden
            id="load"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                if (file.size > maxBytes)
                  return fail(
                    "Report exceeds 1 MiB. Split it by CSS file before importing.",
                  );
                const json = JSON.parse(await file.text());
                const report =
                  json?.mode === "discovery"
                    ? discoverySchema.parse(json)
                    : schema.parse(json);
                const discovery = report.mode === "discovery";
                if (
                  (discovery
                    ? report.observations.length
                    : report.findings.length) +
                    report.diagnostics.length >
                    maxRows ||
                  (!discovery && Object.keys(report.themes ?? {}).length > 20)
                )
                  return fail(
                    "Limit reports to 1,000 findings or observations and diagnostics combined and 20 themes. Split this report before importing.",
                  );
                set({ name: file.name, report });
                reset((n) => n + 1);
                fail("");
              } catch {
                fail(
                  "Could not read this file. Select an Intentline JSON report.",
                );
              }
            }}
          />
        </div>
      </header>
      <main className="wrap">
        <h1>Inconsistency explorer</h1>
        <div className="meta" role="status">
          <FileCode2 size={16} />
          {data.name} ·{" "}
          {data.report.mode === "discovery" ? (
            <>Discovery · {data.report.files.length} files</>
          ) : (
            <>
              Enforcement · {data.report.findings.length} findings across{" "}
              {
                new Set(data.report.findings.map((f) => f.location.fileName))
                  .size
              }{" "}
              files
            </>
          )}
          {data.report !== sample && (
            <button
              onClick={() => {
                set({ name: "Sample report", report: sample });
                document.querySelector<HTMLButtonElement>(".import")?.focus();
                reset((n) => n + 1);
                fail("");
              }}
            >
              Restore sample
            </button>
          )}
        </div>
        {error && <p role="alert">{error} The previous report remains open.</p>}
        {data.report.mode === "discovery" ? (
          <DiscoveryList key={revision} report={data.report} />
        ) : (
          <Explorer key={revision} report={data.report} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
