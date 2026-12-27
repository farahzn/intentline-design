import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import {
  ArrowRight,
  GitBranch,
  FolderGit2,
  ExternalLink,
  Copy,
  ShieldCheck,
} from "lucide-react";
import { reviewPatterns } from "@intentline/engine/review";
import type { Location } from "@intentline/engine";
import type { Result } from "./analysis.worker";
import savedReport from "./showcase.json?raw";
import { permalink, ScanError, target, type Input } from "./github";

export const Live = createContext<Result | null>(null);

export function Entry({
  done,
  initial,
}: {
  initial: Input | null;
  done: (r: Result) => void;
}) {
  const [url, setUrl] = useState(initial?.url ?? ""),
    [scope, setScope] = useState(initial?.scope ?? ""),
    [reference, setReference] = useState(initial?.reference ?? ""),
    [branch, setBranch] = useState(initial?.branch ?? ""),
    [exclusions, exclude] = useState(initial?.exclusions ?? "");
  const [stage, progress] = useState(""),
    [error, fail] = useState(""),
    [invalidUrl, markInvalidUrl] = useState(false);
  const pending = useRef<Worker | null>(null);
  function stop() {
    pending.current?.terminate();
    pending.current = null;
    progress("");
  }
  useEffect(
    () => () => {
      pending.current?.terminate();
      pending.current = null;
    },
    [],
  );
  const [name, setName] = useState("");
  function run(demo = false) {
    fail("");
    try {
      if (!demo) target(url);
      setName(
        demo
          ? "Market · Synthetic demo"
          : url
              .trim()
              .replace(
                /^(?:https:\/\/)?(?:www\.)?github\.com\//i,
                "https://github.com/",
              ),
      );
      let checkpoint: Result | undefined;
      function recover(reason: string) {
        stop();
        if (!checkpoint) {
          fail(reason);
          return;
        }
        checkpoint.retry = { url, branch, scope, exclusions, reference };
        checkpoint.issues.unshift(reason);
        done(checkpoint);
      }
      const launched = performance.timeOrigin + performance.now();
      const worker = new Worker(
        new URL("./analysis.worker.ts", import.meta.url),
        { type: "module" },
      );
      pending.current = worker;
      progress(demo ? "Opening the sample project" : "Connecting to GitHub");
      const timeout = setTimeout(() => {
        if (pending.current === worker) {
          recover("Analysis timed out. Retry this scan.");
        }
      }, 110000);
      worker.onerror = () => {
        if (pending.current === worker) {
          clearTimeout(timeout);
          recover("Analysis worker stopped. Retry this scan or reload Studio.");
        }
      };
      worker.onmessage = ({ data }) => {
        if (pending.current !== worker) return;
        if (data.checkpoint) {
          checkpoint = data.checkpoint;
          return;
        }
        if (data.stage) {
          progress(data.stage);
          return;
        }
        clearTimeout(timeout);
        stop();
        if (data.result) done(data.result);
        else recover(data.error);
      };
      worker.postMessage({
        url,
        branch,
        exclusions,
        scope,
        reference,
        demo,
        launched,
      });
    } catch (e) {
      markInvalidUrl(e instanceof ScanError);
      stop();
      fail(e instanceof Error ? e.message : "Unable to start analysis.");
    }
  }
  if (stage)
    return (
      <div className="landing scanning">
        <div className="scanner" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <h1>Analyzing</h1>
        <small>{name}</small>
        <p role="status">{stage}</p>
        <button
          autoFocus
          className="try"
          onClick={() => {
            stop();
            fail("Analysis canceled. Your settings are ready to retry.");
          }}
        >
          Cancel
        </button>
      </div>
    );
  return (
    <div className="landing">
      <h1>
        Find design inconsistencies<span>.</span>
      </h1>
      <p>Compare styles, trace the source and preview a fix.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending.current) run();
        }}
      >
        <strong>Public GitHub repository</strong>
        <div className="urlbar">
          <label>
            <GitBranch size={18} />
            <input
              aria-label="Public GitHub repository"
              aria-invalid={invalidUrl || undefined}
              placeholder="github.com/owner/repo"
              value={url}
              onChange={(e) => {
                setName("");
                markInvalidUrl(false);
                setUrl(e.target.value);
              }}

              required
              maxLength={256}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button
            className="import"
            type="submit"
            aria-label="Analyze repository"
          >
            Analyze <ArrowRight size={17} />
          </button>
        </div>
        <details>
          <summary>
            <FolderGit2 size={15} /> Design reference, branch, scope and
            exclusions
          </summary>
          <label>
            <span>
              Design-system reference <small>(optional)</small>
            </span>
            <input
              maxLength={1024}
              value={reference}
              placeholder="src/tokens.css or GitHub file URL"
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <p>
            Leave blank for automatic discovery. Choose CSS or token JSON from
            the same repository and revision.
          </p>
          <label>
            Folder
            <input
              value={scope}
              placeholder="All folders"
              maxLength={512}
              onChange={(e) => setScope(e.target.value)}
            />
          </label>
          <label>
            Branch
            <input
              placeholder="Repository default"
              value={branch}

              maxLength={200}
              onChange={(e) => setBranch(e.target.value)}
            />
          </label>
          <label>
            Exclude paths
            <input
              placeholder="docs, src/old.css"
              maxLength={512}
              value={exclusions}

              onChange={(e) => exclude(e.target.value)}
            />
          </label>
          <p>
            Separate exclusions with commas. Use file or folder paths relative
            to the repository root.
          </p>
        </details>

        {error && (
          <div role="alert">
            <strong>
              {/too large|exceeds|limit reached|excessive/i.test(error) &&
              !error.includes("GitHub’s")
                ? "Scan size limit"
                : /connection|reached|denied|request failed|unavailable/i.test(
                      error,
                    )
                  ? "GitHub access"
                  : ""}
            </strong>{" "}
            {error}
            <button
              type="button"
              onClick={() => run(name === "Market · Synthetic demo")}
            >
              Retry
            </button>
          </div>
        )}
        <div className="privacy">
          <ShieldCheck size={18} />{" "}
          <span>
            Scans public code in your browser. No sign-in or repository changes.
          </span>
        </div>
      </form>
      <div className="examples">
        {location.hash === "#synthetic-test" && (
          <button onClick={() => run(true)}>Explore synthetic demo</button>
        )}
        <button
          className="demo"
          onClick={() => {
            const saved = JSON.parse(savedReport);
            done({
              ...saved,
              excerpts: new Map(saved.excerpts),
              fixes: new Map(saved.fixes),
            });
          }}
        >
          Explore real example <ArrowRight size={16} />
        </button>
        <details className="examplesMenu">
          <summary>Public examples</summary>
          {[
            "farahzn/recruiter-intelligence-workspace",
            "argyleink/open-props",
            "kognise/water.css",
          ].map((repo) => (
            <button
              key={repo}
              onClick={(e) => {
                e.currentTarget.closest("details")?.removeAttribute("open");
                setName("");
                markInvalidUrl(false);
                setUrl("https://github.com/" + repo);
                setScope("");
                setBranch("");
                exclude("");
                fail("");
                document
                  .querySelector<HTMLInputElement>(".urlbar input")
                  ?.focus();
              }}
            >
              {repo}
            </button>
          ))}
        </details>
      </div>
    </div>
  );
}

