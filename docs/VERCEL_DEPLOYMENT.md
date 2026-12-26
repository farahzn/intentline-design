> Historical plan. Use the [GitHub Pages release guide](GITHUB_PAGES.md) for v0.1 Beta.

# Intentline · Standalone beta

The build is static. A visitor opens one HTTPS origin in a current browser. No visitor account, extension, installation or API key is required. GitHub public analysis runs on the visitor's device. The hosting provider sees asset requests. GitHub receives the public repository requests. A demo works without contacting GitHub. No shared quota proxy, backend, database, model or preview service is involved.

## Approval and plan

**Do not run a deployment command until the owner approves public access and confirms eligibility.** Vercel's [terms §4](https://vercel.com/legal/terms) restrict Hobby to personal or non-commercial use. A free beta does not by itself establish eligibility. If commercial or uncertain, stop and get a plan decision. Do not select a paid plan or trial. Review [Hobby limits](https://vercel.com/docs/plans/hobby) and content-use terms before upload. A Vercel operator needs an account. Visitors do not.

## Reproducible project settings

| Setting | Value |
|---|---|
| Source | farahzn/intentline-design, feature/pass-19-scan-reliability, exact approved green SHA |
| Root directory | Repository root, leave blank |
| Framework preset | Other, no auto-detection |
| Node | 24.x |
| Install | `npm ci --ignore-scripts` |
| Build | `npm run build` |
| Output | `apps/studio/dist` |
| Environment variables | None |
| Routing | Root / only. Serve /assets/* directly. No SPA catch-all, redirects, Functions or custom domain |
| Git deployments | Disabled by vercel.json. Use manual deployment from the approved checkout |
| Access | Public production URL only after approval. Keep other deployments protected |

Use Vercel CLI from a clean checkout. Select a personal Hobby scope, a new unlinked project, and the settings above. Avoid importing via the Git dashboard before approval since that can trigger deployment. Operator commands after approval:

```sh
git switch feature/pass-19-scan-reliability
git rev-parse HEAD
git status --short
npm ci --ignore-scripts
npm run check
npx vercel login
npx vercel link
```

Compare HEAD with the approved commit and stop on differences or unexpected files. Confirm the linked project, scope, limits and Node settings in Vercel. Only under the approved release decision run `npx vercel deploy --prod`. Do not enable automatic deployment. Record the deployment ID, source SHA and assigned stable project URL ending in .vercel.app. Never send a dashboard URL or a protected deployment URL to participants.

For a source-free deployment the supplied static archive contains a separate vercel.json configured for prebuilt files in public/. Extract into a fresh empty directory, run `npx vercel link` and the same approved deployment command from that directory. Use Other, no install or build, and output public. Do not mix the two configurations. Both use the same security headers, immutable hashed assets and root HTML. No client secrets belong in either artifact.

## Acceptance and rollback

1. Open the production alias in a fresh signed-out profile, including mobile. Reject any sign-in challenge, worker MIME error, CSP failure or dependence on a development origin. Verify hard refresh, local fonts, demo and the network panel. Only GitHub REST and pinned raw file calls should leave the origin during public scans.
2. With Playwright 1.56 and Chromium installed in the QA checkout, run `python3 apps/studio/verify_beta.py https://YOUR-APP.vercel.app` against the approved URL. This uses a fresh browser, grants test clipboard access, downloads JSON in a temporary profile and consumes three REST requests and up to 32 raw file reads. The upstream fixture can change. Inspect its new revision before updating any expected value.
3. Open the pinned GitHub link manually. Confirm the declaration, compare the colors and paste into a scratch document. Repeat without clipboard permission. Verify export, reimport, restore and repository switching. Test Safari and mobile devices. Record evidence before sharing.
4. If checks fail, remove the public alias or restrict access immediately. Use Vercel rollback to the last verified deployment if one exists. Reverify the alias and never rewrite Git history.

The local HTTPS rehearsal and hosted GitHub CI are separate from a real Vercel deployment. Provider routing, protection, CDN behavior, plan eligibility and visitor access require verification on the actual owner-approved origin.
