"""Summarize consented observations locally without printing notes or session IDs."""
from collections import Counter, defaultdict
import csv
import json
import math
from pathlib import Path
from statistics import median
import sys

TASKS = ("roles", "location", "white", "gap", "badge", "draft", "restore")
OUTCOMES = ("independent", "assisted", "incorrect", "abandoned")
COUNTS = ("help_requests", "incorrect_decisions", "lost_edits")
FIELDS = ("anonymous_session", "order", "task", "view", "viewport", "input_method",
          "elapsed_seconds", "outcome", *COUNTS, "confidence_1_to_5", "redacted_observation")


def summarize(stream):
    rows = csv.DictReader(stream)
    if tuple(rows.fieldnames or ()) != FIELDS:
        raise ValueError("Use the study CSV template")
    orders, seen = {}, set()
    groups = defaultdict(list)
    for line, row in enumerate(rows, 2):
        session, order, task, view, outcome = (row[k] for k in FIELDS[:4] + ("outcome",))
        try:
            if (None in row or None in row.values() or not session.strip()
                    or session != session.strip() or task not in TASKS or order not in ("A", "B")
                    or outcome not in OUTCOMES or (session, task) in seen
                    or orders.setdefault(session, order) != order):
                raise ValueError
            if task in ("white", "gap"):
                grouped = (task == "white") == (order == "A")
                if view != ("patterns" if grouped else "occurrences"):
                    raise ValueError
            elapsed = float(row["elapsed_seconds"])
            counts = {k: int(row[k]) for k in COUNTS}
            if (not math.isfinite(elapsed) or elapsed < 0 or min(counts.values()) < 0
                    or (row["confidence_1_to_5"] and int(row["confidence_1_to_5"]) not in range(1, 6))
                    or (outcome == "independent" and counts["help_requests"])):
                raise ValueError
        except (ValueError, TypeError):
            raise ValueError(f"Invalid or duplicate observation on record {line}") from None
        seen.add((session, task))
        groups[task, order].append((outcome, elapsed, counts))
    summary = []
    for (task, order), items in sorted(groups.items()):
        outcomes = Counter(item[0] for item in items)
        times = [t for outcome, t, _ in items if outcome == "independent"]
        summary.append({"task": task, "order": order, "attempts": len(items),
                        "outcomes": {k: outcomes[k] for k in OUTCOMES},
                        "median_independent_seconds": median(times) if times else None,
                        **{k: sum(c[k] for _, _, c in items) for k in COUNTS}})
    return {"sessions": len(orders), "observations": len(seen),
            "missing_tasks": len(orders) * len(TASKS) - len(seen),
            "by_task_and_order": summary}


if __name__ == "__main__":
    with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as stream:
        print(json.dumps(summarize(stream), indent=2))
