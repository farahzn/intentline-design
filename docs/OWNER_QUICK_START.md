# Intentline · Owner walkthrough

Open the Studio URL in a current browser. Visitors need no installation or account.

1. Select **Explore synthetic demo**. Filter by Color, Spacing or Semantic tokens. The older samples are in **Quick guide**. Compare the checkout and save button colors, open **View source** to see both locations and preview the proposed fix. Inspect the caption's different text and border roles in Dark. Open the icon role preview for **How to fix** and **Copy fix**. Paste it into a scratch note.
2. Select **Analyze another repository** and paste https://github.com/farahzn/recruiter-intelligence-workspace. Select **Analyze**. Use **Cancel** to stop. If GitHub limits requests, wait for reset or explore the demo.
3. At revision cc3d68c the background card groups four occurrences. Open **View source on GitHub** and compare the pinned declaration. **Preview fix** lets you copy a draft only after checking whether --wash should control the color across themes. No files change.
4. **Discovery report** shows scope, skipped work, tokens and observations. **Export report** downloads a JSON snapshot. **Import report** opens its discovery section for review, without recreating the live cards or GitHub links. The existing 1 MiB and 1,000-row import limits apply, so large exports may be inspection-only.
5. Record a decision under **Discovery review**, then **Export review** separately. Restore it with the matching discovery report or an identical rescan. Save before switching repositories. Use **Back to findings** to return without losing decisions.

Under **Public examples**, select a repository to fill the URL. Open **Branch, scope and exclusions** to limit the scan to a folder such as `src`. For a small scan use https://github.com/necolas/normalize.css. A partial result without cards is not proof of full consistency. For Intentline itself use https://github.com/farahzn/intentline-design/tree/feature/pass-15-release-readiness. The tested default branch has no supported files.

## Earlier offline trial and optional CLI

The following instructions concern the separate Pass 15 archive. They are unnecessary for the browser preview.

# Intentline on your Mac

Allow about one session for the guided tasks. Start with the sample files only. You need Python 3 for the local server and Safari or Chrome. The scanner is optional. No accounts, paid services, API keys or database are needed to run the trial.

These shell commands were exercised in a Linux test directory using Python 3.12, Git, Node 24 and npm 11. Native macOS, Safari and branded Chrome remain owner checks. Playwright WebKit and Chromium are separate test environments.

## Download and start

1. Download **Intentline-trial.zip** and **SHA256SUMS** from the Pass 15 delivery into Downloads. Keep the names exactly as shown. This is a separate trial archive from GitHub's source ZIP. If Safari expands the ZIP, retain the original ZIP and move any previous extracted folder aside.
2. Open Terminal. If Python 3 is missing, install it from [Python for macOS](https://www.python.org/downloads/macos/). Verify the file before extracting.

```sh
cd "$HOME/Downloads"
shasum -a 256 -c SHA256SUMS
```

Continue only if you see `Intentline-trial.zip: OK`. A mismatch means you need a fresh matching pair. In the same window run

```sh
python3 -m zipfile -e Intentline-trial.zip Intentline-trial
cd "$HOME/Downloads/Intentline-trial"
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Leave Terminal open. In Safari or Chrome visit [http://127.0.0.1:4173](http://127.0.0.1:4173). The address is local to your Mac. Open this address instead of double-clicking index.html. If port 4173 is busy, stop the earlier trial server before restarting.

## Explore and resume

- Open **Quick guide**. Choose **Import report** and select `Downloads/Intentline-trial/samples/sample.json`. Expect 14 findings in six groups. Select **Invisible**, then `--text-muted`. Compare roles, Dark and High contrast, and the source locations. Press Escape to return to the selected finding.
- Import `samples/discovery-sample.json`. Expect six observations in four patterns. Search for `6px`. Expand the pattern, then its source. The badge matches at default and differs at wide. Add a rationale and choose **Flag for review**.
- Choose **Export review (1)**. If export is disabled, use **Show drafts** and record or discard unfinished edits. Keep the download and original report private. This action changes no CSS or CI settings.
- Reload the page. Confirm leaving only after the download has finished. Import the same discovery JSON, choose **Restore review**, then select the downloaded review. Choose **Flagged** in the decision filter and check your note. A changed report can invalidate restoration. The review file belongs in Restore review, not Import report.
- For supervised sessions, give participants TASKS.md in the extracted folder. Keep facilitator notes outside the repository.

## Stop and restart

After exporting, press Control+C in the server's Terminal window. To restart, open Terminal and run

```sh
cd "$HOME/Downloads/Intentline-trial"
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Refresh the same browser address and restore saved decisions as above.

## Optional local CLI

Use a second Terminal window with Git, Node.js 24 and npm installed. This separate source checkout and installation require internet access. Start without an existing Downloads/intentline-design folder. Clone the evaluation branch once.

```sh
cd "$HOME/Downloads"
git clone --branch feature/pass-15-release-readiness --single-branch https://github.com/farahzn/intentline-design.git
cd intentline-design
git rev-parse HEAD
```

Compare the printed commit with the `commit` in the trial's manifest.json. Stop on a mismatch. Run the following in that checkout. The two output names must be safe to overwrite.

```sh
npm ci --ignore-scripts && npm run build
node scripts/discover.mjs --root . --json > "$HOME/Downloads/intentline-discovery.json"
node scripts/drift.mjs --json > "$HOME/Downloads/intentline-enforcement.json"
```

The first command builds the engine and Studio. The next scans the current local repository's supported CSS. To scan your project, replace the dot after `--root` with its quoted absolute path, keeping the terminal in Intentline. The final command runs Intentline's own configured checks. Scanning another directory never creates its enforcement policy. Import either JSON file from Downloads. Keep proprietary reports local. Studio limits imports to 1 MiB and 1,000 observations or findings plus diagnostics. Narrow discovery to a subdirectory if needed.
