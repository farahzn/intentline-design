import { SourceLink, Fix } from "./Repository";
import { serialize, restore } from "./session";
import { useEffect, useMemo, useRef, useState } from "react";
import { reviewPatterns, type Decision } from "@intentline/engine/review";
import type { Discovery } from "./main";

type Pattern = ReturnType<typeof reviewPatterns>[number];

type Draft = { note: string; token: string };
function ValuePreview({ value }: { value: string | undefined }) {
  return (
    <>
      {value && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value) && (
        <i className="chip" style={{ backgroundColor: value }} />
      )}
      {value && /^\d+(?:\.\d+)?px$/.test(value) && (
        <i
          className="length"
          style={{ width: Math.min(120, parseFloat(value)) }}
        />
      )}
    </>
  );
}
function Occurrence({
  report,
  index,
  pattern,
  saved,
  draft,
  edit,
  save,
}: {
  report: Discovery;
  index: number;
  pattern: Pattern;
  draft: Draft | undefined;
  edit: (value?: Draft) => void;
  saved: Decision | undefined;
  save: (index: number, d?: Decision) => void;
}) {
  const row = report.observations[index]!;
  const note = draft?.note ?? saved?.note ?? "";
  const token =
    draft?.token ?? (saved?.action === "propose" ? saved.token : "");
  const options = pattern.candidates.filter((c) => c.eligible);
  return (
    <fieldset className="occurrence">
      <legend>
        {row.location.fileName}:{row.location.line}:{row.location.column}
      </legend>
      <code>
        {row.selector} · {row.property}: {row.value}
      </code>
      <SourceLink location={row.location} />
      {saved?.action === "propose" &&
        options.some((c) => c.id === saved.token) && (
          <Fix
            location={row.location}
            key={saved.token}
            manual
            property={row.property}
            value={row.value}
            token={saved.token}
          />
        )}
      {row.context?.length ? <p>{row.context.join(" → ")}</p> : null}
      <p role="status">
        {saved
          ? "Recorded · " +
            saved.action +
            (saved.action === "propose" ? " " + saved.token : "") +
            " " +
            saved.note
          : "Unreviewed"}
      </p>
      <label>
        Rationale
        <input
          value={note}
          maxLength={500}
          placeholder="Required for exceptions and proposals"
          onChange={(e) => edit({ note: e.target.value, token })}
        />
      </label>
      <div className="actions">
        <button onClick={() => save(index, { action: "review", note })}>
          Flag for review
        </button>
        <button
          disabled={!note.trim()}
          onClick={() => save(index, { action: "exception", note })}
        >
          Record exception
        </button>
        {draft && <button onClick={() => edit()}>Discard draft</button>}
        {saved && <button onClick={() => save(index)}>Clear decision</button>}
      </div>
      {options.length > 0 ? (
        <>
          <label>
            Proposed token
            <select
              value={token}
              onChange={(e) => edit({ note, token: e.target.value })}
            >
              <option value="">Choose explicitly</option>
              {options.map((c) => (
                <option key={c.id}>{c.id}</option>
              ))}
            </select>
          </label>
          <p>
            Confirm the intended role before proposing a change. Record a
            proposal to copy the CSS. Enforcement would cover every matching
            selector and property in this file. Equal literals can still pass a
            value check.
          </p>
          <button
            disabled={!token || !note.trim()}
            onClick={() => save(index, { action: "propose", token, note })}
          >
            Propose expectation
          </button>
        </>
      ) : (
        <p>
          No compatible whole-value CSS candidate. Check the original design
          before replacing this value.
        </p>
      )}
    </fieldset>
  );
}

function Source({
  report,
  index,
  pattern,
  saved,
  draft,
  edit,
  save,
}: Parameters<typeof Occurrence>[0]) {
  const [open, toggle] = useState(false);
  const row = report.observations[index]!;
  return (
    <details className="file" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        {row.selector} · {row.location.fileName}:{row.location.line}:
        {row.location.column} · {saved?.action ?? "unreviewed"}
        {draft && " · Draft"}
      </summary>
      {open && (
        <Occurrence
          report={report}
          index={index}
          pattern={pattern}
          saved={saved}
          draft={draft}
          edit={edit}
          save={save}
        />
      )}
    </details>
  );
}

