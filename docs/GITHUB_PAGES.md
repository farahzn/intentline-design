# Intentline v0.1 Beta · GitHub Pages

Target after approval: https://farahzn.github.io/intentline-design/

This is the active deployment guide. It supersedes Netlify and Vercel instructions. No site is published by a push, PR or merge. Pages was disabled during preparation.

## Integration and owner actions

1. Continue [PR #1](https://github.com/farahzn/intentline-design/pull/1). Preserve the alternate Pass 11 branch and use the canonical comparison lineage already in Pass 20. Do not merge intermediate branches. Recheck ancestry and the entire cumulative diff, especially governance, workflows and baseline files.
2. Follow [the current governance policy](BASELINE_GOVERNANCE.md). An eligible solo owner can record a revision-specific decision on the PR. All other protected changes require an eligible independent review. Rerun Governance, check the exact SHA and require passing engineering checks. After explicit owner authorization use a merge commit to preserve history.
3. After the approved merge, verify the Intentline run on main. Copy the full 40-character main commit SHA. A feature SHA is not the merged SHA. Obtain separate owner authorization for public publication of this exact revision.
4. In [Settings → Pages](https://github.com/farahzn/intentline-design/settings/pages) choose **GitHub Actions** as the source. Keep the default github.io domain and HTTPS. Do not enable a second deployment workflow. In Settings → Environments restrict **github-pages** deployments to main and use appropriate deployment protection where supported. Do not require a separate reviewer in solo mode. Verify Actions can run the pinned GitHub actions. No custom secret, PAT, environment variable, paid service or server is needed.
5. In [Actions → Intentline](https://github.com/farahzn/intentline-design/actions/workflows/intentline.yml) choose **Run workflow**, select **main**, paste that exact SHA into **approved_sha**, and run once. Approve the environment deployment if prompted. Manual dispatch is a publication request. The dispatch gate checks the original GitHub actor ID against the owner and requires the same triggering actor on reruns. A different actor fails the manual workflow. The SHA gate prevents accidental revision mismatch. It cannot authenticate the owner's consent by itself.
6. Verify the deployment URL signed out. Test a hard refresh, the saved example, imports and an unrelated public scan in Safari and Chrome. With Playwright 1.56 and Chromium installed, run `python apps/studio/verify_beta.py https://farahzn.github.io/intentline-design/`. Check source links, clipboard and JSON export. Do not share until verified. For a serious failure unpublish in Pages settings. Revert via a reviewed PR and publish a new approved main revision.

## Build and tests

Use Node 24, Python 3.12 and the repository root. Run `npm ci --ignore-scripts`, `npm run check`, `python -m unittest discover -s scripts -p 'test_*.py'` and `python apps/studio/smoke.py`. Repeat the last command with STUDIO_BROWSER set to webkit and firefox. Smoke serves a copy of the build exclusively at /intentline-design/. The build uses relative Vite URLs for the entry, fonts and worker. Navigation stays on a single HTML document. No rewrite, root domain, auth service or preview URL is required.

Actions packages the allowlisted apps/studio/dist files, extracts and tests the trial, then stages only its dist directory for Pages. No participant materials, study tools or repository checkout enter the deployment. Only the separate publish job receives pages write and OIDC permissions. GitHub Pages controls HTTP caching and response headers. A production HTML meta policy limits connections to this origin, GitHub REST and raw content. It cannot set frame-ancestors or custom server headers. Project sites share the owner's github.io origin. Avoid hosting untrusted scripts there.

## Pass 20 rehearsal

Local HTTPS under /intentline-design/ with no root assets passed a hard refresh, real saved example, exact pinned Workspace line 48, clipboard, export and reset. The expanded example matched its banner at 1160, 348.75 and 297.59 CSS pixels on 1280, 375 and 320 pixel viewports. The correction and source blocks each filled the inner width. Three subsequent default scans in Chromium recorded the following worker times. Each used three REST calls plus bounded raw file downloads.

| Project | Revision | Seconds | Analyzed / eligible |
|---|---|---:|---:|
| jenil/chota | 7d780731 | 1.912 | 129 / 184 |
| kevquirk/simple.css | b9f70e17 | 1.310 | 110 / 207 |
| kognise/water.css | d950cbc9 | 1.794 | 53 / 101 |

These scans had partial coverage. See [Pass 19 limits](PASS_19_VALIDATION.md). The HTTPS rehearsal does not verify the public Pages origin, GitHub CDN, native Safari, or consumer IP quotas. The saved example is bundled, requires zero GitHub calls and works after Studio loads. External source navigation still requires network access.
