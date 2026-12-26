import { Findings } from "./Findings";
import { Entry, Overview, SourceLink, Fix, Live } from "./Repository";
import type { Result } from "./analysis.worker";
import { DiscoveryList } from "./Review";
import { assessResolution } from "@intentline/engine/confidence";
import { type Themes } from "@intentline/engine/preview";
import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  ArrowLeft,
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
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/latin-400.css";
import discoveryRaw from "./discovery-sample.json?raw";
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
      {recommendation && (
        <Fix
          location={item.location}
          key={item.observed + item.token}
          token={item.token}
          value={item.observed}
          property={item.property}
        />
      )}
      {level === "review" &&
        /^--[a-zA-Z_][\w-]*$/.test(item.token) &&
        !item.observed.startsWith("calc(") && (
          <details>
            <summary>I verified the intended change across themes</summary>
            <Fix
              location={item.location}
              manual
              property={item.property}
              value={item.observed}
              token={item.token}
            />
          </details>
        )}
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
    <span className={hidden ? "badge semantic" : "badge"}>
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
      <div className={groups.size === 1 ? "layout single" : "layout"}>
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
            <nav aria-label="Drift type">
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
          <div className="groups" role="status">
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
          {!item && (
            <p className="empty">
              {report.findings.length
                ? "Try a different token, file or drift type."
                : report.diagnostics.length
                  ? "Check the unresolved declarations above."
                  : "This report contains no findings."}
            </p>
          )}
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
              <button
                className="back"
                onClick={() =>
                  document
                    .querySelector<HTMLButtonElement>(
                      '.row[aria-pressed="true"]',
                    )
                    ?.focus()
                }
              >
                <ArrowLeft size={16} />
                Back to findings
              </button>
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
              <p>Extracted values · no component rendering</p>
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
                  <SourceLink location={l} />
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
              {report.findings.length > 0 && (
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
              )}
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
      reason: str.optional(),
      kind: z.enum(["color", "length"]).optional(),
      role: str.optional(),
      settings: z
        .record(str, str)
        .refine((s) => Object.keys(s).length <= 20)
        .optional(),
    }),
  ),
  diagnostics: z.array(z.object({ fileName: str, reason: str })),
  observations: z.array(
    z
      .object({
        level: z.enum(["potential", "info"]),
        reason: str,
        selector: str,
        property: str,
        value: z.string(),
        candidates: z.array(str).max(12),
        context: z.array(str).optional(),
        role: str.optional(),
        expectedRole: str.optional(),
        dependency: z
          .strictObject({
            source: str,
            expression: str,
            settings: z
              .record(str, str)
              .refine((s) => Object.keys(s).length <= 20),
          })
          .optional(),
        location: base.shape.location,
      })
      // The original Pass 11 report called the expected observation role "role".
      .refine((o) => !o.role || !o.expectedRole || o.role === o.expectedRole)
      .transform(({ role, ...row }) =>
        role ? { ...row, expectedRole: role } : row,
      ),
  ),
});
const snapshotSchema = discoverySchema.extend({
  repository: z
    .object({ repo: str, branch: str, commit: z.string() })
    .optional(),
  files: z.array(
    z.object({
      fileName: str,
      eligible: count.optional(),
      analyzed: count.optional(),
      unsupported: count.optional(),
      declarations: count.optional(),
    }),
  ),
  tokens: z.array(
    z.object({
      name: str,
      location: base.shape.location.optional(),
      value: z.string().optional(),
      reason: str.optional(),
      kind: z.enum(["color", "length"]).optional(),
      role: str.optional(),
      settings: z
        .record(str, str)
        .refine((s) => Object.keys(s).length <= 20)
        .optional(),
    }),
  ),
  diagnostics: z.array(
    z.object({
      fileName: str,
      reason: str,
      line: count.optional(),
      column: count.optional(),
    }),
  ),
});
export type Discovery = z.infer<typeof discoverySchema>;
const discoverySample = discoverySchema.parse(JSON.parse(discoveryRaw));
function Guide({
  home,
  sample,
}: {
  home: boolean;
  sample: (discovery: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="guide" onClick={() => dialog.current?.showModal()}>
        <BookOpen size={17} />
        Quick guide
      </button>
      <dialog aria-labelledby="guide-title" ref={dialog}>
        <form method="dialog">
          <button>Close guide</button>
        </form>
        <h2 id="guide-title">Start with a sample</h2>
        {home && (
          <div className="examples">
            {[false, true].map((d) => (
              <button
                key={String(d)}
                onClick={() => {
                  dialog.current?.close();
                  sample(d);
                }}
              >
                {d ? "Discovery sample" : "Enforcement sample"}
              </button>
            ))}
          </div>
        )}
        <h3>Analyze public code</h3>
        <p>
          Paste a public GitHub URL. Choose a branch if the default has no
          styles. Open View source on a finding and Preview fix to check the
          change. Discovery report contains the full review and export controls.
          Explore real example works without GitHub.
        </p>
        <h3>Check an expectation</h3>
        <p>
          Choose Enforcement sample, then Invisible. Compare the two roles, then
          check Dark in the fix preview. The colors can match in one theme and
          differ in another.
        </p>
        <h3>Explore without a policy</h3>
        <p>
          Choose Try discovery, then expand the 6px gap. Check the wide setting
          and open a source to record a decision. Export before leaving. Restore
          the review with the same report.
        </p>
        <h3>Bring your own report</h3>
        <p>
          Choose Import report for a local Intentline JSON file up to 1 MiB. To
          create a discovery report after building, run this from the Intentline
          directory.
        </p>
        <pre>
          node scripts/discover.mjs --root ./project --json &gt; report.json
        </pre>
        <p>
          Studio keeps your data in this tab. Review decisions never edit CSS or
          approve baseline changes.
        </p>
      </dialog>
    </>
  );
}
function App() {
  const [exceptions, setExceptions] = useState(new Set<number>());
  const [technical, showTechnical] = useState(false);
  const [retry, setRetry] = useState<Result["retry"]>(null);
  const [home, showHome] = useState(true);
  const [live, finish] = useState<Result | null>(null);
  const [tab, choose] = useState("review");
  const dirty = useRef(false);
  const request = useRef(0);
  function replace() {
    if (
      dirty.current &&
      !window.confirm(
        "Discard current review decisions and drafts? Export recorded decisions first to keep them.",
      )
    )
      return false;
    dirty.current = false;
    return true;
  }
  const [revision, reset] = useState(0);
  useEffect(() => {
    if (revision && (home || live))
      document
        .querySelector<HTMLElement>(home ? ".urlbar input" : "h1")
        ?.focus();
  }, [home, revision, live, technical]);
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
            <span className="logo" aria-hidden="true">
              <svg
                width="35"
                height="35"
                viewBox="0 0 36 36"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              >
                <path d="M4 10h10q4 0 6 5l2 6q2 5 6 5h4M4 18h8q3 0 5 5t6 7" />
                <path d="M4 26h6M24 7h8m-5 8h5" />
              </svg>
            </span>
            Intentline <b>Built as intended.</b>
          </div>
          <div className="tools">
            <Guide
              home={home}
              sample={(discovery) => {
                request.current++;
                set(
                  discovery
                    ? { name: "Discovery sample", report: discoverySample }
                    : { name: "Sample report", report: sample },
                );
                showHome(false);
                fail("");
                reset((n) => n + 1);
              }}
            />
            <button
              className="import"
              onClick={() => document.getElementById("load")?.click()}
            >
              <Upload size={16} />
              Import report
            </button>
          </div>
          <input
            hidden
            id="load"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const id = ++request.current;
              try {
                if (file.size > maxBytes)
                  return fail(
                    "Report exceeds 1 MiB. Split it by CSS file before importing.",
                  );
                const json = JSON.parse(await file.text());
                if (id !== request.current) return;
                const report =
                  json?.mode === "repository-analysis"
                    ? snapshotSchema.parse(json.discovery)
                    : json?.mode === "discovery"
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
                if (!replace()) return;
                showHome(false);
                finish(null);
                set({ name: file.name, report });
                reset((n) => n + 1);
                fail("");
              } catch {
                if (id !== request.current) return;
                fail(
                  "Could not read this file. Select an Intentline JSON report.",
                );
              }
            }}
          />
        </div>
      </header>
      <main className={home ? "wrap home" : "wrap"}>
        {home ? (
          <>
            {error && <p role="alert">{error}</p>}
            <Entry
              initial={retry}
              done={(r) => {
                request.current++;
                showHome(false);
                setRetry(null);
                finish(r);
                showTechnical(false);
                setExceptions(new Set());
                choose("review");
                fail("");
                reset((n) => n + 1);
              }}
            />
          </>
        ) : (
          <>
            <button
              className="newscan"
              onClick={() => {
                if (!replace()) return;
                request.current++;
                finish(null);
                set({ name: "Sample report", report: sample });
                reset((n) => n + 1);
                fail("");
                setRetry(null);
                showHome(true);
              }}
            >
              ← Analyze another repository
            </button>
            {live ? (
              <Live.Provider value={live}>
                <div className="intro">
                  <h1 tabIndex={-1}>{live.repo}</h1>
                  {live.saved && (
                    <p>
                      Saved real-world analysis · {live.saved} ·{" "}
                      <a href={"https://github.com/" + live.repo}>Simple.css</a>{" "}
                      at{" "}
                      <a
                        href={
                          "https://github.com/" +
                          live.repo +
                          "/commit/" +
                          live.commit
                        }
                      >
                        {live.commit.slice(0, 8)}
                      </a>
                      . The highlighted link stayed blue in dark mode.{" "}
                      <a
                        href={
                          "https://github.com/" +
                          live.repo +
                          "/commit/77d442224efc15854472cabf826b02980be7c875"
                        }
                      >
                        Upstream fixed it
                      </a>{" "}
                      using the theme accent. This historical check uses that
                      correction as evidence.
                    </p>
                  )}
                  {live.retry && (
                    <p role="status">
                      {live.metrics.transfer?.retry || live.issues[0]}{" "}
                      <button
                        onClick={() => {
                          if (replace()) {
                            setRetry(live.retry);
                            finish(null);
                            showHome(true);
                            reset((n) => n + 1);
                          }
                        }}
                      >
                        Retry with these settings
                      </button>
                    </p>
                  )}
                </div>
                {error && <p role="alert">{error}</p>}
                <div hidden={technical}>
                  <Findings
                    exceptions={exceptions}
                    result={live}
                    report={() => showTechnical(true)}
                    preview={(item) => (
                      <Preview item={item} themes={live.enforcement.themes} />
                    )}
                  />
                </div>
                <div hidden={!technical}>
                  <button className="try" onClick={() => showTechnical(false)}>
                    ← Back to findings
                  </button>
                  <h2>Discovery report</h2>
                  <Overview result={live} tab={tab} choose={choose} />
                  <div hidden={tab !== "review"}>
                    <DiscoveryList
                      exceptions={setExceptions}
                      dirty={dirty}
                      report={live.discovery}
                    />
                  </div>
                  <div hidden={tab !== "checks"}>
                    {live.configured ? (
                      <Explorer report={live.enforcement} />
                    ) : (
                      <p>
                        Confirmed findings require a valid root intentline.json.
                        Review discovery observations instead.
                      </p>
                    )}
                  </div>
                </div>{" "}
              </Live.Provider>
            ) : (
              <>
                <div className="intro">
                  <div>
                    <div className="eyebrow">
                      Studio <span>/</span>{" "}
                      {data.report.mode === "discovery"
                        ? "Discovery"
                        : "Enforcement"}
                    </div>
                    <h1 tabIndex={-1}>
                      {data.report.mode === "discovery"
                        ? "Discovery review"
                        : "Inconsistency explorer"}
                    </h1>
                  </div>
                  {data.report === sample && (
                    <button
                      className="try"
                      onClick={() => {
                        request.current++;
                        set({
                          name: "Discovery sample",
                          report: discoverySample,
                        });
                        reset((n) => n + 1);
                        fail("");
                        document.querySelector("h1")?.focus();
                      }}
                    >
                      Try discovery <ArrowRight size={16} />
                    </button>
                  )}
                </div>
                <div className="meta" role="status">
                  <FileCode2 size={16} />
                  <span>
                    {data.name} ·{" "}
                    {data.report.mode === "discovery" ? (
                      <>{data.report.files.length} files · Advisory only</>
                    ) : (
                      <>
                        {data.report.findings.length} findings across{" "}
                        {
                          new Set(
                            data.report.findings.map(
                              (f) => f.location.fileName,
                            ),
                          ).size
                        }{" "}
                        files
                      </>
                    )}
                  </span>
                  {data.report !== sample && (
                    <button
                      onClick={() => {
                        if (!replace()) return;
                        request.current++;
                        set({ name: "Sample report", report: sample });
                        document
                          .querySelector<HTMLButtonElement>(".import")
                          ?.focus();
                        reset((n) => n + 1);
                        fail("");
                      }}
                    >
                      {data.report === discoverySample
                        ? "Enforcement sample"
                        : "Restore sample"}
                    </button>
                  )}
                </div>
                {error && (
                  <p role="alert">{error} The previous report remains open.</p>
                )}
                {data.report.mode === "discovery" ? (
                  <DiscoveryList
                    dirty={dirty}
                    key={revision}
                    report={data.report}
                  />
                ) : (
                  <Explorer key={revision} report={data.report} />
                )}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
