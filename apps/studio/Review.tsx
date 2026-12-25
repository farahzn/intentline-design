import { useMemo, useRef, useState } from "react";
import {
  reviewPatterns,
  exportReview,
  type Decision,
} from "@intentline/engine/review";
import type { Discovery } from "./main";

type Pattern = ReturnType<typeof reviewPatterns>[number];

function Occurrence({
  report,
  index,
  pattern,
  saved,
  save,
}: {
  report: Discovery;
  index: number;
  pattern: Pattern;
  saved: Decision | undefined;
  save: (index: number, d?: Decision) => void;
}) {
  const row = report.observations[index]!;
  const [note, setNote] = useState(saved?.note ?? "");
  const [token, choose] = useState(
    saved?.action === "propose" ? saved.token : "",
  );
  const options = pattern.candidates.filter((c) => c.eligible);
  return (
    <fieldset className="occurrence">
      <legend>
        {row.location.fileName}:{row.location.line}:{row.location.column}
      </legend>
      <code>
        {row.selector} · {row.property}: {row.value}
      </code>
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
          onChange={(e) => setNote(e.target.value)}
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
        {saved && <button onClick={() => save(index)}>Clear decision</button>}
      </div>
      {options.length > 0 ? (
        <>
          <label>
            Proposed token
            <select value={token} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose explicitly</option>
              {options.map((c) => (
                <option key={c.id}>{c.id}</option>
              ))}
            </select>
          </label>
          <p>
            Enforcement would cover every matching selector and property in this
            file. Equal literals can still pass a value check.
          </p>
          <button
            disabled={!token || !note.trim()}
            onClick={() => save(index, { action: "propose", token, note })}
          >
            Propose expectation
          </button>
        </>
      ) : (
        <p>No compatible whole-value CSS candidate for a proposal.</p>
      )}
    </fieldset>
  );
}

function Source({
  report,
  index,
  pattern,
  saved,
  save,
}: Parameters<typeof Occurrence>[0]) {
  const [open, toggle] = useState(false);
  const row = report.observations[index]!;
  return (
    <details className="file" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        {row.selector} · {row.location.fileName}:{row.location.line}:
        {row.location.column} · {saved?.action ?? "unreviewed"}
      </summary>
      {open && (
        <Occurrence
          report={report}
          index={index}
          pattern={pattern}
          saved={saved}
          save={save}
        />
      )}
    </details>
  );
}

export function DiscoveryList({ report }: { report: Discovery }) {
  const patterns = useMemo(() => reviewPatterns(report), [report]);
  const [query, search] = useState(""),
    [priority, filter] = useState("All"),
    [view, switchView] = useState("Patterns");
  const [decisions, record] = useState(new Map<number, Decision>());
  const [error, fail] = useState("");
  const [status, show] = useState("All");
  const decisionFilter = useRef<HTMLSelectElement>(null);
  function save(index: number, decision?: Decision) {
    const next = new Map(decisions);
    if (decision) next.set(index, decision);
    else next.delete(index);
    if (!decision || (status !== "All" && status !== decision.action))
      decisionFilter.current?.focus();
    record(next);
    fail("");
  }
  function download() {
    try {
      const json = JSON.stringify(exportReview(report, decisions), null, 2);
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
          (decisions.get(i)?.action ?? "unreviewed") === status) &&
        [
          o.reason,
          o.selector,
          o.property,
          o.value,
          o.location.fileName,
          o.expectedRole,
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
        <button disabled={!decisions.size} onClick={download}>
          Export review ({decisions.size})
        </button>
      </div>
      <p>
        Advisory only. Review priority reflects evidence, not violation severity
        or fix confidence. Expand a pattern to compare candidates and record one
        decision per occurrence. Export before replacing this report or
        reloading.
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
        Search observations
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
          <select ref={decisionFilter} value={status} onChange={(e) => show(e.target.value)}>
            {["All", "unreviewed", "review", "exception", "propose"].map(
              (s) => (
                <option key={s}>{s}</option>
              ),
            )}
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
      {error && <p role="alert">{error}</p>}
      <p role="status">
        {rows.length} {view.toLowerCase()} shown · {decisions.size} decisions in
        report
      </p>
      {rows.map(({ pattern: p, indices }) => {
        const row = report.observations[indices[0]!]!;
        return (
          <details className="pattern" key={view + p.key + indices[0]}>
            <summary>
              {view === "Occurrences" && (
                <span>{row.selector} · {row.location.fileName}:{row.location.line}:{row.location.column} · </span>
              )}
              <strong>{p.priority}</strong> · {row.property}{" "}
              <code>{row.value}</code> · {row.reason.replaceAll("-", " ")} · {indices.length} shown
              of {p.indices.length}
            </summary>
            <p>
              {row.level === "potential"
                ? "Potential inconsistency"
                : "Information"}{" "}
              · {p.reasons.join(" ")}
            </p>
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
                save={save}
              />
            ))}
          </details>
        );
      })}
    </section>
  );
}