export function Overview({
  result: r,
  tab,
  choose,
}: {
  result: Result;
  tab: string;
  choose: (s: string) => void;
}) {
  const [inventory, showInventory] = useState(false);
  const d = r.discovery;
  const patterns = useMemo(() => reviewPatterns(d), [d]);
  const potential = r.counts.potential;
  const problems = [
    ...r.issues,
    ...d.diagnostics.map((v) => v.fileName + " · " + v.reason),
  ];
  const { colors, lengths } = r.tokenKinds;
  const files = d.files.filter(
    (f) =>
      !d.diagnostics.some(
        (v) => v.fileName === f.fileName && v.reason.startsWith("invalid-"),
      ),
  );
  const repeated = patterns.filter((p) => p.indices.length > 1);
  return (
    <section className="overview">
      <div className="between">
        <strong>
          {problems.length || d.summary.unsupported
            ? "Partial analysis"
            : !d.files.length
              ? "No supported files in scope"
              : "Analysis finished"}
        </strong>
        <span>
          {r.saved ? (
            "Saved analysis"
          ) : (
            <>
              {r.requests} API requests · {r.metrics.transfer?.rawRequests ?? 0}{" "}
              raw reads · {r.metrics.transfer?.blobReads ?? 0} blob reads ·{" "}
              {(r.elapsed / 1000).toFixed(1)} s
            </>
          )}
        </span>
      </div>
      <p>
        <GitBranch size={14} /> {r.branch} · <code>{r.commit}</code>
      </p>
      <p>
        {r.system.recognized
          ? "Design-system evidence found"
          : "No supported system identified"}{" "}
        · {r.system.aliases} aliases · {r.system.themesDetected} theme or
        conditional rules · {r.imports.length} imports · {r.system.json.length}{" "}
        JSON tokens
      </p>
      {!!r.metrics.transfer?.events?.length && (
        <details>
          <summary>Retrieval diagnostics</summary>
          {r.metrics.transfer.events.map((event, i) => (
            <p key={i}>{event}</p>
          ))}
        </details>
      )}
      {r.metrics.transfer?.selected != null && (
        <p>
          {r.metrics.transfer.retrieved} / {r.metrics.transfer.selected}{" "}
          selected files retrieved, including any project configuration.
        </p>
      )}
      {r.metrics.transfer?.budget.remaining != null && (
        <p>
          GitHub reports {r.metrics.transfer.budget.remaining} API requests
          remaining
          {r.metrics.transfer.budget.reset
            ? " · resets " +
              new Date(
                r.metrics.transfer.budget.reset * 1000,
              ).toLocaleTimeString()
            : ""}
        </p>
      )}
      {r.system.json.length > 0 && (
        <details>
          <summary>JSON token inventory</summary>
          {r.system.json.map((t, i) => (
            <div key={i}>
              {t.file} · {t.name} · {t.value}
            </div>
          ))}
        </details>
      )}
      <div className="numbers">
        {[
          [files.length + " / " + r.discovered, "Files parsed / discovered"],
          [
            d.summary.analyzed + " / " + d.summary.eligible,
            "Analyzed / eligible declarations",
          ],
          [r.enforcement.findings.length, "Confirmed findings"],
          [potential, "Discovery candidates"],
          [repeated.length, "Repeated patterns"],
          [
            patterns.filter((p) => p.priority === "First").length,
            "First priority",
          ],
        ].map(([n, title]) => (
          <div key={title}>
            <b>{n}</b>
            {title}
          </div>
        ))}
      </div>
      <p>
        Discovery candidates include unresolved references. Only findings with
        stronger evidence appear in the primary view.
      </p>
      <p>
        {d.summary.declarations} declarations · {d.summary.unsupported}{" "}
        unresolved · {r.total - potential} informational observations ·{" "}
        {r.ignored} excluded files. Counts cover retrieved files. Pattern counts
        use the displayed observations. Unresolved declarations can also have
        observations.
      </p>
      {r.total === 0 && (
        <p className="warning">
          {!files.length
            ? "This branch has no parsed CSS or static style files. Check the branch and exclusions."
            : "No discovery observations in the supported declarations. This does not establish full compliance."}
        </p>
      )}
      <p>
        {d.tokens.length
          ? d.tokens.length +
            " custom properties · " +
            colors +
            " hex colors · " +
            lengths +
            " lengths."
          : "No CSS token definitions found in scope. Review repeated literals as opportunities for shared tokens."}{" "}
        {r.configured
          ? r.saved
            ? "Historical check based on the upstream correction."
            : r.enforcement.matched +
              " matching checks from intentline.json. Baselines and blocking policies remain CLI-only."
          : "No usable root intentline.json. Design intent is unverified."}
      </p>
      {problems.length > 0 && (
        <details className="warning">
          <summary>{problems.length} skipped or unresolved items</summary>
          {problems.slice(0, 40).map((text, i) => (
            <div key={i}>{text}</div>
          ))}
          {problems.length > 40 && "Showing the first 40. Narrow the scan."}
        </details>
      )}
      <details>
        <summary>Scope and limitations</summary>
        <p>
          Static declarations only. No rendered components, cascade, arbitrary
          TypeScript, utilities or runtime styles. Candidate lists show up to 12
          tokens. Missing references can come from excluded files. Files in
          dependencies, build output, hidden folders, vendor, minified CSS and
          declaration files are excluded.
        </p>
        {d.files.map((f) => (
          <div key={f.fileName}>
            <code>{f.fileName}</code> · {f.analyzed} analyzed, {f.unsupported}{" "}
            unresolved
          </div>
        ))}
      </details>
      {r.total > 0 && (
        <p>
          Open a pattern and a file to compare values and view source. For
          eligible CSS, verify the token role, enter a rationale and propose the
          token to copy a change. Previews compare values only.
        </p>
      )}
      <details onToggle={(e) => showInventory(e.currentTarget.open)}>
        <summary>Token inventory · {d.tokens.length}</summary>
        {inventory &&
          d.tokens.map((t) => (
            <div key={t.name}>
              <code>{t.name}</code> · {"value" in t ? t.value : t.reason}{" "}
              <SourceLink location={t.location} />
            </div>
          ))}
      </details>
      {!r.commit && (
        <p>
          The demo uses the correct spacing in .total and .panel. The partner
          logo keeps its approved custom color.
        </p>
      )}
      <div className="examples">
        <button
          onClick={() => {
            const { excerpts, fixes, ...data } = r;
            const link = document.createElement("a");
            link.href = URL.createObjectURL(
              new Blob(
                [
                  JSON.stringify({
                    ...data,
                    mode: "repository-analysis",
                    limitations: [
                      "Static CSS and limited static TS/TSX only",
                      "No cascade or runtime evaluation",
                      "Review may be clipped to 1000 observations",
                    ],
                  }),
                ],
                { type: "application/json" },
              ),
            );
            link.download = "intentline-report.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          }}
        >
          Export report
        </button>
        <button
          aria-pressed={tab === "review"}
          onClick={() => choose("review")}
        >
          Discovery review · {r.total}
        </button>
        <button
          aria-pressed={tab === "checks"}
          onClick={() => choose("checks")}
        >
          Inconsistency explorer · {r.enforcement.findings.length}
        </button>
      </div>
    </section>
  );
}

export function SourceLink({ location }: { location: Location }) {
  const r = useContext(Live);
  if (!r) return null;
  const excerpt = r.excerpts.get(JSON.stringify(location));
  return (
    <div className="origin">
      {excerpt !== undefined && <pre>{excerpt}</pre>}
      {r.commit && (
        <a
          href={permalink(r.repo, r.commit, location.fileName, location.line)}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          View source on GitHub <ExternalLink size={14} />
        </a>
      )}
    </div>
  );
}

export function Fix({
  location,
  property,
  value,
  token,
  manual = false,
}: {
  location: Location;
  property: string;
  value: string;
  token: string;
  manual?: boolean;
}) {
  const [message, set] = useState("");
  const live = useContext(Live);
  const verified = live?.fixes.get(JSON.stringify([location, token]));
  if (live && !verified)
    return (
      <p>
        Check the declaration, token definition, scope and theme mappings in
        source. A safe replacement could not be verified.
      </p>
    );
  if (
    !/^--[a-zA-Z_][\w-]*$/.test(token) ||
    !/^[-a-zA-Z][\w-]*$/.test(property) ||
    property === token
  )
    return null;
  const text = verified?.after ?? property + ": var(" + token + ");";
  return (
    <div className="correction">
      <strong>How to fix</strong>
      <ol>
        <li>
          Open {location.fileName} at line {location.line}.{" "}
          {manual ? "Confirm the role and scope." : "Check the token scope."}
        </li>
        <li>Replace just this declaration. Keep any priority flag.</li>
        <li>Check each theme and rescan the updated branch.</li>
      </ol>
      {!live && (
        <p>
          Report values only. Confirm the original formatting and available
          tokens in source.
        </p>
      )}
      <b>Replace</b>
      <pre>{verified?.before ?? property + ": " + value + ";"}</pre>
      <b>With</b>
      <pre>{text}</pre>
      {verified?.diff && (
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([verified.diff!], { type: "text/plain" }),
            );
            a.download = "intentline-" + live?.commit.slice(0, 8) + ".patch";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          Download patch
        </button>
      )}
      {live?.commit && (
        <a
          href={permalink(
            live.repo,
            live.commit,
            location.fileName,
            location.line,
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          View source
        </a>
      )}
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
          } catch {
            set("Select and copy the replacement manually.");
          }
        }}
      >
        <Copy size={15} />
        Copy fix
      </button>
      <span role="status">{message}</span>
    </div>
  );
}
