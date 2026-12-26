# Public GitHub analysis

Studio uses a dedicated module worker for each scan. Paste a github.com owner/project URL. HTTPS is assumed when omitted. Copied branch links and README anchors are supported. See [accepted formats](PASS_17_VALIDATION.md). Exclusions accept up to 20 comma-separated, case-sensitive paths relative to root, including descendants of a named folder. They are literal paths, without globs.

## Request sequence and limits

1. Read `GET https://api.github.com/repos/{owner}/{repo}`. Check public visibility and full name. Use the specified branch or default_branch.
2. Read `/branches/{encoded-branch}`. Pin the resulting commit SHA. Read `/git/trees/{sha}?recursive=1`. Fail on truncation, duplicate paths, over 20,000 entries or more than 4 MiB of tree JSON. Exclusions cannot reduce this request.
3. Consider regular blobs only. The optional Folder field limits source selection by repository-relative prefix. Root intentline.json remains eligible. Prefer configuration, token JSON and CSS entry points, then CSS, TSX, TS and documentation examples. Quoted local CSS imports may advance items in the queue, within scope. The tree request still covers the repository. Exclude node_modules, dist, build, coverage, vendor, hidden folders, .min.css and .d.ts. Limit the selection including config to 32 files, 256 KiB each and 2 MiB total. Skip unsafe paths, symlinks, missing sizes and over-budget files with diagnostics.
4. Read only validated tree paths from raw.githubusercontent.com at the resolved commit, up to three at a time. Compare length, UTF-8, NUL and Git blob ID. Reuse identical blobs within a run and request browser HTTP caching for immutable URLs. Refresh REST metadata on each scan. Never execute remote files.
5. Budget 15 seconds per metadata request, 8 per raw or recovery read and 45 for retrieval. Stop scheduling after rate denial. A failed file produces partial results when other inputs survive. For more than six sources, analyze a six-file checkpoint before the full pass. If the worker fails or reaches 60 seconds after posting that checkpoint, display it as partial. No guarantee before that point. Cancel discards the run. Retry restores settings, then Analyze resolves the current branch again.

Expect three metadata requests and up to 32 raw fetches. Transient raw failures can add up to six sequential REST blob reads if reported quota and time allow. See [recovery and Safari validation](SAFARI_RETRIEVAL.md). GitHub [normally allows 60 anonymous requests per originating IP per hour](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). Counts in Studio are application fetches, not measured quota debits. Shared networks, secondary limits, CORS or connectivity can restrict access. Wait after 403/429. Check spelling and visibility on 404. Use CLI discovery for large or private trees. Samples and local imports need no GitHub connection.

## Verification

Run `npm run check` then `python3 apps/studio/smoke.py` with Playwright and Chromium. Node tests use synthetic responses. Chromium routes the worker to deterministic fixtures for cancellation, retry, partial output, inert source, pinned links and proposal copying. Hosted Firefox and WebKit cover packaged Studio workflows. [Live results](PASS_19_VALIDATION.md) were collected separately.
