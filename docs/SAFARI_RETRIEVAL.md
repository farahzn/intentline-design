# Safari retrieval investigation

The owner reproduced incomplete recovery on native Safari after publication of 3269ccc. Chota stopped at six files with 33 requests still available. The six-file REST cap described below caused this early stop independently of the six-file analysis checkpoint. The new branch removes the recovery cap in favor of the [current request limits](GITHUB_INTEGRATION.md). Historical measurements below describe earlier revisions. A partial report is not functional acceptance.

## What failed

At the deployed Pages site (main 3e98843), deliberately leaving raw.githubusercontent.com requests pending in Chromium and Linux Playwright WebKit reproduced the owner's exact USWDS file timeout. The worker resolved repository metadata, branch and tree. Its only selected file then had no alternate transport. Simple.css also failed with both raw requests stalled. A path-specific timeout indicates a file fetch or body read reached its deadline. It does not identify why the connection stalled on the Mac.

The existing AbortSignal timeout is 8 seconds for raw files, shortened by the remaining 45-second retrieval budget. Metadata reads have 15 seconds each within that budget. Worker termination at 60 seconds is separate. A failed file already allowed successful siblings through, but failed promises were shared across duplicate blobs and repeated slow batches could exhaust the budget. The six-file analysis checkpoint cannot help if no files arrive.

Production connect-src allows both hosts. The USWDS raw file and corresponding Git blob returned HTTP 200 with wildcard CORS here. Explicit quota denials take a separate error path. These checks cannot exclude a local filter, DNS, network, Safari cache or browser issue. Cloud responses reported a 15,000 request limit. Ordinary anonymous users typically share 60 REST requests per IP per hour.

## Public site results before hotfix

Paste each GitHub URL, analyze, open Discovery report and export. Both Chromium 156 and Linux WebKit returned these counts. Times are reported elapsed milliseconds, one scan per engine. All had partial coverage.

| Repository | Revision | Parsed/discovered files | Analyzed/eligible declarations | Chromium / WebKit | Review cards |
|---|---|---:|---:|---:|---:|
| jenil/chota | 7d780731 | 11/13 | 129/184 | 2038 / 1457 | 0 |
| kevquirk/simple.css | b9f70e17 | 2/4 | 110/207 | 1548 / 1100 | 0 |
| kognise/water.css | d950cbc9 | 15/19 | 53/101 | 2396 / 1214 | 0 |
| farahzn/recruiter-intelligence-workspace | cc3d68c5 | 29/30 | 534/579 | 3083 / 2608 | 1 |
| argyleink/open-props | f39ab7c3 | 32/84 | 72/178 | 2928 / 1625 | 0 |
| uswds/uswds | 5775d507 | 1/1 | 0/13 | 1405 / 1476 | 0 |

No confirmed violations. Workspace returned four locations for review and had an external import. Open Props reached the file cap. USWDS had unsupported preprocessor sources and no useful declaration comparison. Zero cards cannot certify consistency.

## Recovery contract

Keep immutable raw caching and reuse by blob identity within a scan. Reduce parallel raw reads from three to one after transient failure, increasing by one per successful batch. For timeouts, connectivity failures, interrupted reads and 502/503/504 responses, try the tree's exact blob once through api.github.com. Verify encoding, size, text and Git identity. After three simultaneous failures with verified recovery, continue serially via blobs. Stop on access or rate denial. Require at least one second left and reported remaining REST quota above three for each recovery, with at most six blob requests in total. The quota check cannot reserve shared capacity. No credentials, proxy or changes to the scan limits. An unavailable API, missing quota headers or exhausted budget can still leave partial results or no usable files.

## Native Safari release gate

