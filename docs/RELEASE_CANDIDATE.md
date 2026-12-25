# Pass 14 · Internal Studio trial candidate

**GO for supervised evaluation with synthetic examples. NO-GO for a public MVP.** No independent sessions were supplied. This candidate follows the Pass 11 comparison lineage through Pass 13 at 65e5942. The original Pass 11 implementation remains separate. No decision to merge either branch is implied.

## Prepare and verify

Use a fresh checkout of the exact review SHA, Node 24, npm and Python 3.12. Choose an unused directory outside the checkout. Run these commands from the repository root in a POSIX shell with Playwright available.

```sh
out=$(mktemp -d)
npm ci --ignore-scripts
npm run check
npm audit
npm audit signatures
python -m unittest discover -s scripts -p 'test_*.py'
python scripts/study_package.py "$out/study.zip"
python -m zipfile -e "$out/study.zip" "$out/trial"
export STUDIO_DIST="$out/trial/dist"
for engine in chromium webkit firefox; do
  STUDIO_BROWSER="$engine" python apps/studio/smoke.py || exit 1
done
```

The packager requires a clean working tree and reads the just-built output. It does not rebuild or attest provenance. Keep the clean build and packaging steps together. The archive includes the browser app, synthetic samples, font licenses, participant tasks, local startup instructions and a SHA-256 manifest. The CLI, private study responses, facilitator scoring key and external project reports are excluded. Compare the printed commit to the intended SHA and verify the archive digest before sharing. A checksum alone cannot authenticate its sender.

Use the loopback address in START.txt. No deployment, package publication, telemetry or external participant invitation is part of this procedure. Stop the local server with Ctrl+C. Withdraw a failed candidate, preserve the original report and review export privately, and prepare a fresh archive from the last reviewed SHA. Never treat a review export as enforcement configuration.

## Evidence and limits

- **Purpose.** Two scripted routes cover finding a role mismatch, comparing themes, locating source files, ambiguity in both review views, and a frozen derived gap. A program can follow these routes. Independent comprehension, decision quality and time savings remain unknown.
- **Functionality.** Local clean installation, strict checks, production builds, 50 Node tests and four study-tool tests passed. The enforcement smoke check matched 21 declarations with zero drift or diagnostics. Local Chromium exercised 1280, 375 and 320 CSS pixels and both scripted task orders. The rehearsal rejects external browser requests and restores the decision in a fresh context. Check hosted browser results for the exact commit before distributing any archive.
- **Perfection.** The external expanded view had zero automated axe violations at 1280 and 320 CSS pixels. This narrow result cannot establish accessibility conformance. Manual screen reader, physical device, zoom and forced color checks remain open.

## Release blockers

| Priority | Evidence or open question | Exit condition |
| --- | --- | --- |
| High | No independent results or semantic sign-off | Run the [consented study](USABILITY_VALIDATION.md), validate labels with maintainers and investigate wrong decisions, lost work and incorrect beliefs about enforcement. |
| High for team enforcement | GitHub reported main as unprotected during this pass. The push workflow does not exercise PR approval. | Decide the integration lineage, review the full change set and verify required checks, independent approval and bypass rules with the repository owner. No permission changes were made. |
| High | Real assistive technology and interruption recovery remain unverified | Demonstrate the full review workflow with screen readers and physical devices. Verify users understand the need to export. |
| Medium | Branding choices are provisional and derived checks require supplied evidence | Review visual direction and ensure trial participants understand coverage and evidence limits. |

The GitHub workflow builds a separate trial archive on its runner and tests the extracted app. Local and hosted archive hashes can differ across build environments. No release tag or production artifact is published.
