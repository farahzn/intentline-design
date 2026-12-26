# Safari retrieval investigation

Release remains blocked pending owner testing on native Safari. No change to public hosting.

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