1. Record Safari and macOS versions. Open the public site in a normal window. In Safari Settings → Advanced enable features for web developers. Open Develop → Show Web Inspector → Network, preserve the log and scan https://github.com/kevquirk/simple.css.
2. Check api.github.com metadata, branch and tree, then raw.githubusercontent.com and any /git/blobs/ requests. Inspect the worker if necessary. Record status, timing, remaining/reset headers and Console errors. Note whether any results survive. Share only redacted details, never cookies or a full network archive.
3. Open [the pinned raw CSS](https://raw.githubusercontent.com/kevquirk/simple.css/b9f70e17b7baf57760a53eae8fd48b907a3bbb5b/simple.css) directly. Compare a private window, Chrome on the same connection and Safari on a hotspot. Change one variable at a time. Direct navigation alone does not test worker CORS.
4. After approved publication, reload the public site and repeat the six scans above within available quota. Confirm actual declarations analyzed and inspect Workspace locations. Check that partial coverage is disclosed and retry works. Keep the release blocked until the owner confirms useful scans on the Mac.

## End-to-end recovery candidate

The deployed worker analysis.worker-cBJyXvOJ.js matched the initial Pages archive byte for byte (SHA-256 ac9ac62bf25a3e9f478cd62c54284d24070db6192d280bba995a29418d15230b). It has no blob recovery. The fallback in 38fa2b8 was verified only on a branch. Earlier smoke tests stubbed GitHub and checked partial survival with working siblings. Live cloud checks had different routing, trust stores and quota. None establishes a Mac-specific root cause.

For one to six selected files, use serial Git Blob reads first when GitHub reports a limit and enough remaining for those reads plus three. This uses the host that just returned the tree and avoids waiting on a second origin. On transport failure try pinned raw. Larger scopes start on raw to conserve the shared REST allowance. The six-request total blob cap, integrity checks and denial stops above still apply. The branch does not increase timeouts. Errors distinguish waiting for headers from a body interruption and include elapsed milliseconds. Static Pages remains viable for supported scopes but cannot guarantee anonymous GitHub availability.

| Alternative | Decision |
|---|---|
| Raw | Low quota cost, immutable caching, separate network dependency |
| Tree-pinned blob | Same API host, precise identity, base64 overhead and one API call per file |
| Contents | Same host and quota, adds path encoding and ref handling without independent transport |
| Archive | Redirects to another origin, browser CORS uncertainty, unrelated downloads and decompression risk |
| Main thread | Same network policy and quota, weaker isolation from UI work |
| Service | Separate network path but introduces shared quota, abuse controls, hosting and operational responsibility. Reconsider only with evidence both browser routes fail. |

### Acceptance procedure

Run apps/studio/verify_retrieval.py with chromium, firefox or webkit followed by public or candidate after building. The branch-only workflow uses fresh browser contexts, no request mocks and requires GitHub's 60-request limit. Output columns are repository, revision, files parsed, discovered, tokens, cards, declarations analyzed, eligible, raw reads, blob reads, quota limit, remaining and milliseconds. Shared addresses can run out. Keep these results separate from local cloud tests and injected transport faults.

For a quick Mac check after approval, open Simple.css in Studio. If an alert appears send a screenshot of the whole error. Otherwise open Discovery report and share the raw and blob counts, remaining quota and Retrieval diagnostics if present. Repeat with Workspace. No extension, HAR or credentials needed. Use the detailed steps above only if the route remains unclear.

### Independent accuracy check

The Simple.css maintainer replaced mark a's literal at line 561 in 77d442224efc15854472cabf826b02980be7c875. Run the Studio worker's analyze function on simple.css alone from ba4af949 and then 77d44222 with no expectations. Before this change both returned zero review leads. The candidate returns exactly one on the first revision and none on the second. Its proposed color: var(--accent) matches the upstream correction. The default #0d47a1 diverges from #ffb300 under the dark media query. This narrow signal requires two other selectors, one stylesheet, a unique six-digit default and a direct dark override. It remains a suggestion requiring verification. The CLI and enforcement semantics are unchanged. One historical pair cannot estimate general accuracy. Workspace's repeated literals have no independent intent label.
