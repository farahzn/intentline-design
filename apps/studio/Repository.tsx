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
import { permalink, target } from "./github";

export const Live = createContext<Result | null>(null);

export function Entry({
  done,
  sample,
}: {
  done: (r: Result) => void;
  sample: (discovery: boolean) => void;
}) {
  const [url, setUrl] = useState(""),
    [branch, setBranch] = useState(""),
    [exclusions, exclude] = useState("");
  const [stage, progress] = useState(""),
    [error, fail] = useState("");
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
      setName(demo ? "Market · Synthetic demo" : target(url).repo);
      const worker = new Worker(
        new URL("./analysis.worker.ts", import.meta.url),
        { type: "module" },
      );
      pending.current = worker;
      progress(demo ? "Opening the sample project" : "Connecting to GitHub");
      const timeout = setTimeout(() => {
        if (pending.current === worker) {
          stop();
          fail("Analysis exceeded 60 seconds. Exclude folders and retry.");
        }
      }, 60000);
      worker.onerror = () => {
        if (pending.current === worker) {
          clearTimeout(timeout);
          stop();
          fail(
            "The analysis worker stopped. Try a smaller scope or reload Studio.",
          );
        }
      };
      worker.onmessage = ({ data }) => {
        if (pending.current !== worker) return;
        if (data.stage) {
          progress(data.stage);
          return;
        }
        clearTimeout(timeout);
        stop();
        if (data.result) done(data.result);
        else fail(data.error);
      };
      worker.postMessage({ url, branch, exclusions, demo });
    } catch (e) {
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
        <h1>Analyzing {name}</h1>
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
      <div className="eyebrow">
        <FolderGit2 size={17} /> Repository analysis
      </div>
      <h1>Find design inconsistencies.</h1>
      <p>
        Compare colors, spacing and token choices. See what needs attention and
        jump straight to the code.
      </p>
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
              placeholder="https://github.com/owner/project"
              value={url}
              onChange={(e) => {
                setName("");
                setUrl(e.target.value);
              }}

              required
              maxLength={256}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button className="import" type="submit">
            Analyze repository <ArrowRight size={17} />
          </button>
        </div>
        <div className="exampleUrl">
          <button
            type="button"

            onClick={() => {
              setName("");
              setUrl("https://github.com/kevquirk/simple.css");
              setBranch("");
              exclude("");
              fail("");
              document
                .querySelector<HTMLInputElement>(".urlbar input")
                ?.focus();
            }}
          >
            Use a public example
          </button>
        </div>
        <details>
          <summary>Branch and exclusions</summary>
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
              placeholder="docs, examples, src/old.css"
              maxLength={512}
              value={exclusions}

              onChange={(e) => exclude(e.target.value)}
            />
          </label>
          <p>
            Enter a branch name and optional comma-separated file or folder
            paths from the repository root.
          </p>
        </details>

        {error && (
          <div role="alert">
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
            Public CSS and static TS/TSX styles only. Your browser contacts
            GitHub directly. No sign-in.
          </span>
        </div>
      </form>
      <div className="examples">
        <button className="demo" onClick={() => run(true)}>
          Explore synthetic demo <ArrowRight size={16} />
        </button>
        <button onClick={() => sample(false)}>Enforcement sample</button>
        <button onClick={() => sample(true)}>Discovery sample</button>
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
          {problems.length
            ? "Partial analysis"
            : !d.files.length
              ? "No supported files in scope"
              : "Analysis finished"}
        </strong>
        <span>
          {r.requests} requests · {(r.elapsed / 1000).toFixed(1)} s
        </span>
      </div>
      <p>
        <GitBranch size={14} /> {r.branch} · <code>{r.commit}</code>
      </p>
      <div className="numbers">
        {[
          [files.length + " / " + r.discovered, "Files parsed / discovered"],
          [
            d.summary.analyzed + " / " + d.summary.eligible,
            "Analyzed / eligible declarations",
          ],
          [r.enforcement.findings.length, "Confirmed findings"],
          [potential, "Potential inconsistencies"],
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
          ? r.enforcement.matched +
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
            const { excerpts, ...data } = r;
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
  property,
  value,
  token,
  manual = false,
}: {
  property: string;
  value: string;
  token: string;
  manual?: boolean;
}) {
  const [message, set] = useState("");
  if (
    !/^--[a-zA-Z_][\w-]*$/.test(token) ||
    !/^[-a-zA-Z][\w-]*$/.test(property) ||
    property === token
  )
    return null;
  const text = property + ": var(" + token + ");";
  return (
    <div className="correction">
      <strong>
        {manual ? "Your proposed change" : "Suggested correction"}
      </strong>
      <p>
        {manual
          ? "Verify the token’s role and theme behavior. This draft uses your selection."
          : "Check the token’s scope before applying this change."}{" "}
        Preserve any existing !important flag.
      </p>
      <pre>
        {property}: {value};{"\n"}→ {text}
      </pre>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
          } catch {
            set("Select and copy the second declaration manually.");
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
