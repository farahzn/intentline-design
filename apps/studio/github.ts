import { z } from "zod";

export type Input = { url: string; branch: string; exclusions: string };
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
  const repo = repository(base!);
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
async function read(path: string, max: number) {
  let response: Response;
  try {
    response = await fetch("https://api.github.com/repos/" + path, {
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ScanError(
      "GitHub could not be reached. Check the connection and retry.",
    );
  }
  if (
    response.status === 429 ||
    (response.status === 403 &&
      response.headers.get("x-ratelimit-remaining") === "0")
  ) {
    const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
    throw new ScanError(
      "GitHub’s shared anonymous request limit was reached. " +
        (reset > Date.now() && reset < Date.now() + 86400000
          ? "Try again after " + new Date(reset).toLocaleTimeString() + "."
          : "Wait before retrying.") +
        " The demo still works.",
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
  if (!response.ok || !response.body)
    throw new ScanError(
      "GitHub request failed (" + response.status + "). Retry later.",
    );
  const reader = response.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "",
    bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > max) {
      await reader.cancel();
      throw new ScanError(
        "GitHub response exceeds the scan limit. Use the local CLI.",
      );
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode()) as unknown;
}
export async function retrieve(input: Input, update: Progress) {
  const { repo, branch: linked } = target(input.url);
  if (linked && input.branch.trim() && linked !== input.branch.trim())
    throw new ScanError(
      "The link and branch field disagree. Clear one and retry.",
    );
  const excluded = input.exclusions
    .split(",")
    .map((x) => x.trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (excluded.length > 20 || excluded.some((x) => !pathOK(x)))
    throw new ScanError(
      "Use up to 20 comma-separated relative file or folder paths.",
    );
  let requests = 0;
  const get = (stage: string, path: string, limit = 262144) => {
    if (++requests > 35) throw new ScanError("Request budget reached.");
    update(stage, requests);
    return read(repo + path, limit);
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
    throw new ScanError("Tree exceeds 20,000 entries. Use local discovery.");
  if (tree.truncated)
    throw new ScanError(
      "GitHub returned a truncated tree. Use the CLI for this repository.",
    );
  if (new Set(tree.tree.map((e) => e.path)).size !== tree.tree.length)
    throw new ScanError("Ambiguous duplicate paths in repository tree.");
  const all = tree.tree.filter(
    (e) =>
      e.type === "blob" &&
      (e.path === "intentline.json" || /\.(css|tsx?)$/.test(e.path)),
  );
  const rank = (p: string) =>
    p === "intentline.json"
      ? 0
      : p.endsWith(".css")
        ? 1
        : p.endsWith(".tsx")
          ? 2
          : 3;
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
      excluded.some((x) => p === x || p.startsWith(x + "/"))
    ) {
      ignored++;
      continue;
    }
    if (
      !/^100(644|755)$/.test(e.mode) ||
      e.size === undefined ||
      e.size > 262144 ||
      bytes + e.size > 2097152 ||
      selected.length >= 32
    ) {
      skipped.push(p.slice(0, 200) + " · size, path or request limit");
      continue;
    }
    bytes += e.size;
    selected.push(e);
  }
  const sources: { fileName: string; source: string }[] = [];
  let config: string | undefined;
  // Small batches limit parallel API activity and keep ordering stable.
  for (let i = 0; i < selected.length; i += 3) {
    const batch = await Promise.all(
      selected.slice(i, i + 3).map(async (e, j) => {
        const data = z
          .object({ sha, encoding: z.literal("base64"), content: z.string() })
          .parse(
            await get(
              "Reading file " + (i + j + 1) + " of " + selected.length,
              "/git/blobs/" + e.sha,
              524288,
            ),
          );
        if (data.sha !== e.sha)
          throw new ScanError("Unexpected GitHub blob identity. Retry.");
        try {
          const raw = atob(data.content);
          if (raw.length !== e.size || raw.includes("\0")) throw Error();
          const source = new TextDecoder("utf-8", { fatal: true }).decode(
            Uint8Array.from(raw, (c) => c.charCodeAt(0)),
          );
          return { fileName: e.path, source };
        } catch {
          return { fileName: e.path, source: undefined };
        }
      }),
    );
    for (const f of batch)
      if (f.source === undefined)
        skipped.push(f.fileName + " · binary or invalid text");
      else if (f.fileName === "intentline.json") config = f.source;
      else sources.push({ fileName: f.fileName, source: f.source });
  }
  update("Understanding design tokens", requests);
  return {
    repo,
    branch,
    commit,
    requests,
    sources,
    config,
    discovered: all.filter((e) => e.path !== "intentline.json").length,
    ignored,
    skipped,
    entries: tree.tree.length,
  };
}
