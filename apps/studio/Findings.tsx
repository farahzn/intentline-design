import { useContext, useState, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { Live, Fix, SourceLink } from "./Repository";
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
  const live = useContext(Live);
  if (!live?.fixes.has(JSON.stringify([row.location, token])))
    return (
      <p>
        Inspect the token definition and surrounding CSS. Check priority, scope
        and theme values manually before replacing this declaration.
      </p>
    );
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
        <Fix
          location={row.location}
          manual
          property={row.property}
          value={row.value}
          token={token}
        />
      )}
    </>
  );
}
function Card({
  items,
  item,
  referenceIndex,
  peers,
  repeated,
  preview,
}: {
  items: Place[];
  item: Item | Row;
  referenceIndex?: number;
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
  const live = useContext(Live);
  const ref =
    referenceIndex === undefined
      ? undefined
      : live?.referenceReview?.comparisons[referenceIndex];
  const conflict =
    !confirmed && item.reason === "reference-definition-conflict";
  const dark = live?.themeContrasts?.[JSON.stringify(first)];
  const title = conflict
    ? "Different definitions of " + item.property
    : unknown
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
          label={
            conflict
              ? "Reference"
              : dark
                ? "Dark theme candidate"
                : confirmed
                  ? "Expected"
                  : unknown
                    ? "Definition"
                    : "Candidate"
          }
          text={
            ref?.value ??
            dark ??
            (confirmed
              ? item.expected
              : unknown
                ? "Not found in scope"
                : current)
          }
          token={token}
        />
      </div>
      <p>
        {conflict
          ? "These root definitions disagree. Check stylesheet order and whether the override is intentional before choosing a value."
          : ref
            ? "Multiple selectors use this fixed value. It matches " +
              ref.name +
              " in the selected reference. Confirm the intended role before changing it."
            : unknown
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
                      " selectors in this stylesheet use the same value for " +
                      property +
                      ". It matches " +
                      token +
                      ". Check whether they should change together."
                    : peers +
                      " other selectors use " +
                      token +
                      " for " +
                      property +
                      ". This fixed value may stop matching when the token changes. Verify the intended role."}
      </p>
      {ref?.line && live?.referenceReview && (
        <details>
          <summary>
            Reference · {live.referenceReview.path}:{ref.line}
          </summary>
          <SourceLink
            location={{
              fileName: live.referenceReview.path,
              line: ref.line,
              column: 1,
            }}
          />
        </details>
      )}
      {dark && (
        <p>
          The default color matches. In dark mode the token changes to {dark},
          while this literal stays fixed. Check contrast and intent in both
          themes.
        </p>
      )}
      {unknown && (
        <p>Inspect imports and the active theme before defining a new token.</p>
      )}
      {!unknown && !conflict && (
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
  const [filter, select] = useState("All");
  const [limit, expand] = useState(12);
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
  function category(item: Row | Item) {
    if ("ruleId" in item && item.ruleId === "invisible-drift")
      return "Semantic tokens";
    if (/^(?:font-|letter-spacing|line-height)/.test(item.property))
      return "Typography";
    if (/gap|padding|margin|radius/.test(item.property)) return "Spacing";
    if (/color|background|fill|stroke/.test(item.property)) return "Color";
    return "Other";
  }
  const categories: string[] = [
    ...new Set([
      ...confirmed.map((g) => category(g[0]!)),
      ...potential.map((g) => category(d.observations[g[0]!.index]!)),
    ]),
  ];
  const active = categories.includes(filter) ? filter : "All";
  const shown = confirmed.filter(
    (g) => active === "All" || category(g[0]!) === active,
  );
  const suggestions = potential.filter(
    (g) =>
      active === "All" || category(d.observations[g[0]!.index]!) === active,
  );
  const grid =
    shown.length + suggestions.length === 1 ? "cards single" : "cards";
  const unsupported = !d.summary.analyzed;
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
      {r.referenceReview && (
        <p>
          Reference · <code>{r.referenceReview.path}</code> ·{" "}
          {r.referenceReview.definitions} resolved tokens. Only explicit rules
          confirm violations.
        </p>
      )}
      {exceptions.size > 0 && (
        <p>
          Intentional exceptions · {exceptions.size} recorded in the Discovery
          report.
        </p>
      )}
      {partial && (
        <p className="warning">
          Partial analysis ·{" "}
          {r.skipped.some((s) => s.includes("limit"))
            ? "Scan limit reached. Choose a smaller folder."
            : "Some files or values couldn’t be checked."}{" "}
          <button onClick={report}>See limitations</button>
        </p>
      )}
      {!confirmed.length && !potential.length && (
        <div className="emptyResult">
          {unsupported && d.summary.eligible ? (
            "None of the eligible values could be evaluated. Check unsupported expressions and missing definitions in the Discovery report, or choose a folder with compiled CSS."
          ) : !r.system.recognized && r.system.unsupported ? (
            "Unsupported design-system format. Choose a folder with compiled CSS or supported tokens."
          ) : !r.system.recognized && !unsupported ? (
            "No recognizable design system detected. Include token definitions or inspect the discovery report."
          ) : unsupported ? (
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
      {!r.configured && r.system.recognized && !unsupported && (
        <p>Design-system evidence found. No explicit project rules.</p>
      )}
      {categories.length > 1 && (
        <div className="filters" role="group" aria-label="Filter findings">
          {["All", ...categories].map((name) => (
            <button
              key={name}
              onClick={() => {
                select(name);
                expand(12);
              }}
              aria-pressed={active === name}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {shown.length > 0 && (
        <>
          <h2>Confirmed · {shown.length}</h2>
          <div className={grid}>
            {shown.slice(0, limit).map((items, i) => (
              <Card
                key={active + i}
                item={items[0]!}
                items={items}
                preview={preview}
              />
            ))}
          </div>
        </>
      )}
      {suggestions.length > 0 && (
        <>
          <h2>Needs review · {suggestions.length}</h2>
          <div className={grid}>
            {suggestions.slice(0, limit).map((list) => {
              const items = list.map((l) => d.observations[l.index]!);
              return (
                <Card
                  key={list[0]!.index}
                  items={items}
                  item={items[0]!}
                  referenceIndex={list[0]!.index}
                  repeated={list[0]!.repeated}
                  peers={list[0]!.peers}
                  preview={preview}
                />
              );
            })}
          </div>
        </>
      )}
      {Math.max(shown.length, suggestions.length) > limit && (
        <button className="try" onClick={() => expand((n) => n + 12)}>
          Show more findings
        </button>
      )}
    </div>
  );
}
