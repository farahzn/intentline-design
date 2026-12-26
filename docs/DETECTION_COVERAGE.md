# Pass 10 · Detection coverage

## What the counts mean

The external trial used the Pass 09 isolated revision cc3d68c5f78206f63960cc164463859fffce7c6d and previously recorded upstream assertions. No new role labels were inferred. The original 349 rule-owned declarations are the comparison denominator. Pass 10 narrows eligibility to selected properties or standalone references. Static analysis means resolving the supported value or reference. Confirmed violations require separate enforcement.

| Scope | Files | Encountered | Eligible | Analyzed | Unresolved | Observations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Board stylesheet | 1 | 120 | 37 | 31 | 6 | 17 |
| Showcase stylesheet | 1 | 229 | 94 | 89 | 5 | 65 |
| Original pair together | 2 | 349 | 131 | 120 | 11 | 82 |
| Token definitions | 1 | 41 | 0 | 0 | 0 | 0 |
| Application stylesheet | 1 | 1,205 | 445 | 414 | 31 | 389 |
| Default CSS scan | 4 | 1,595 | 576 | 534 | 42 | 471 |
| CSS plus opt-in TSX | 16 | 1,608 | 579 | 534 | 45 | 474 |

Rows overlap. The original pair was measured inside the four-file scan so shared definitions remained available. Of the original 349, discovery analyzed 120 (34.4%), left 11 unresolved and excluded 218. Pass 09 explicitly checked two and resolved one (0.29%). These figures measure different tasks. Discovery did not validate 120 design decisions.

The default scan collected 53 distinct CSS names. It produced 164 potential value matches, 199 spacing and 66 color observations without candidates, 30 unsupported values and 12 ambiguous references. Zero missing references appeared in this snapshot. Synthetic tests cover missing references and cycles. The optional 12 TSX files yielded 13 object fields, three eligible and unresolved, plus three skipped style objects. Skipped objects do not contribute fields. No additional TSX accuracy is claimed.

## Accuracy and effort

No selector configuration was used for discovery. The comparison used the same two explicit gap expectations as Pass 09, two base tokens and one maximum setting overriding both lengths. The slider changes from 4 to 24px, and the badge uses a 2px increment. These are upstream test values, not separate themes.

| Labelled case | Base | Maximum | CLI result |
| --- | --- | --- | --- |
| Unmodified title and badge | Both match | Both match | 0 |
| Title frozen at 9px | Drift | Drift | 1 |
| Badge frozen at 9px | Drift | Drift | 1 |
| Title frozen at 4px | Match | Drift | 1 |

The original has zero confirmed violations across four comparisons. Using one decision per injected edit across both settings gives TP 3, FN 0 and FP 0 on the two original controls. Pass 09 caught two edits at default and three with two manual scans. Pass 10 resolves the original calculated badge and automates both settings in one run. A default-only run still misses the frozen title. No precision or recall is assigned to discovery observations. Independent review, wider labels and genuine alternate theme data remain unavailable.

## Reproduction and performance

Use the checkout and assertions in [real-world validation](REAL_WORLD_VALIDATION.md). Run the [discovery commands](DISCOVERY_ENGINE.md) first with only --root and --json, then include both **/*.css and **/*.tsx. Sum the original pair from files and filter observations by their source paths. For enforcement use separate temporary copies for the three edits. Keep the two expectations fixed. Configure the title's control token and the badge's expected length under each setting. Compare per-setting output against the table.

Five local CLI runs including Node startup and compact JSON serialization gave median 436 ms for CSS (107,902 bytes) and 1,120 ms for CSS plus TSX (109,886 bytes). In Chromium the CSS report rendered in 384 ms at 1280px and 444 ms at 320px. Searching literal-token-match returned 164 rows in 185 and 152 ms respectively. Measurements include Playwright and frame waits, with one UI run per size. Neither view overflowed horizontally. axe reported zero violations on these two filtered views. No physical device or screen reader was exercised.
