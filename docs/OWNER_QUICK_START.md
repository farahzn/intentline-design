# Start in your browser · Pass 16

Open the private Studio preview provided with this build. You need a current browser with JavaScript and internet access for public scans. No installation, account, keys or report download.

1. Paste **https://github.com/farahzn/recruiter-intelligence-workspace** into **Public GitHub repository**. Leave the branch blank. Choose **Analyze repository**. For a smaller test use **Use a public example** then analyze.
2. Check the commit, parsed files, unresolved counts and skipped items. A partial result covers only the displayed scope. GitHub may limit repeated attempts. Use **Cancel** to stop or **Retry** after correcting a problem.
3. In **Discovery review**, search for `--wash`. At revision cc3d68c, open the background #fafafa pattern and its file. Compare the values and choose **View source on GitHub**. Return to Studio. An equal color cannot prove intent.
4. Only when you can justify the role, enter a rationale, choose a proposed token, select **Propose expectation**, then **Copy fix**. For practice use a test rationale, paste into a scratch note and clear the decision. No code is changed. Unsupported matches have no correction.
5. Export recorded reviews before leaving. To **Restore review**, rerun the same scope on the same branch and commit. A moving branch may prevent recovery. A review export is not a standalone scan.
6. For confirmed findings choose **Inconsistency explorer** on a configured project. To see cross-theme evidence without a project, choose **Analyze another repository**, then **Enforcement sample**, **Invisible**, and the final row. Check the recommended token. **Import report** remains in the header.

For Intentline itself, use https://github.com/farahzn/intentline-design and enter `feature/pass-15-release-readiness` under **Branch and exclusions** to reproduce the measured scan. The tested default branch has no supported files.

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
