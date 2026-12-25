# Pass 12 review usability

## Demonstrated tasks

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