export function DiscoveryList({
  exceptions,
  report,
  dirty,
}: {
  report: Discovery;
  dirty: { current: boolean };
  exceptions?: (values: Set<number>) => void;
}) {
  const patterns = useMemo(() => reviewPatterns(report), [report]);
  const [query, search] = useState(""),
    [priority, filter] = useState("All"),
    [view, switchView] = useState("Patterns");
  const [decisions, record] = useState(new Map<number, Decision>());
  useEffect(() => {
    exceptions?.(
      new Set(
        [...decisions]
          .filter(([, d]) => d.action === "exception")
          .map(([i]) => i),
      ),
    );
  }, [decisions, exceptions]);
  const [drafts, setDrafts] = useState(new Map<number, Draft>());
  const [message, announce] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const change = useRef(0);
  useEffect(() => {
    dirty.current = !!(decisions.size || drafts.size);
    if (!dirty.current) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, decisions, drafts]);
  function edit(index: number, draft?: Draft) {
    change.current++;
    announce("");
    const next = new Map(drafts);
    if (draft) next.set(index, draft);
    else next.delete(index);
    setDrafts(next);
  }
  const [error, fail] = useState("");
  const [status, show] = useState("All");
  const decisionFilter = useRef<HTMLSelectElement>(null);
  function save(index: number, decision?: Decision) {
    const next = new Map(decisions);
    if (decision) next.set(index, decision);
    else next.delete(index);
    if (!decision || (status !== "All" && status !== decision.action))
      decisionFilter.current?.focus();
    edit(index);
    record(next);
    fail("");
  }
  async function resume(file: File) {
    const id = ++change.current;
    try {
      const next = await restore(report, file);
      if (id !== change.current) return;
      if (
        (decisions.size || drafts.size) &&
        !window.confirm("Replace decisions and drafts with this saved review?")
      )
        return;
      record(next);
      setDrafts(new Map());
      search("");
      show("All");
      filter("All");
      fail("");
      announce(
        "Restored " +
          next.size +
          (next.size === 1 ? " decision." : " decisions.") +
          " Verify the rationale before adoption.",
      );
    } catch {
      if (id === change.current)
        fail(
          "Review unchanged. Choose a valid Pass 12 review exported for this exact report.",
        );
    }
  }
  async function download() {
    try {
      const json = await serialize(report, decisions);
      fail("");
      const url = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "intentline-review.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Export failed");
    }
  }
  const rows = patterns.flatMap((pattern) => {
    if (priority !== "All" && priority !== pattern.priority) return [];
    const matches = pattern.indices.filter((i) => {
      const o = report.observations[i]!;
      return (
        (status === "All" ||
          (status === "draft" && drafts.has(i)) ||
          (decisions.get(i)?.action ?? "unreviewed") === status) &&
        [
          o.reason,
          o.selector,
          o.property,
          o.value,
          o.location.fileName,
          o.expectedRole,
          o.dependency?.source,
          o.dependency?.expression,
          ...(o.context ?? []),
          ...o.candidates,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    });
    return view === "Occurrences"
      ? matches.map((i) => ({ pattern, indices: [i] }))
      : matches.length
        ? [{ pattern, indices: matches }]
        : [];
  });
  return (
    <section className="detail review">
      <div className="between">
        <h2>Discovery observations</h2>
        <input
          ref={input}
          hidden
          type="file"
          id="resume"
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void resume(file);
          }}
        />
        <button onClick={() => input.current?.click()}>Restore review</button>
        <button
          className="export"
          disabled={!!drafts.size || !decisions.size}
          onClick={download}
        >
          Export review ({decisions.size})
        </button>
      </div>
      <button
        className="jump"
        disabled={!rows.length}
        onClick={() => {
          const target =
            document.querySelector<HTMLElement>(".pattern > summary");
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: "start" });
        }}
      >
        Jump to results
      </button>
      <p>
        Open a pattern, compare the evidence, then choose a source to review.
        Priority sets the review order. It does not measure severity or
        confidence. Export decisions before leaving this tab.
      </p>
      <p>
        {report.observations.length} observations · {patterns.length} patterns ·{" "}
        {report.summary.analyzed} of {report.summary.eligible} eligible analyzed
        · {report.summary.unsupported} unresolved · {report.tokens.length} token
        names
      </p>
      {report.diagnostics.map((d, i) => (
        <p key={i}>
          {d.fileName} · {d.reason}
        </p>
      ))}
      <label>
        <span>Search observations</span>
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Token, property, selector or file"
        />
      </label>
      <div className="actions">
        <label>
          View
          <select value={view} onChange={(e) => switchView(e.target.value)}>
            <option>Patterns</option>
            <option>Occurrences</option>
          </select>
        </label>
        <label>
          Priority
          <select value={priority} onChange={(e) => filter(e.target.value)}>
            {["All", "First", "Next", "Later"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Decision
          <select
            ref={decisionFilter}
            value={status}
            onChange={(e) => show(e.target.value)}
          >
            {[
              "All",
              "draft",
              "unreviewed",
              "review",
              "exception",
              "propose",
            ].map((s) => (
              <option key={s} value={s}>
                {{
                  review: "Flagged",
                  propose: "Proposed",
                  exception: "Exception",
                  draft: "Draft",
                  unreviewed: "Unreviewed",
                }[s] ?? s}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            search("");
            show("All");
            filter("All");
          }}
        >
          Reset filters
        </button>
      </div>
      {drafts.size > 0 && (
        <p role="status">
          {drafts.size} unfinished. Record or discard drafts before exporting.{" "}
          <button
            onClick={() => {
              search("");
              show("draft");
              filter("All");
            }}
          >
            Show drafts
          </button>
        </p>
      )}
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
      <p role="status">
        {rows.length} {view.toLowerCase()} shown · {decisions.size} decisions in
        report
      </p>
      {!rows.length && (
        <p className="empty">
          {report.observations.length
            ? "No results. Reset filters to see all observations."
            : "No observations in this report. Check the analyzed and unresolved counts above."}
        </p>
      )}
      {rows.map(({ pattern: p, indices }) => {
        const row = report.observations[indices[0]!]!;
        return (
          <details className="pattern" key={view + p.key + indices[0]}>
            <summary>
              {view === "Occurrences" && (
                <span>
                  {row.selector} · {row.location.fileName}:{row.location.line}:
                  {row.location.column} ·{" "}
                </span>
              )}
              <strong className="priority" data-tier={p.priority}>
                {p.priority}
              </strong>{" "}
              {row.property} <code>{row.value}</code>
              <ValuePreview value={row.value} /> ·{" "}
              {row.reason.replaceAll("-", " ")} · {indices.length} shown of{" "}
              {p.indices.length}
            </summary>
            <p>
              {row.level === "potential"
                ? "Potential inconsistency"
                : "Information"}{" "}
              · {p.reasons.join(" ")}
            </p>
            <p>
              {row.reason === "literal-token-match"
                ? "A fixed value may stop following the system when a token changes. Compare roles before replacing it."
                : row.reason === "literal-spacing" ||
                    row.reason === "literal-color"
                  ? "Consider a shared token if these uses should change together."
                  : "Check the definition and scope before deciding. Runtime styles may be unavailable."}
            </p>
            {row.dependency && (
              <div className="candidate">
                <strong>Documented dependency</strong> · {row.dependency.source}
                <p>
                  <code>{row.dependency.expression}</code> compared with the
                  literal {row.value}
                </p>
                {p.dependency?.map((d) => (
                  <p key={d.name}>
                    {d.name} · {d.expected ?? "Unknown"} · {d.status}
                  </p>
                ))}
                <p>
                  Verify the source. A scalar proposal cannot preserve this
                  expression.
                </p>
              </div>
            )}
            {p.candidates.length ? (
              <>
                <p>
                  Value candidates · {p.candidates.map((c) => c.id).join(", ")}
                </p>
                {p.candidates.map((c) => (
                  <div className="candidate" key={c.id}>
                    <code>
                      {c.id} {c.value}
                    </code>{" "}
                    · {c.status}
                    <ValuePreview value={c.value} />
                    {c.exact ? " · Exact value" : ""}
                    {c.role && " · Role " + c.role}
                    {row.expectedRole && " · Expected role " + row.expectedRole}
                    {!!c.changed.length &&
                      " · Changes in " + c.changed.join(", ")}
                    {!!c.unresolved.length &&
                      " · Unresolved in " + c.unresolved.join(", ")}
                  </div>
                ))}
                <p>
                  Equal values alone cannot establish intent. Partial matches
                  cover only a shorthand component.
                </p>
              </>
            ) : (
              <p>No candidate evidence.</p>
            )}
            {indices.map((i) => (
              <Source
                key={i}
                report={report}
                index={i}
                pattern={p}
                saved={decisions.get(i)}
                draft={drafts.get(i)}
                edit={(d) => {
                  if (!d) decisionFilter.current?.focus();
                  edit(i, d);
                }}
                save={save}
              />
            ))}
          </details>
        );
      })}
    </section>
  );
}
