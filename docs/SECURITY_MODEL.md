# Repository analysis security model

The browser is the trust boundary. Studio's own build and hosting origin must be trusted. There is no analysis service, database, token exchange, telemetry or write API. Public scans contact api.github.com directly. GitHub and network intermediaries can observe requests, IP and repository identifiers. Requests omit credentials and referrers, disallow redirects and use no-store. Following a source link opens GitHub separately with normal browser account settings. Avoid private identifiers and use local CLI scanning for confidential work.

## Untrusted data

- Accept a restricted repository name and branch. Build fixed REST routes and validate response shapes, path components, commit and blob identifiers. Trust GitHub over HTTPS for object integrity. We do not independently recompute Git object IDs or verify authorship.
- Parse strings with PostCSS and the TypeScript AST using an in-memory compiler host without module resolution. Never run retrieved scripts, load stylesheets, evaluate JavaScript, install target packages or follow imports. Treat intentline.json as data. Duplicate and prototype-sensitive keys are rejected. Baselines and enforcement controls are never applied by the browser.
- React escapes excerpts and labels. Value indicators accept restricted hex colors and bounded numeric pixel widths. Correction text uses constrained CSS identifiers. Only a user click writes a declaration to the clipboard. Review the surrounding code, scope and priority before using it. Pinned links use noreferrer and noopener.
- The worker terminates after use. Studio retains evidence and short excerpts in memory for the active scan. No source persistence is requested. Clipboard, downloads, browser history and exported evidence may outlive the session. Treat review files as sensitive. Matching a report digest checks association, not reviewer identity.

## Resource controls and residual risks

[Network and file budgets](GITHUB_INTEGRATION.md) bound inputs. A conservative brace counter stops above depth 96, including braces in comments and strings. Config supports up to 500 expectations, 10 settings and 20 themes. Display up to 1,000 observations, 40 issue details and 240 characters per excerpt. Reject over 5,000 token records, over 1,000 discovery diagnostics or combined enforcement results, and oversized reports using a structural budget and a three-million-character serialization cap. Worker isolation and timeouts reduce UI blocking. They cannot guarantee a browser heap limit, prevent every parser denial of service or protect against misleading source text. Close the tab on memory pressure. Avoid hostile repositories. Keep parser dependencies and browser engines patched and test pathological expansion before broad exposure.
