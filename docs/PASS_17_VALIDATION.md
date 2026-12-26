# Inconsistency-first evaluation

**GO for supervised owner evaluation. Hold public beta pending approval, plan eligibility and hosted checks.** Start with [the owner guide](OWNER_QUICK_START.md). Deployment instructions and rollback are in [Vercel deployment](VERCEL_DEPLOYMENT.md).

## Repository diagnosis

Pass 16 validated a single canonical URL pattern. A copied /tree/main URL failed locally before reaching GitHub. Missing protocols and README anchors also failed validation. There was no repository allowlist. The optional example only filled an input. The original owner failure has no captured URL, HTTP response or quota headers, so its specific cause remains unconfirmed.

Pass 17 accepts github.com with or without HTTPS, optional www, a trailing slash or .git, simple fragments, the README tab and /tree/branch including slashes. A conflicting branch field fails explicitly. File links, unrecognized queries, credentials, other hosts and unsafe paths remain invalid. A folder under /tree/ cannot reliably be distinguished from a slash-containing branch. The entire suffix must resolve as a branch. No fallback to a different commit.

Anonymous rate limits remain material. Two 32-request scans can exceed GitHub's typical 60/hour per IP. A 429 or exhausted 403 now indicates the limit and displays reset time if available. A denied 403 without headers is ambiguous. Retry is manual. No sign-in, API key or proxy. The [file and tree limits](GITHUB_INTEGRATION.md) still apply. A repository with no supported declarations gets a separate state. The animation tracks active work, reports actual stages and file position, and stops moving with reduced motion.

## How to interpret a card

1. Confirmed groups use explicit expectations and retain role, setting, context and expected/observed data. Inspect each location. A configured check can override what might otherwise look like a literal bypass. Correctly matched declarations stay out of the findings list.
2. Potential findings include direct unresolved references. For nonzero whole-value CSS literals, require one matching candidate and evidence from at least two other selectors using that token on the same property in matching enclosing contexts. Alternatively flag a repeated hex color on at least three distinct selectors for the same property and context in the stylesheet defining the unique matching token. These are review hypotheses. Imports, scope or intentional exceptions can invalidate them. Alias resolution is bounded. Exceptions recorded in discovery remove the corresponding potential occurrence from the current view. They cannot suppress enforcement.
3. Ambiguous values, unsupported calculations and ordinary zero spacing do not independently qualify. Full observations, diagnostics, coverage, inventory and existing review controls remain in Discovery report. Its technical potential count includes lower-evidence observations. No recall or precision estimate follows from fewer cards.
4. Previews compare values and available theme evidence. High confidence supports a direct copy. Reviewable changes require human confirmation. Missing evidence can withhold the correction. Preserve priority flags. A patch is feasible only with complete pinned file text, validated edit ranges, nonoverlapping changes and independent diff verification. The worker discards full source, retaining short excerpts. No patch, GitHub writes or automated edits are offered.

## Live browser observations

Linux Chromium, built static files served over isolated HTTPS with the proposed security headers. One page switched from the demo through these projects in order. Each new URL field was empty. Worker times exclude initial download. Requests count application fetches across test infrastructure, not guaranteed GitHub quota units.

| Entered URL | Revision | Requests | Worker ms | Analyzed / eligible | Observations | Primary cards |
|---|---|---:|---:|---:|---:|---|
| https://github.com/farahzn/recruiter-intelligence-workspace | cc3d68c | 32 | 5310 | 534 / 579 | 474 | 1 review, 4 locations |
| github.com/necolas/normalize.css | fc091cc | 4 | 1212 | 7 / 9 | 9 | 0 |
| https://github.com/kevquirk/simple.css/tree/main | b9f70e1 | 5 | 1246 | 110 / 207 | 193 | 0 |
| https://github.com/oxalorg/sakura | 1eab9fd | 12 | 2054 | 369 / 389 | 389 | 0 |
| https://github.com/farahzn/intentline-design/tree/feature/pass-15-release-readiness | d1eb693 | 19 | 3413 | 191 / 206 | 110 | 0 |

All five returned actual results. All had unresolved values and showed partial analysis. No public project produced a confirmed finding. At [the first Workspace source](https://github.com/farahzn/recruiter-intelligence-workspace/blob/cc3d68c5f78206f63960cc164463859fffce7c6d/src/style.css#L48) the background matched --wash. Verified the pinned href, swatches, user-confirmed clipboard output, report download and one separate review export. This checks mechanics without asserting a semantic requirement. The initial peer-only rule missed this pattern. The repeated-color rule was added after examining this case, making it a regression case rather than independent validation.

The built-in Market project ran the real engine without API requests. Five confirmed occurrences formed four cards, plus one review card. Two checks matched. The partner logo exception stayed outside the primary view. Verified theme change, source expansion, copy, export and discovery reimport. A separate mocked GitHub repository with a valid token reference produced the clean state. A partial single match produced no card. Mocked worker tests cover cancellation, retry, switching and inert untrusted content. A standalone archive rehearsal separately ran verify_beta.py with real Workspace retrieval and temporary HTTPS hosting. No Vercel origin was created.

## Engineering and product decision

Clean install, typecheck, 37 engine tests, 31 root tests, production build, five Python study tests and CLI drift passed locally. Drift matched 21 with zero findings and diagnostics. npm audit found zero vulnerabilities. Verified 29 registry signatures and 16 attestations. Vite warned about Lucide use-client directives. Both Vercel configurations passed the published schema. Chromium smoke covered 1280, 375 and 320 px and both trial orders. Sampled axe checks reported no violations on entry, demo and live results. The rehearsal caught a blocked inline font. The font policy now permits data fonts and same-origin assets. Browser automation cannot establish accessibility conformance.

- **Purpose** — One actionable Workspace pattern replaced hundreds of observations on the first screen. Semantic usefulness across other systems needs independent labels.
- **Functionality** — Public reads and local decisions worked within bounded support. Validate the approved Vercel alias signed out, including its access policy, downloads and clipboard. Check the exact branch SHA against hosted CI.
- **Perfection** — Test unaided comprehension of partial results, copy confirmation and review recovery. Native Safari, assistive technology, physical devices, human usability and production traffic remain unverified.
