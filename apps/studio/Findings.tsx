import { useState, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { Fix, SourceLink } from "./Repository";
import type { Result } from "./analysis.worker";
type Item = Result["enforcement"]["findings"][number] & { setting?: string };
type Row = Result["discovery"]["observations"][number];
type Place = Pick<Row, "selector" | "location">;
function group<T>(items: T[], key: (item: T) => unknown) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const id = JSON.stringify(key(item));
    const list = groups.get(id) ?? [];
    list.push(item);
    groups.set(id, list);
  }
  return [...groups.values()];
}
function Value({
  label,
  text,
  token,
}: {
  label: string;
  text: string;
  token?: string | undefined;
}) {
  const hex = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(text);
  return (
    <div>
      <small>{label}</small>
      {hex ? (
        <div className="paint" style={{ backgroundColor: text }} />
      ) : /^\d+(?:\.\d+)?px$/.test(text) ? (
        <div className="measure">
          <i style={{ width: Math.min(parseFloat(text), 120) }} />
        </div>
      ) : null}
      <code>{text}</code>
      {token && <code>{token}</code>}
    </div>
  );
}
function Places({ places }: { places: Place[] }) {
  return (
    <details>
      <summary>
        View source · {places.length}{" "}
        {places.length === 1 ? "location" : "locations"}
      </summary>
      {places.map(({ location: l, selector }, i) => (
        <div className="place" key={i}>
          <code>
            {selector} · {l.fileName}:{l.line}:{l.column}
          </code>
          <SourceLink location={l} />
        </div>
      ))}
    </details>
  );
}
function Proposal({ row, token }: { row: Row; token: string }) {
  const [approved, approve] = useState(false);
  return (
    <>
      <p>
        Confirm this token is in scope and should control this value in every
        theme.
      </p>
      <label>
        <input
          type="checkbox"
          checked={approved}
          onChange={(e) => approve(e.target.checked)}
        />
        I verified the intended role and themes
      </label>
      {approved && (
        <Fix manual property={row.property} value={row.value} token={token} />
      )}
    </>
  );
}
function Card({
  items,
  item,
  peers,
  repeated,
  preview,
}: {
  items: Place[];
  item: Item | Row;
  peers?: number;
  repeated?: boolean;
  preview: (item: Item) => ReactNode;
}) {
  const confirmed = "ruleId" in item;
  const property = item.property.replaceAll("-", " ");
  const unknown = !confirmed && item.reason === "unknown-reference";
  const role = confirmed && item.ruleId === "invisible-drift";
  const token = confirmed ? item.token : item.candidates[0];
  const current = confirmed
    ? (item.observedValue ?? item.observed)
    : item.value;
  const first = item.location;
  const title = unknown
    ? "Unresolved " + property + " token"
    : role
      ? "Wrong token role for " + property
      : confirmed
        ? "Unexpected " + property
        : "Fixed " + property + " may bypass a token";
  return (
    <article className="finding">
      <div className="eyebrow">
        {confirmed ? "Confirmed" : "Needs review"}{" "}
        {confirmed && item.setting && " · " + item.setting}
      </div>
      <h3>{title}</h3>
      <code>
        {item.selector} · {first.fileName}:{first.line}:{first.column}
        {items.length > 1 && " + " + (items.length - 1) + " more"}
      </code>
      {item.context?.length ? <p>{item.context.join(" → ")}</p> : null}
      <div className="compare">
        <Value
          label="Current"
          text={current}
          token={confirmed ? item.observedToken : undefined}
        />
        <ArrowRight aria-hidden="true" size={18} />
        <Value
          label={confirmed ? "Expected" : unknown ? "Definition" : "Candidate"}
          text={
            confirmed ? item.expected : unknown ? "Not found in scope" : current
          }
          token={token}
        />
      </div>
      <p>
        {unknown
          ? "This property may lose its value. Check imports, runtime definitions and spelling before changing the reference."
          : role
            ? "This uses the " +
              item.observedRole +
              " role where the design expects " +
              item.expectedRole +
              ". The values match now but may diverge across themes."
            : confirmed
              ? "The project specifies " +
                token +
                " for this property. Review the visual change before replacing the current value."
              : repeated
                ? peers +
                  " selectors in this stylesheet repeat the same " +
                  property +
                  " color. It matches " +
                  token +
                  ". Check whether they should change together."
                : peers +
                  " other selectors use " +
                  token +
                  " for " +
                  property +
                  ". This fixed value may stop matching when the token changes. Verify the intended role."}
      </p>
      {!unknown && (
        <details>
          <summary>Preview fix</summary>
          {confirmed
            ? preview(item)
            : token && <Proposal row={item} token={token} />}
        </details>
      )}
      <Places places={items} />
    </article>
  );
}
export function Findings({
  result: r,
  preview,
  report,
  exceptions,
}: {
  result: Result;
  exceptions: Set<number>;
  preview: (item: Item) => ReactNode;
  report: () => void;
}) {
  const d = r.discovery;
  const confirmed = group<Item>(
    r.enforcement.findings,
    ({ selector, location, ...values }) => values,
  );
  const covered = new Set(
    r.enforcement.findings.map((f) => JSON.stringify(f.location)),
  );
  const potential = group(
    r.leads.filter(
      (l) =>
        !exceptions.has(l.index) &&
        !covered.has(JSON.stringify(d.observations[l.index]!.location)),
    ),
    (l) => {
      const { selector, location, ...values } = d.observations[l.index]!;
      return [
        l.repeated ? location.fileName : selector,
        l.repeated,
        l.peers,
        values,
      ];
    },
  );
  const unsupported = !d.summary.eligible;
  const partial =
    r.issues.length + d.diagnostics.length + d.summary.unsupported > 0;
  return (
    <div className="results">
      <div className="between">
        <h2>
          {confirmed.length || potential.length
            ? "Design inconsistencies"
            : unsupported
              ? "No supported styles to compare"
              : "Scan results"}
        </h2>
        <button className="try" onClick={report}>
          <FileText size={17} />
          Discovery report
        </button>
      </div>
      {partial && (
        <p className="warning">
          Partial analysis · Some files or values couldn’t be checked.{" "}
          <button onClick={report}>See limitations</button>
        </p>
      )}
      {!confirmed.length && !potential.length && (
        <div className="emptyResult">
          {unsupported ? (
            "Check the branch and exclusions. This scan needs CSS or supported static styles."
          ) : exceptions.size ? (
            "No outstanding inconsistencies in this review."
          ) : partial ? (
            "No actionable inconsistencies found in the styles we could check."
          ) : (
            <>
              <CheckCircle2 size={30} />
              No design inconsistencies detected within the analyzed files.
            </>
          )}
        </div>
      )}
      {!r.configured && !unsupported && (
        <p>
          Only evidence from the scanned styles is available. Project
          expectations were unavailable.
        </p>
      )}
      {confirmed.length > 0 && (
        <>
          <h2>Confirmed · {confirmed.length}</h2>
          <div className="cards">
            {confirmed.map((items, i) => (
              <Card key={i} item={items[0]!} items={items} preview={preview} />
            ))}
          </div>
        </>
      )}
      {potential.length > 0 && (
        <>
          <h2>Needs review · {potential.length}</h2>
          <div className="cards">
            {potential.map((list) => {
              const items = list.map((l) => d.observations[l.index]!);
              return (
                <Card
                  key={list[0]!.index}
                  items={items}
                  item={items[0]!}
                  repeated={list[0]!.repeated}
                  peers={list[0]!.peers}
                  preview={preview}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
