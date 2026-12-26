# Local report capacity and performance

Studio accepts one JSON report up to **1 MiB (1,048,576 bytes), 1,000 combined findings and diagnostics, and 20 themes**. All three conditions apply. Split larger inputs by CSS file and retain matching mappings. These are conservative trial guardrails, not a latency guarantee. For repeated interactive work prefer at most 500 groups. The CLI has no new scan limit.

The file size check runs before reading. Schema and count validation run before replacing the active report. Malformed JSON, blank identifiers, oversize input, excess rows or excess themes produce an alert and preserve the previous report. One local Chromium probe imported 1,000 diagnostics and 20 themes padded to exactly 1 MiB. A 21st theme and truncated JSON were rejected. Browser tests also exercise 1,001 diagnostics and 1 MiB plus one byte.

## Measurements

On the isolated external board stylesheet, the two configured targets took a median 2.91 ms over 11 calls. Compact engine output was 271 bytes and Node resident memory after the loop was about 102 MiB. This small result includes one diagnostic. It cannot characterize large projects.

The following synthetic run used one distinct token and group per mismatched rule in the production Studio build. Times are milliseconds. Memory is MiB.

| Rows | Scan | Node RSS | Compact bytes | Import | Filter | JS heap delta |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | 5 | 94 | 8,764 | 86 | 67 | 0.3 |
| 250 | 10 | 96 | 44,365 | 284 | 84 | 2.0 |
| 500 | 17 | 98 | 89,115 | 316 | 83 | 4.3 |
| 1,000 | 34 | 103 | 178,616 | 466 | 117 | 8.1 |
| 2,000 before guard | 47 | 111 | 360,616 | 634 | 119 | 7.8 |

The final build rejected 2,000 rows in 200 ms. An earlier concurrent run took 883 ms to import 1,000 rows and 250 ms to filter. The limit leaves room below the largest tested case while keeping the UI usable in this environment. Even smaller files can have pathological strings, nested JSON or many theme entries. Heavy rendering and parsing remain synchronous.

## Reproduce

Use Node 24, Python Playwright and local Chromium. Run `npm ci --ignore-scripts`, `npm run build` and `python scripts/measure-studio.py`. The script starts a loopback server and generates data in memory. To inspect pre-guard behavior, use the same script against a disposable build of Pass 08. For the board measurement, follow [the study](REAL_WORLD_VALIDATION.md) and time analyzeCss alone on the configured stylesheet with performance.now.

Each synthetic size uses one new Node process and one new browser page. Scan time excludes module load, CSS generation and serialization. RSS includes runtime and scanner dependencies. Import and search include browser automation, DOM updates and two animation frames. Search narrows to the last row. Heap readings are Chromium Runtime.getHeapUsage differences, subject to garbage collection. They exclude native DOM, graphics and process memory. No peak or percentile guarantees, maximum hardware capacity, mobile performance or large theme performance were established.
