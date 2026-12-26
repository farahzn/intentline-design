> Historical plan. Use the [GitHub Pages release guide](GITHUB_PAGES.md) for v0.1 Beta.

# Pass 18 · Current release plan

Use the [Vercel candidate instructions](VERCEL_DEPLOYMENT.md) for feature/pass-18-experience-refinement. Public deployment requires explicit approval and an eligible plan. The earlier Cloudflare proposal below is historical.

# Pass 16 · Release plan

**Controlled trial GO. Public MVP NO-GO.** Use the [owner instructions](OWNER_QUICK_START.md) and [readiness assessment](FINAL_READINESS_REPORT.md). Keep the first trial local with synthetic data. Never collect actual repositories or individual notes in the public project.

## Decision gates

1. **Owner and facilitator.** Check the archive against the trusted digest, start and stop it on a Mac, and verify import, recovery and browser downloads in Safari and Chrome. Record any blocker before inviting people. Use [the participant protocol](USABILITY_VALIDATION.md). Stop a trial on lost work, wrong associations, inaccessible controls or unintended disclosure.
2. **Public local MVP.** Obtain independent feedback on both task orders, including whether people understand advisory decisions, unresolved checks and the limits of discovery. Validate representative semantic labels with maintainers. Test keyboard, screen readers, zoom, forced colors, interruption recovery and physical devices. Investigate incorrect outcomes and retest fixes. Confirm owner approval of scope, identity, distribution rights, privacy wording and support instructions. Verify candidate-specific CI, security, artifact integrity and rollback before any public release.
3. **Integration.** Keep feature/pass-16-repository-intelligence as the candidate. Diff the full candidate against main and request review only when authorized. Preserve the alternate Pass 11 branch for reference. Review policy, baseline and workflow changes independently. The initial workflow installation needs explicit review of the checker itself. Rebuild and reverify after any change. No automatic merge or publication.
4. **Team enforcement only.** Required checks, protected branches, independent baseline approval, ownership and bypass controls are essential for claims of tamper-resistant governance. A personal local evaluation needs none of those assurances. A public local tool still needs a reviewed release process. Enterprise accounts, SSO, centralized storage, audit services and a hosted backend are outside MVP scope.

## Optional free static preview

Cloudflare Pages Free is technically suitable for a separate, disposable preview project. No project, account connection, upload or deployment was created. Verify current plan terms and obtain approval before connecting the public repo. Treat every preview URL as public. Use synthetic data only. CLI and study files remain offline.

| Setting | Value |
| --- | --- |
| Repository | farahzn/intentline-design |
| Project | Dedicated evaluation project only, separate from a future production site |
| Branch | feature/pass-16-repository-intelligence at the verified SHA. Use this as the dedicated project's deployment branch. Disable builds of other branches. |
| Framework preset | None |
| Root | Repository root (leave blank) |
| Build system | Pages v3 with NODE_VERSION=24.22.3 and SKIP_DEPENDENCY_INSTALL=1 |
| Build command | `npm ci --ignore-scripts && npm run build` |
| Output | `apps/studio/dist` |
| Runtime | HTTPS at origin root, no Functions, secrets, database or redirects. Allow GitHub REST over HTTPS for public scans |

The local production build uses root-relative assets. Hosting it under a subpath would require separate configuration and verification. Pages' free limits checked for this assessment were 500 builds per month, one concurrent build, 20 minutes per build, 20,000 files and 25 MiB per asset. The local bundle fits the file limits. Hosted build duration and availability remain untested. See [limits](https://developers.cloudflare.com/pages/platform/limits/), [build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/) and [build image](https://developers.cloudflare.com/pages/configuration/build-image/).

If approved, verify the host checked out the reviewed SHA before distribution. Confirm HTTPS, local fonts, sample switching, file import, offline review restoration, network behavior and small-screen navigation. Browser-only processing does not remove trust in hosted scripts. Use the local build for private data. If a candidate fails, stop distribution, disable the preview and return to a previously verified archive and matching reports. Preserve the failed SHA and redacted reproduction details. No history rewrite is needed.

## Repository preview gate

For a personal preview, serve only the compiled dist directory. In hosting policy allow same-origin scripts and module workers (`worker-src 'self'`), same-origin fonts and `connect-src 'self' https://api.github.com https://raw.githubusercontent.com`. Serve worker JS with a JavaScript MIME type. Keep hashed assets available when changing versions and avoid caching stale HTML. The worker is about 3.67 MB before compression. No application server or API token is required. GitHub's shared anonymous quota can prevent even a second large scan. See [limits and failure behavior](GITHUB_INTEGRATION.md).

Before public use verify cancellation, rate exhaustion, links and clipboard on the actual HTTPS origin, check bundle licensing, and run independent first-use tasks on a small public repo with owner permission. Ask users to distinguish a match from a confirmed violation and recover from an incomplete scan. Keep the synthetic study separate. No preview host has been provisioned.
