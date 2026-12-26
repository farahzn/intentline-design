"""Synthetic tool tests only. Never count these as participant sessions."""
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from study_package import collect, REQUIRED, samples
from study_results import summarize

HEADER = (Path(__file__).resolve().parents[1] / "docs/study/RESULTS.csv").read_text()
ROW = "subject,A,white,patterns,1280,keyboard,11,independent,0,0,0,4,private note\n"


class StudyTests(TestCase):
    def test_empty_template(self):
        self.assertEqual(summarize(StringIO(HEADER))["sessions"], 0)

    def test_incomplete_sessions_and_independent_times(self):
        second = ROW.replace("subject", "other").replace("11,independent", "90,abandoned")
        result = summarize(StringIO(HEADER + ROW + second))
        self.assertEqual(result["missing_tasks"], 12)
        group, = result["by_task_and_order"]
        self.assertEqual(group["median_independent_seconds"], 11)
        self.assertEqual(group["outcomes"]["abandoned"], 1)
        self.assertNotIn("subject", str(result))
        self.assertNotIn("private note", str(result))

    def test_reject_inconsistent_results(self):
        for rows in [ROW + ROW, ROW.replace("patterns", "occurrences"),
                     ROW.replace("11", "NaN"), ROW.replace("11", "-1"),
                     ROW.replace("independent,0", "independent,1"),
                     ROW + ROW.replace("A,white", "B,gap")]:
            with self.assertRaises(ValueError):
                summarize(StringIO(HEADER + rows))

    def test_reject_extra_build_files_or_missing_licenses(self):
        with TemporaryDirectory() as work:
            root = Path(work)
            (root / "assets").mkdir()
            for name in REQUIRED:
                (root / name).write_text("assets/index-x.js assets/index-x.css")
            for suffix in ("css", "js"):
                (root / "assets" / ("index-x." + suffix)).write_text("sample")
            with self.assertRaises(ValueError):
                collect(root)
            (root / "assets/index-x.js").write_text("assets/analysis.worker-x.js")
            (root / "assets/analysis.worker-x.js").write_text("sample")
            self.assertIn("dist/index.html", collect(root))
            entry = root / "assets/index-x.js"
            entry.write_text("new URL(`analysis.worker-y.js`,import.meta.url)")
            with self.assertRaises(ValueError):
                collect(root)
            entry.write_text("new URL(`analysis.worker-x.js`,import.meta.url)")
            self.assertIn("dist/assets/analysis.worker-x.js", collect(root))
            extra = root / "report.json"
            extra.write_text("{}")
            with self.assertRaises(ValueError):
                collect(root)
            extra.unlink()
            (root / "Inter-LICENSE.txt").unlink()
            with self.assertRaises(ValueError):
                collect(root)

    def test_substituted_local_report_cannot_enter_package(self):
        with TemporaryDirectory() as work:
            root = Path(work)
            (root / "sample.json").write_text('{"findings":[]}')
            (root / "discovery-sample.json").write_text('{"observations":[]}')
            bundle = b'const a=\'{"findings":[]}\', b=\'{"observations":[]}\''
            self.assertEqual(len(samples(root, bundle)), 2)
            (root / "sample.json").write_text('{"findings":["private"]}')
            with self.assertRaises(ValueError):
                samples(root, bundle)
