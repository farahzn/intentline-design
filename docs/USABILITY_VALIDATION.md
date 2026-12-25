# Studio usability validation

## Pass 14 · Recording independent evidence

**No independent sessions recorded.** The template has only a header. Browser rehearsals and synthetic test inputs are excluded from the study. Use the [trial package procedure](RELEASE_CANDIDATE.md) and the scoring key below. Keep all completed CSVs outside the checkout.

Use one anonymous session code and order A or B per participant. Record one row for each attempted task in the [original template](study/RESULTS.csv). Use these task identifiers in participant sheet order.

| ID | Task | View |
| --- | --- | --- |
| roles | Compare roles and themes | explorer |
| location | Find source and return | explorer |
| white | Investigate shared backgrounds | A patterns, B occurrences |
| gap | Locate repeated spacing | A occurrences, B patterns |
| badge | Explain setting difference | actual view used |
| draft | Recover the unfinished note | actual view used |
| restore | Export and recover the same flag | actual view used |

Use lowercase view values. Record elapsed seconds, nonnegative integer counts for help requests, incorrect decisions and lost edits, and optional confidence from 1 to 5. Outcomes are independent, assisted, incorrect or abandoned. A participant who completed a task with facilitator help is assisted. Record voluntary use of the guide separately in redacted notes. Missing tasks stay absent. Do not assign success to an unattempted task.

Run `python scripts/study_results.py /private/path/results.csv`. The output separates task and order, counts outcomes, reports missing tasks among recorded sessions and calculates median seconds only for independent completion. A null median means no such completions. Totals exclude participant IDs and free text. Treat small groups as sensitive. Review the anonymized context separately before comparing results. This utility cannot establish consent, identity, independence or semantic correctness.

## Pass 13 · First-use study

**Participant count 0.** No independent participants were available in the development session. The following is a runnable protocol. No user success rate, preference or time savings can be inferred from automated runs.

### Facilitator setup

Build with `npm ci --ignore-scripts` and `npm run check`. Serve the production output locally with `python -m http.server 4173 --bind 127.0.0.1 --directory apps/studio/dist`. Start each participant in a fresh browser context at http://127.0.0.1:4173. Use a standard browser download directory that participants can access. No external account or real project files are needed.

Share only the [participant tasks](study/TASKS.md). Obtain consent for anonymous task notes. Do not record the screen, source data or identities. Alternate orders A and B across independent participants. Include first-time developers, design-system maintainers and people using assistive technology. Use a fresh copy of the [blank observation sheet](study/RESULTS.csv) outside the repository. Do not commit individual responses.

Start the timer after reading each task. Stop when the participant gives an answer or abandons the task. Record independent completion, assisted completion, incorrect completion or abandonment. Mark any prompt or guide use. Compare outcomes per task across orders before comparing median times among correct completions. Report sample sizes and missing responses. Watch for silent data loss and mistaken beliefs that a click changes a repository.

### Facilitator scoring key

- Muted text uses a border role. Light values match. Dark changes from #475569 to #CBD5E1. High contrast lacks the replacement. Confidence is withheld. Caption.css and Badge.css are valid sources.
- White backgrounds and 8px gaps each occur in Card.css and Menu.css. Two candidates match white. Even the single 8px match needs independent intent.
- The badge matches 6px by default. The wide setting requires 26px. An export and restoration in the same discovery sample recovers the flag. No source, policy or baseline changed.

### Engineering observations

The first narrow layout orphaned the file icon. The search label ran into the placeholder on desktop. Grouping the file metadata and separating the label fixed both. At 320px the filter controls pushed the first pattern below the initial viewport. Jump to results now focuses its disclosure. Back to findings restores the selected row on narrow screens. These are inspection findings.

The browser suite checks guide dismissal and return focus, reduced motion, six sample occurrences in four patterns, search, empty-state guidance and switching back to enforcement. Run the existing smoke suite below. Physical-device touch, screen readers and human comprehension remain pending.

## Pass 12 · Demonstrated tasks

Run `npm ci --ignore-scripts` and `npm run check`. With Playwright and its browsers installed, run `python apps/studio/smoke.py` with STUDIO_BROWSER set separately to chromium, firefox and webkit. The production Studio suite uses 1280, 375 and 320 CSS pixels.

| Risk | Reproduction and expected behavior |
| --- | --- |
| Lost edits | Type a rationale, filter it out and choose Show drafts. Reopen the source. Its text remains, and export requires recording or discarding edits. |
| Accidental replacement | Record a proposal, then cancel Restore sample. The original decision remains available. |
| Incorrect restored decisions | Export, clear and restore. Verify the decision count. Alter a proposal or token role in a copy. Studio rejects the mismatched pair and preserves active work. |
| Mistaken scalar replacement | Import the [spacing example](DISCOVERY_INTELLIGENCE.md). Search by citation. Inspect the 6px and 26px comparison. There is no scalar proposal action for this occurrence. |
| Lost keyboard position | Clear a proposal while filtering to proposals. Focus returns to the decision filter. |

The initial round trip exposed a field-order failure in restored proposals. Canonical serialization now compares object content while preserving array order. An external Chromium exercise verified export, reload, report import and restoration of a flagged occurrence at 1280px and 320px. See [measurements](REAL_WORLD_VALIDATION.md).

## Human validation still required

No human participants or independent sign-off. Browser automation checks task completion paths. It cannot measure comprehension or human effort.

1. Recruit maintainers and people unfamiliar with Intentline. Use authorized samples with independently labelled cases. Keep the labels hidden from participants.
2. Alternate which view participants see first. Use matched but distinct cases for the second view to reduce recall effects. Start each trial on an imported report with filters cleared.
3. Ask participants to locate repeated spacing, explain the differing setting, identify ambiguous candidates, document one exception, export and resume. Ask what changed in their repository. The correct answer is nothing.
4. Record elapsed time to each correct outcome, incorrect decisions, lost work, requests for help and abandoned tasks separately. Compare paired completion and error rates before interpreting time differences. Do not retain source or sensitive review text.
5. Repeat with keyboard alone, VoiceOver on iOS Safari and NVDA on Windows Firefox where available. Check disclosure announcements, warning dialogs, draft recovery, restored status, download handling and focus after filtering. Test physical-device interruption and return.

Investigate any silent data loss, incorrect proposal association or mistaken belief that an exception suppresses CI before expanding access.
