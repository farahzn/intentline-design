"""Generate real CLI reports and exercise the production Studio with Playwright."""
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect


def reports():
    cli = Path(__file__).resolve().parents[2] / "scripts/drift.mjs"
    with TemporaryDirectory() as work:
        root = Path(work)
        tokens = {
            "--ink": {"kind": "color", "value": "#abc", "role": "text"},
            "--edge": {"kind": "color", "value": "#aabbcc", "role": "border"},
            "--space": {"kind": "length", "value": "8px"},
        }
        config = {
            "tokens": tokens, "baseline": "accepted.json",
            "files": {"card.css": [
                {"selector": ".card", "property": "gap", "token": "--space"},
                {"selector": ".card", "property": "color", "token": "--ink"},
            ]},
            "themes": {"Light": tokens, "Dark": {
                **tokens, "--ink": {**tokens["--ink"], "value": "#fff"}
            }, "Print": {"--edge": tokens["--edge"]}},
        }
        (root / "intentline.json").write_text(json.dumps(config))

        def scan(css, status, flag="--json"):
            (root / "card.css").write_text(css)
            result = subprocess.run(["node", cli, flag], cwd=root, capture_output=True)
            assert result.returncode == status, result.stderr
            return result.stdout

        accepted = ".card { gap:12px; color:var(--ink) }"
        (root / "accepted.json").write_bytes(scan(accepted, 0, "--snapshot"))
        assert json.loads(scan(accepted, 0))["summary"]["existing"] == 1
        data = scan(".card { gap:12px; gap:12px; color:var(--edge) }", 1)
        assert json.loads(data)["summary"]["added"] == 2
        return data, scan(".card { gap:8px; color:var(--missing) }", 2)


def exercise(page, data, diagnostic, mobile):
    def load(content):
        page.locator("#load").set_input_files(
            {"name": "audit.json", "mimeType": "application/json", "buffer": content}
        )

    load(data)
    expect(page.locator(".row")).to_have_count(2)
    expect(page.locator(".file")).to_have_count(2)
    expect(page.locator(".file").first).to_contain_text("existing")
    expect(page.locator(".file").last).to_contain_text("new · blocking")
    page.locator(".row").last.press("Enter")
    if mobile:
        expect(page.locator("#evidence")).to_be_focused()
        assert page.locator("#evidence").bounding_box()["y"] < 100
    expect(page.locator(".confidence")).to_contain_text("Withheld")
    expect(page.locator(".theme").nth(1)).to_contain_text("#fff")
    expect(page.locator(".theme").last).to_contain_text("Missing replacement")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.get_by_role("searchbox").fill("absent")
    load(data)
    expect(page.locator(".row")).to_have_count(2)
    expect(page.get_by_role("searchbox")).to_have_value("")
    invalid = json.loads(data)
    invalid["findings"][0]["token"] = " "
    load(json.dumps(invalid).encode())
    expect(page.get_by_role("alert")).to_be_visible()
    expect(page.locator(".row")).to_have_count(2)
    load(diagnostic)
    page.locator("summary").press("Enter")
    expect(page.locator("details")).to_contain_text("card.css:1:")
    expect(page.locator("details")).to_contain_text("unknown-reference")
