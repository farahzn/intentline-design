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
    load(b" " * (1024 * 1024 + 1))
    expect(page.get_by_role("alert")).to_contain_text("1 MiB")
    load(json.dumps({"findings": [], "matched": 0, "diagnostics": [{"reason": "missing-token"}]*1001}).encode())
    expect(page.get_by_role("alert")).to_contain_text("1,000")
    expect(page.locator("details")).to_contain_text("unknown-reference")
    page.get_by_role("button", name="Restore sample").press("Enter")
    expect(page.locator(".import")).to_be_focused()


def keyboard(page):
    # WebKit's default Tab preference excludes buttons. Explicit focus still
    # exercises activation there, while Chromium checks sequential navigation.
    action = page.get_by_role("button", name="Import report")
    action.focus()
    # Intercept native dialog activation. Real file contents are imported above.
    page.locator("#load").evaluate("""input => input.addEventListener("click", event => {
        event.preventDefault()
        input.dataset.activated = "yes"
    }, {once: true})""")
    page.keyboard.press("Enter")
    expect(page.locator("#load")).to_have_attribute("data-activated", "yes")
    search = page.get_by_role("searchbox", name="Search findings")
    search.focus()
    page.keyboard.type("missing-query")
    page.get_by_role("button", name="Reset filters").press("Enter")
    expect(search).to_be_focused()
    tabs = page.locator("nav button")
    sequential = page.context.browser.browser_type.name == "chromium"
    for index in range(3):
        tab = tabs.nth(index)
        if sequential:
            page.keyboard.press("Tab")
            expect(tab).to_be_focused()
        else:
            tab.focus()
        page.keyboard.press("Space")
        expect(tab).to_have_attribute("aria-pressed", "true")
    row = page.locator(".row").first
    if sequential:
        page.keyboard.press("Tab")
        expect(row).to_be_focused()
    expect(row).to_have_accessible_name("--text-muted color 2")
    expect(row).to_have_accessible_description("Invisible drift var(--border-strong) to #667085")
    row.press("Enter")
    expect(page.get_by_role("region", name="Finding evidence")).to_be_focused()
    page.keyboard.press("Escape")
    expect(row).to_be_focused()
    row.press("Shift+Tab")
    if sequential:
        expect(tabs.last).to_be_focused()


def discovery(page):
    cli = Path(__file__).resolve().parents[2] / "scripts/discover.mjs"
    with TemporaryDirectory() as work:
        (Path(work) / "button.css").write_text(":root{--ink:#abc}.label{color:#aabbcc;gap:7px}")
        payload = subprocess.check_output(["node", cli, "--root", work, "--json"])
    page.locator("#load").set_input_files(
        {"name": "discovery.json", "mimeType": "application/json", "buffer": payload}
    )
    expect(page.get_by_role("heading", name="Discovery observations")).to_be_visible()
    expect(page.locator(".detail")).to_contain_text("Value candidates · --ink")
    expect(page.locator(".confidence")).to_have_count(0)
    page.get_by_role("searchbox", name="Search observations").fill("gap")
    expect(page.locator(".file")).to_have_count(1)
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    search = page.get_by_role("searchbox", name="Search observations")
    search.fill("--ink")
    summary = page.locator(".pattern > summary").first
    summary.press("Enter")
    source = page.locator(".file > summary").first
    source.press("Enter")
    expect(page.get_by_role("button", name="Record exception")).to_be_disabled()
    page.get_by_role("button", name="Flag for review").press("Space")
    expect(source).to_contain_text("review")
    page.get_by_label("Rationale").fill("Test fixture requires an explicit color")
    page.get_by_role("button", name="Record exception").click()
    expect(source).to_contain_text("exception")
    page.get_by_role("combobox", name="Proposed token").select_option(label="--ink")
    page.get_by_role("button", name="Propose expectation").click()
    expect(source).to_contain_text("propose")
    with page.expect_download() as download:
        page.get_by_role("button", name="Export review (1)").click()
    proposal = json.loads(download.value.path().read_bytes())
    assert proposal["mode"] == "advisory-review"
    assert proposal["proposals"] == [{"fileName": "button.css", "expectation": {
        "selector": ".label", "property": "color", "token": "--ink"}}]
    page.get_by_role("combobox", name="View", exact=True).select_option("Occurrences")
    expect(page.locator(".pattern")).to_have_count(1)
    page.get_by_role("combobox", name="Priority").select_option("Later")
    expect(page.locator(".pattern")).to_have_count(0)
    page.get_by_role("button", name="Reset filters").click()
    expect(page.locator(".pattern")).to_have_count(2)
    with TemporaryDirectory() as work:
        root = Path(work)
        css = root / "button.css"
        css.write_text(".label{color:#aabbcc}")
        draft = {"tokens": {"--ink": {"kind": "color", "value": "#abc"}},
                 "files": {"button.css": [proposal["proposals"][0]["expectation"]]}}
        (root / "draft.json").write_text(json.dumps(draft))
        args = ["node", cli.with_name("drift.mjs"), "--config", root / "draft.json", "--json"]
        assert json.loads(subprocess.check_output(args))["matched"] == 1
        css.write_text(".label{color:#aaa}")
        assert subprocess.run(args, capture_output=True).returncode == 1
    invalid = json.loads(payload)
    invalid["tokens"][0]["settings"] = {"dark": 3}
    page.locator("#load").set_input_files(
        {"name": "bad.json", "mimeType": "application/json", "buffer": json.dumps(invalid).encode()}
    )
    expect(page.get_by_role("alert")).to_contain_text("previous report")
    decision = page.get_by_role("combobox", name="Decision", exact=True)
    decision.select_option("propose")
    expect(page.locator(".pattern")).to_have_count(1)
    page.locator(".pattern > summary").press("Enter")
    source.press("Enter")
    expect(source).to_be_focused()
    page.get_by_role("button", name="Clear decision").press("Space")
    expect(decision).to_be_focused()
    expect(page.locator(".pattern")).to_have_count(0)
