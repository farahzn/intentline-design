# Pass 19 · Reliability and showcase

## Decision

Proceed with supervised owner evaluation of bounded CSS inputs. Hold general public release for native Safari, consumer-network quota and latency checks and owner authorization. No production deployment. WebKit is useful compatibility evidence but cannot certify Safari.

## Live production build

2026-12-26 UTC, local HTTPS with Vercel headers in Cloud, one Chromium page, Analyze another between URLs. Submit to visible results sampled at roughly 70 ms. RSS is sampled summed browser and driver process resident memory in MiB, double-counts shared pages and includes previous tabs and browser overhead. No isolated worker heap measurement. Times are single observations, not percentiles. Init covers worker load through start. Retrieval includes metadata, raw reads, validation and import inspection. Parse includes token recognition and engine inspection, a subset of final analysis. Final analysis excludes preliminary checkpoint work. Browser and intermediary caches could be warm.

| github.com path · revision | Wall s | Init ms | Retrieval ms | Parse + inspect ms | Final analysis ms | RSS | REST + raw reads | Files parsed/discovered | Analyzed/eligible |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| shoelace-style/shoelace 25bd8ec7 | 2.75 | 672 | 1788 | 93 | 97 | 763 | 3+32 | 32/342 | 0/5 |
| primer/css e7ebac67 | 2.55 | 698 | 1617 | 70 | 70 | 789 | 3+16 | 16/18 | 1/1 |
| argyleink/open-props f39ab7c3 | 2.08 | 377 | 1574 | 28 | 37 | 792 | 3+32 | 32/84 | 72/178 |
| jenil/chota 7d780731 | 1.65 | 422 | 1138 | 13 | 15 | 810 | 3+11 | 11/13 | 129/184 |
| kevquirk/simple.css b9f70e17 | 1.97 | 920 | 947 | 22 | 29 | 814 | 3+2 | 2/4 | 110/207 |
| kognise/water.css d950cbc9 | 1.69 | 433 | 1169 | 22 | 25 | 826 | 3+15 | 15/19 | 53/101 |
| farahzn/recruiter-intelligence-workspace cc3d68c5 | 4.10 | 464 | 2875 | 339 | 385 | 871 | 3+29 | 29/30 | 534/579 |
| argyleink/open-props repeat | 2.55 | 856 | 1441 | 94 | 101 | 869 | 3+32 | 32/84 | 72/178 |

Reproduce by serving the production build on HTTPS, using default scope, exporting each Discovery report and inspecting metrics and discovery.summary. Raw reads count fetch calls, including cached responses. The files denominator includes excluded candidates. Eligibility pertains only to the material fetched. All returned limited coverage. Workspace had four review occurrences, no independently confirmed intent. No other primary live findings. Zero actionable items does not prove consistency. Playwright WebKit repeated Chota, Simple.css and Water.css in 2.60, 1.64 and 1.98 seconds with identical coverage. Native Safari remains untested.

## Failure analysis

Pass 18 on local HTTPS completed Shoelace, Primer and Open Props in 5.83, 4.05 and 5.08 seconds with 35, 19 and 35 REST calls respectively. A 60-request shared IP quota cannot cover those three. Even two 35-request runs can exhaust it. The prior all-or-nothing batch and 60-second kill discarded work on slow reads. Shoelace's timeout and Primer's worker termination did not reproduce. Neither memory exhaustion nor preview-specific failure is established. Primer includes 113 unsupported preprocessor files. Shoelace's 390 token records yielded no analyzable eligible uses. Do not showcase these as successful design checks.

The standalone server bypassed the preview frontend but shared Cloud networking. Responses reported a 15,000 limit and 14,464 to 14,443 remaining across the eight scans. Requests omitted credentials. This intermediary environment cannot validate an ordinary visitor's anonymous allowance. At GitHub's documented 60 with no competing usage the arithmetic ceiling is 20 three-call scans per hour. Secondary limits, raw throttling and shared IPs can reduce it. No quota rotation or silent fallback. The smallest fallback if field tests demand it would be an opt-in server-side GitHub App broker with short-lived scoped credentials, fixed read routes, abuse controls and caching. That requires separate approval. No secrets or broker shipped.

A repository archive could reduce round trips but requires reliable cross-origin archive access, expanded-size limits, entry validation and downloading unrelated content before filtering. The validated tree and bounded raw path avoids those costs. See [request and recovery rules](GITHUB_INTEGRATION.md). Chromium's simulated stalled raw request exhausted its 8-second budget, retained a configured finding, marked partial and restored the repository field on retry. A worker lost before its checkpoint still needs a fresh scan. No forced out-of-memory test.

## Independent example

[Simple.css line 561](https://github.com/kevquirk/simple.css/blob/ba4af949057d489331759e0118de596222e0f5b7/simple.css#L561) sets mark a to #0d47a1. The accent at line 17 is blue but line 34 changes it to #ffb300 in dark mode. [The author's correction](https://github.com/kevquirk/simple.css/commit/77d442224efc15854472cabf826b02980be7c875) replaces this exact declaration with color: var(--accent). This is a historical issue, already fixed. The saved report analyzes the original single file with an external dark-mode rule based on that correction. The generator verifies both revisions before attaching the exact correction. Live discovery does not infer that rule. MIT notice ships with the build.

After npm ci and npm run build, clone https://github.com/kevquirk/simple.css with history and run `node scripts/showcase.mjs /path/to/clone` to regenerate the bundled report. Rebuild to ship it. Browser tests block both GitHub hosts, check the two swatches, pinned anchor and correction, then run the internal synthetic fixture. External navigation requires a network. Run `npm run check`, `python -m unittest discover -s scripts -p 'test_*.py'` and `python apps/studio/smoke.py`. See [standalone instructions](VERCEL_DEPLOYMENT.md).
