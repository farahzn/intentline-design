# Public GitHub analysis

Studio uses a dedicated module worker for each scan. Paste an HTTPS github.com owner/project URL, optionally ending in .git or a slash. Branch names belong in the separate field. No query strings, credentials, repository subpages, enterprise hosts or SSH remotes. Exclusions accept up to 20 comma-separated, case-sensitive paths relative to root, including descendants of a named folder. They are literal paths, without globs.

## Request sequence and limits

1. Read `GET https://api.github.com/repos/{owner}/{repo}`. Check public visibility and full name. Use the specified branch or default_branch.
2. Read `/branches/{encoded-branch}`. Pin the resulting commit SHA. Read `/git/trees/{sha}?recursive=1`. Fail on truncation, duplicate paths, over 20,000 entries or more than 4 MiB of tree JSON. Exclusions cannot reduce this request.
3. Consider regular blobs only. Sort root intentline.json first, then lowercase .css, .tsx and .ts, by path within each group. Exclude node_modules, dist, build, coverage, vendor, hidden folders, .min.css and .d.ts. Limit the selection including config to 32 files, 256 KiB each and 2 MiB total. Skip unsafe paths, symlinks, missing sizes and over-budget files with diagnostics.
4. Read `/git/blobs/{blob-sha}` in batches of three. Check SHA, base64, size, NUL and UTF-8. Metadata responses are limited to 256 KiB each and blob JSON to 512 KiB. No download URLs are followed. Links use the pinned commit, escaped path segments and a one-based #L line.
5. Parse locally. Show progress by stage and requests started. A fetch has 15 seconds and the full worker has 60 seconds. Cancel terminates the worker. Retry starts fresh. Already issued requests may consume quota. A failed API call stops the run. Decoding skips, invalid config, parser diagnostics and clipped output produce partial results. Inspect excluded files and unresolved counts even on a finished run.

Expect 3–35 requests per attempt. GitHub [normally allows 60 anonymous requests per originating IP per hour](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). Counts in Studio are application fetches, not measured quota debits. Shared networks, secondary limits, CORS or connectivity can restrict access. Wait after 403/429. Check spelling and visibility on 404. Use CLI discovery for large or private trees. Samples and local imports need no GitHub connection.

## Verification

Run `npm run check` then `python3 apps/studio/smoke.py` with Playwright and Chromium. Node tests use synthetic responses. Chromium routes the worker to deterministic fixtures for cancellation, retry, partial output, inert source, pinned links and proposal copying. Hosted Firefox and WebKit cover packaged Studio workflows. [Live results](REPOSITORY_ANALYSIS.md) were collected separately.
