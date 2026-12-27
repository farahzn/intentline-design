import { parse } from "postcss";
import { z } from "zod";

export type Input = {
  url: string;
  branch: string;
  exclusions: string;
  scope?: string;
  reference?: string;
};
export type Progress = (stage: string, requests: number) => void;
const sha = z.string().regex(/^[a-f0-9]{40}$/);
const pathOK = (s: string) =>
  s.length <= 512 &&
  !/[\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s) &&
  s.split("/").every((p) => p && p !== "." && p !== "..");
const entry = z.object({
  type: z.string(),
  mode: z.string(),
  sha,
  path: z.string(),
  size: z.number().int().nonnegative().optional(),
});
// Normalize copied GitHub links without following redirects or forwarding query data.
export function target(input: string) {
  const url = input
    .trim()
    .replace(/^(?:https:\/\/)?(?:www\.)?github\.com\//i, "https://github.com/")
    .replace(/(?:\?tab=readme-ov-file)?(?:#[\w-]+)?$/, "");
  const match = /^(https:\/\/github\.com\/[^/]+\/[^/]+)\/tree\/(.*)$/i.exec(
    url,
  );
  const base = match?.[1] ?? url;
  const repo = repository(base);
  let branch = "";
  if (match) {
    try {
      branch = decodeURIComponent(match[2]!.replace(/\/$/, ""));
    } catch {
      throw new ScanError("Invalid branch encoding.");
    }
    if (!pathOK(branch) || /[~^:?*\s\[]/.test(branch) || branch.includes(".."))
      throw new ScanError("Enter a valid branch name.");
  }
  return { repo, branch };
}
export function repository(url: string) {
  const m =
    /^https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,100})\/?$/i.exec(
      url.trim(),
    );
  const name = m?.[2]?.replace(/\.git$/i, "");
  if (!m || !name || /\.git$/i.test(name) || !pathOK(name))
    throw new ScanError(
      "Paste a repository URL like https://github.com/owner/project without a branch or query.",
    );
  return m[1] + "/" + name;
}
export function permalink(
  repo: string,
  commit: string,
  file: string,
  line: number,
) {
  if (
    repository("https://github.com/" + repo) !== repo ||
    !sha.safeParse(commit).success ||
    !pathOK(file) ||
    !Number.isSafeInteger(line) ||
    line < 1
  )
    throw Error("Invalid source location");
  return (
    "https://github.com/" +
    repo +
    "/blob/" +
    commit +
    "/" +
    file.split("/").map(encodeURIComponent).join("/") +
    "#L" +
    line
  );
}
export class ScanError extends Error {}
class RateLimit extends ScanError {}
class TransportError extends ScanError {}
const fileLimit = 32;
const smallScope = 6;

// Only resolve against the validated tree. Never fetch the URL a visitor pastes.
export function referencePath(
  input: string,
  repo: string,
  branch: string,
  commit: string,
) {
  let path = input.trim();
  if (!path) return "";
  const invalid = () =>
    new ScanError(
      "Use a CSS or token JSON path in this repository, or its GitHub URL at the selected branch or commit.",
    );
  if (path.includes("://")) {
    const m =
      /^https:\/\/(?:github\.com\/([^/]+\/[^/]+)\/blob|raw\.githubusercontent\.com\/([^/]+\/[^/]+))\/([^?#]+)(?:#L\d+(?:-L\d+)?)?$/.exec(
        path,
      );
    if (!m || (m[1] ?? m[2])?.toLowerCase() !== repo.toLowerCase())
      throw invalid();
    try {
      path = decodeURIComponent(m[3]!);
    } catch {
      throw invalid();
    }
    const prefix = [commit, branch].find((r) => path.startsWith(r + "/"));
    if (!prefix) throw invalid();
    path = path.slice(prefix.length + 1);
  }
  if (
    !pathOK(path) ||
    !/\.(css|json)$/.test(path) ||
    path === "intentline.json" ||
    /[?#:]/.test(path)
  )
    throw invalid();
  return path;
}

type Budget = {
  remaining: number | null;
  reset: number | null;
  limit: number | null;
};
async function read(
  path: string,
  max: number,
  budget: Budget | null,
  deadline: number,
) {
  const raw = !budget;
  const started = performance.now();
  const route = raw
    ? "raw"
    : path.includes("/git/blobs/")
      ? "blob"
      : path.includes("/git/trees/")
        ? "tree"
        : path.includes("/branches/")
          ? "branch"
          : "metadata";
  const detail = (phase: string) =>
    " [" +
    route +
    " " +
    phase +
    ", " +
    Math.round(performance.now() - started) +
    " ms]";
  const signal = AbortSignal.timeout(
    Math.max(
      1,
      Math.ceil(Math.min(raw ? 8000 : 15000, deadline - performance.now())),
    ),
  );
  let response: Response;
  try {
    response = await fetch(
      (raw
        ? "https://raw.githubusercontent.com/"
        : "https://api.github.com/repos/") + path,
      {
        credentials: "omit",
        cache: raw ? "force-cache" : "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal,
      },
    );
  } catch (error) {
    if (
      signal.aborted ||
      (error instanceof DOMException && error.name === "TimeoutError")
    )
      throw new TransportError(
        "GitHub retrieval timed out. Retry the scan." + detail("headers"),
      );
    throw new TransportError(
      "GitHub could not be reached. Check the connection and retry." +
        detail("headers"),
    );
  }
  if (budget) budget.remaining = null;
  if (budget)
    for (const k of ["remaining", "limit", "reset"] as const) {
      const value = response.headers.get("x-ratelimit-" + k);
      if (value && /^\d+$/.test(value)) budget[k] = Number(value);
    }
  if (
    response.status === 429 ||
    (response.status === 403 && response.headers.has("retry-after")) ||
    (response.status === 403 &&
      response.headers.get("x-ratelimit-remaining") === "0")
  ) {
    const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
    throw new RateLimit(
      "GitHub’s shared anonymous request limit was reached. " +
        (reset > Date.now() && reset < Date.now() + 86400000
          ? "Try again after " + new Date(reset).toLocaleTimeString() + "."
          : "Wait before retrying.") +
        " The saved example still works.",
    );
  }
  if (response.status === 403)
    throw new ScanError(
      "GitHub denied access or reached its anonymous request limit. Wait before retrying.",
    );
  if (response.status === 404)
    throw new ScanError(
      "Repository or branch unavailable. Check public access and use a repository or branch link, without a folder path. Use the local CLI for private repositories.",
    );
  if ([502, 503, 504].includes(response.status))
    throw new TransportError(
      "GitHub request failed (" + response.status + "). Retry later.",
    );
  if (!response.ok || !response.body)
    throw new ScanError(
      "GitHub request failed (" + response.status + "). Retry later.",
    );
  const reader = response.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let text = "",
    bytes = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw new TransportError(
        (signal.aborted
          ? "GitHub retrieval timed out. Retry the scan."
          : "GitHub connection interrupted. Retry the scan.") + detail("body"),
      );
    });
    if (done) break;
    bytes += value.length;
    if (bytes > max) {
      await reader.cancel();
      throw new ScanError(
        "Repository too large for this scan limit. Use local discovery.",
      );
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  if (raw && (bytes !== max || text.includes("\0")))
    throw new ScanError("Invalid text or unexpected file size");
  return raw ? text : (JSON.parse(text) as unknown);
}
export async function retrieve(input: Input, update: Progress) {
  const { repo, branch: linked } = target(input.url);
  if (linked && input.branch.trim() && linked !== input.branch.trim())
    throw new ScanError(
      "The link and branch field disagree. Clear one and retry.",
    );
  const scope = input.scope?.trim().replace(/\/$/, "") || "";
  if (scope && !pathOK(scope))
    throw new ScanError("Choose a relative folder, for example src.");
  const excluded = input.exclusions
    .split(",")
    .map((x) => x.trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (excluded.length > 20 || excluded.some((x) => !pathOK(x)))
    throw new ScanError(
      "Use up to 20 comma-separated relative file or folder paths.",
    );
  const begin = performance.now(),
    metadataDeadline = begin + 45000;
  const budget: Budget = { remaining: null, limit: null, reset: null };
  let requests = 0,
    rawRequests = 0;
  let interrupted = "";
  let importMs = 0;
  const get = (stage: string, path: string, limit = 262144) => {
    if (budget.remaining === 0)
      throw new RateLimit(
        "GitHub’s shared anonymous request limit was reached. " +
          (budget.reset
            ? "Retry after " +
              new Date(budget.reset * 1000).toLocaleTimeString()
            : "Wait before retrying."),
      );
    if (++requests > 3) throw new ScanError("Request budget reached.");
    update(stage, requests);
    return read(repo + path, limit, budget, metadataDeadline);
  };
  const meta = z
    .object({
      private: z.boolean(),
      full_name: z.string(),
      default_branch: z.string(),
    })
    .parse(await get("Connecting to GitHub", ""));
  if (meta.private || meta.full_name.toLowerCase() !== repo.toLowerCase())
    throw new ScanError(
      "Only public repositories at their current URL can be analyzed.",
    );
  const branch = linked || input.branch.trim() || meta.default_branch;
  if (
    !pathOK(branch) ||
    branch.length > 200 ||
    /[~^:?*\s\[]/.test(branch) ||
    branch.includes("..")
  )
    throw new ScanError("Enter a valid branch name.");
  const ref = z
    .object({ name: z.string(), commit: z.object({ sha }) })
    .parse(
      await get("Resolving branch", "/branches/" + encodeURIComponent(branch)),
    );
  if (ref.name !== branch)
    throw new ScanError("Branch name changed. Retry with its current name.");
  const commit = ref.commit.sha;
  const tree = z
    .object({ tree: z.array(entry), truncated: z.boolean() })
    .parse(
      await get(
        "Discovering files",
        "/git/trees/" + commit + "?recursive=1",
        4194304,
      ),
    );
  if (tree.tree.length > 20000)
    throw new ScanError(
      "Repository too large for browser analysis. The tree exceeds 20,000 entries. Use local discovery.",
    );
  if (tree.truncated)
    throw new ScanError(
      "GitHub returned a truncated tree. Use the CLI for this repository.",
    );
  if (new Set(tree.tree.map((e) => e.path)).size !== tree.tree.length)
    throw new ScanError("Ambiguous duplicate paths in repository tree.");
  const reference = referencePath(input.reference ?? "", repo, branch, commit);
  // Give slow serial recovery its own bounded window after metadata.
  const deadline = Math.min(begin + 90000, performance.now() + 75000);
  const inScope = (p: string) => !scope || p.startsWith(scope + "/");
  const unsupported = tree.tree.filter(
    (e) =>
      e.type === "blob" &&
      inScope(e.path) &&
      /\.(?:scss|sass|less|styl)$/.test(e.path),
  ).length;
  const all = tree.tree.filter(
    (e) =>
      e.type === "blob" &&
      (e.path === reference ||
        e.path === "intentline.json" ||
        /\.(css|tsx?)$/.test(e.path) ||
        /(?:^|[/.])tokens?\.json$/i.test(e.path)),
  );
  const rank = (p: string) =>
    p === reference
      ? -1
      : p === "intentline.json"
        ? 0
        : p.endsWith(".json")
          ? 1
          : /^(?:docs?|docsite|examples?)\//.test(p)
            ? 7
            : /(?:^|\/)(?:_?(?:base|core)|index|styles?|design-system|tokens?|variables[^/]*|theme[^/]*|props\.(?:fonts|sizes|colors))\.css$/i.test(
                  p,
                )
              ? 2
              : p.endsWith(".css")
                ? 3
                : p.endsWith(".tsx")
                  ? 4
                  : 5;
  all.sort((a, b) => rank(a.path) - rank(b.path) || (a.path < b.path ? -1 : 1));
  const selected: typeof all = [],
    skipped: string[] = [];
  let bytes = 0,
    ignored = 0;
  for (const e of all) {
    const p = e.path;
    if (!pathOK(p)) {
      skipped.push("Unsafe repository path skipped");
      continue;
    }
    if (
      /(^|\/)(node_modules|dist|build|coverage|vendor|\.[^/]+)\/|\.min\.css$|\.d\.ts$/.test(
        p,
      ) ||
      (p !== reference && p !== "intentline.json" && !inScope(p)) ||
      excluded.some((x) => p === x || p.startsWith(x + "/"))
    ) {
      ignored++;
      continue;
    }
    if (
      !/^100(644|755)$/.test(e.mode) ||
      e.size === undefined ||
      e.size > 262144
    ) {
      skipped.push(p.slice(0, 200) + " · size, path or request limit");
      continue;
    }

    selected.push(e);
  }
  if (reference && !selected.some((e) => e.path === reference))
    throw new ScanError(
      "Reference unavailable. Check its path, exclusions and file size.",
    );
  const sources: { fileName: string; source: string }[] = [];
  let config: string | undefined;
  const pending = new Map(selected.map((e) => [e.path, e]));
  const priority = new Set<string>();
  const imports: { from: string; to: string; conditional: boolean }[] = [];
  let started = 0;
  let importLimit = false;
  // Wait for the whole raw batch before spending REST quota. A sibling may
  // have returned an explicit denial, in which case recovery must stop.
  type File = (typeof selected)[number];
  const fetched = new Map<string, Promise<string>>();
  const attempted = new Set<string>();
  let concurrency = 3,
    blobReads = 0,
    rawFailures = 0,
    blobOnly = false;
  const canRecover = () =>
    !interrupted &&
    blobReads < fileLimit &&
    budget.remaining !== null &&
    budget.remaining > 3 &&
    deadline - performance.now() >= 1000;

  // Small scopes can stay on the same origin that just returned the tree.
  // Leave capacity for another scan, even on a shared anonymous connection.
  let preferApi =
    selected.length <= smallScope &&
    budget.limit !== null &&
    budget.remaining !== null &&
    budget.remaining >= selected.length + 3;
  if (preferApi) concurrency = 1;
  const events: string[] = [];
  function record(reason: string) {
    if (events.length < 6) events.push(reason);
  }
  async function load(e: File, viaBlob: boolean) {
    let source: string;
    if (viaBlob) {
      blobReads++;
      update(
        preferApi ? "Reading GitHub file" : "Recovering files through GitHub",
        ++requests,
      );
      const data = z
        .object({ sha, encoding: z.literal("base64"), content: z.string() })
        .parse(
          await read(
            repo + "/git/blobs/" + e.sha,
            524288,
            budget,
            Math.min(deadline, performance.now() + 8000),
          ),
        );
      if (data.sha !== e.sha)
        throw new ScanError("Unexpected GitHub blob identity. Retry.");
      const bytes = Uint8Array.from(atob(data.content), (c) => c.charCodeAt(0));
      if (bytes.length !== e.size || bytes.includes(0))
        throw new ScanError("Invalid text or unexpected file size");
      source = new TextDecoder("utf-8", {
        fatal: true,
        ignoreBOM: true,
      }).decode(bytes);
    } else {
      rawRequests++;
      const path =
        repo +
        "/" +
        commit +
        "/" +
        e.path.split("/").map(encodeURIComponent).join("/");
      source = (await read(path, e.size!, null, deadline)) as string;
    }
    // Verify Git blob identity against the pinned tree, including any UTF-8 BOM.
    const payload = new TextEncoder().encode("blob " + e.size + "\0" + source);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-1", payload));
    if (
      Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("") !==
      e.sha
    )
      throw new ScanError("Unexpected GitHub blob identity. Retry.");
    return source.replace(/^\uFEFF/, "");
  }
  async function result(e: File, recover = false) {
    const key = e.sha + ":" + e.size;
    let request = fetched.get(key);
    if (!request || (recover && !attempted.has(key) && canRecover())) {
      if (recover || blobOnly) attempted.add(key);
      if (preferApi && !canRecover()) preferApi = false;
      if (preferApi) {
        attempted.add(key);
        request = load(e, true).catch((error: unknown) => {
          if (
            !(error instanceof TransportError) ||
            performance.now() >= deadline
          )
            throw error;
          preferApi = false;
          record(error.message);
          return load(e, false);
        });
      } else request = load(e, recover || blobOnly);
      fetched.set(key, request);
    }
    try {
      return { fileName: e.path, source: await request };
    } catch (error) {
      const message =
        error instanceof ScanError
          ? error.message
          : "Unreadable file or invalid response.";
      record(message);
      if (error instanceof RateLimit || message.includes("denied"))
        interrupted = message;
      return {
        fileName: e.path,
        source: undefined,
        message,
        transient: error instanceof TransportError,
      };
    }
  }
  while (pending.size && started < fileLimit && !interrupted) {
    if (performance.now() >= deadline) {
      interrupted = "Retrieval timed out.";
      break;
    }
    if (blobOnly && !canRecover()) {
      interrupted =
        budget.remaining === null
          ? "GitHub stopped reporting the API quota. Retry later."
          : budget.remaining <= 3
            ? "Shared API quota low. Three requests reserved for another scan. Retry after reset."
            : "Retrieval deadline reached. Choose a smaller folder.";
      break;
    }
    const queue: typeof selected = [];
    for (const key of [...priority, ...pending.keys()]) {
      priority.delete(key);
      const e = pending.get(key);
      if (!e) continue;
      pending.delete(key);
      if (bytes + e.size! > 2097152) {
        skipped.push(key + " · byte limit");
        continue;
      }
      bytes += e.size!;
      queue.push(e);
      if (queue.length === concurrency || started + queue.length === fileLimit)
        break;
    }
    const batch = await Promise.all(
      queue.map(async (e) => {
        started++;
        update(
          "Reading file " +
            started +
            " of up to " +
            Math.min(selected.length, fileLimit),
          requests,
        );
        return result(e);
      }),
    );
    if (!blobOnly) {
      const failed = batch.filter((f) => f.transient).length;
      rawFailures += failed;
      concurrency = failed || preferApi ? 1 : Math.min(3, concurrency + 1);
      for (const [i, f] of batch.entries()) {
        if (f.transient) batch[i] = await result(queue[i]!, true);
      }
      // A stalled raw host must not consume the whole deadline in repeated
      // waves. Continue serially on REST only after a verified recovery.
      if (
        failed === batch.length &&
        failed > 0 &&
        batch.some((f) => f.source !== undefined)
      )
        blobOnly = true;
    }
    if (
      reference &&
      batch.some((f) => f.fileName === reference && f.source === undefined)
    )
      throw new ScanError(
        "Reference could not be retrieved. " +
          batch.find((f) => f.fileName === reference)?.message,
      );
    for (const f of batch)
      if (f.source === undefined) skipped.push(f.fileName + " · " + f.message);
      else if (f.fileName === "intentline.json") config = f.source;
      else {
        sources.push({ fileName: f.fileName, source: f.source });
        if (!f.fileName.endsWith(".css")) continue;
        // Only prioritize already validated tree entries. No arbitrary URL fetch.
        if (!f.source.includes("@")) continue;
        let root;
        try {
          const t = performance.now();
          root = parse(f.source);
          importMs += performance.now() - t;
        } catch {
          continue;
        }
        let unsupportedImport = false;
        for (const rule of root.nodes) {
          if (
            rule.type === "comment" ||
            (rule.type === "atrule" && rule.name === "charset")
          )
            continue;
          if (rule.type !== "atrule" || rule.name.toLowerCase() !== "import")
            break;
          if (imports.length >= 512) {
            importLimit = true;
            break;
          }
          const m = /^(?:url\(\s*)?["']([^"']{1,512})["']\s*\)?(.*)$/i.exec(
            rule.params,
          );
          const to = m && relativeStyle(f.fileName, m[1]!);
          if (!m || !to) {
            unsupportedImport = true;
            continue;
          }
          imports.push({ from: f.fileName, to, conditional: !!m[2]!.trim() });
          if (pending.has(to)) priority.add(to);
        }
        if (unsupportedImport)
          skipped.push(f.fileName + " · external or unsupported import");
      }
  }
  if (interrupted) skipped.unshift(interrupted);
  if (started && !sources.length && skipped.length && !config) {
    const reason = interrupted || skipped.at(-1)!;
    const previous = events.find((x) => !reason.includes(x));
    throw new ScanError(
      reason +
        (previous ? " Also observed: " + previous : "") +
        " (raw reads " +
        rawRequests +
        ", blob reads " +
        blobReads +
        ", API remaining " +
        (budget.remaining ?? "unknown") +
        ")",
    );
  }
  for (const name of pending.keys())
    skipped.push(name + (interrupted ? " · unfinished" : " · request limit"));
  if (importLimit) skipped.push("Import graph limit reached.");
  const loaded = new Set(sources.map((s) => s.fileName));
  for (const edge of imports)
    if (!loaded.has(edge.to)) skipped.push(edge.to + " · import unavailable");

  if (reference && !loaded.has(reference))
    throw new ScanError("Reference missing from scan. Choose a smaller file.");
  update("Understanding design tokens", requests);
  return {
    repo,
    branch,
    commit,
    requests,
    reference,
    transfer: {
      selected: selected.length,
      retrieved: loaded.size + Number(config !== undefined),
      rawRequests,
      rawFailures,
      events,
      blobReads,
      budget,
      importMs: Math.round(importMs),
      retrievalMs: Math.round(performance.now() - begin),
      retry:
        interrupted ||
        skipped.find((x) =>
          /timed out|connection|request failed|unavailable|reached|denied/i.test(
            x,
          ),
        ) ||
        "",
    },
    sources,
    config,
    discovered: all.filter((e) => e.path !== "intentline.json").length,
    ignored,
    skipped,
    entries: tree.tree.length,
    unsupported,
    imports,
    scope,
  };
}

export function relativeStyle(from: string, path: string) {
  if (!path.endsWith(".css") || /[:?#%\\]/.test(path) || path.startsWith("/"))
    return;
  const segments = from.split("/").slice(0, -1);
  for (const part of path.split("/")) {
    if (part === ".") continue;
    if (part === "..") {
      if (!segments.length) return;
      segments.pop();
    } else segments.push(part);
  }
  const to = segments.join("/");
  return pathOK(to) ? to : undefined;
}
