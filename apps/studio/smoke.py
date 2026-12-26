"""Run after npm run build with Playwright and the selected browser installed."""
from integration import exercise, reports, keyboard, discovery, onboarding
from os import getenv
from study import rehearse, verify_packaged_imports
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright, expect

handler = partial(SimpleHTTPRequestHandler, directory=getenv("STUDIO_DIST") or Path(__file__).parent / "dist")
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    engine = getenv("STUDIO_BROWSER", "chromium")
    if engine not in ("chromium", "firefox", "webkit"):
        raise ValueError("Unsupported STUDIO_BROWSER")
    executable = which("chromium") if engine == "chromium" and not getenv("GITHUB_ACTIONS") else None
    browser = getattr(pw, engine).launch(executable_path=executable, timeout=60000)
    cli_report, diagnostic = reports()
    from repository_test import exercise_demo
    exercise_demo(browser, f"http://127.0.0.1:{server.server_port}")
    if engine == "chromium":
        from repository_test import exercise_repository
        exercise_repository(browser, f"http://127.0.0.1:{server.server_port}")
    for width in (1280, 375, 320):
        page = browser.new_page(
            has_touch=width < 800,
            is_mobile=width < 800 and engine != "firefox",
            viewport={"width": width, "height": 900},
        )
        page.goto(f"http://127.0.0.1:{server.server_port}")
        page.get_by_role("button", name="Quick guide").click()
        page.get_by_role("button", name="Enforcement sample").click()
        expect(page.locator(".row")).to_have_count(6)
        onboarding(page, width)
        expect(page.locator(".file")).to_have_count(3)
        expect(page.locator(".logo svg")).to_be_visible()
        expect(page.locator(".confidence")).to_contain_text("Review needed")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.get_by_role("button", name="Invisible", exact=False).first.click()
        expect(page.locator(".row")).to_have_count(2)
        expect(page.locator(".detail")).to_contain_text("Role · border")
        expect(page.locator(".confidence")).to_contain_text("Withheld")
        expect(page.locator(".theme")).to_have_count(3)
        expect(page.locator(".theme").nth(0)).to_contain_text("unchanged")
        expect(page.locator(".theme").nth(1)).to_contain_text("#CBD5E1")
        expect(page.locator(".theme").nth(2)).to_contain_text("Missing replacement")
        expect(page.locator(".warning")).to_contain_text("1 theme")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.locator(".row").last.click()
        expect(page.locator(".detail")).to_contain_text("Role · icon")
        expect(page.locator(".confidence")).to_contain_text("Recommended token: --icon-success")
        search = page.get_by_role("searchbox")
        search.fill("Toast.css")
        expect(page.locator(".file")).to_have_count(1)
        expect(page.locator(".file")).to_contain_text("Toast.css:2:3")
        search.fill("unknown")
        page.get_by_text("Reset filters").click()
        expect(page.locator(".row")).to_have_count(6)
        for data in [b"{}", b'{"findings":[],"matched":2,"diagnostics":[]}']:
            page.locator("#load").set_input_files(
                {"name": "local.json", "mimeType": "application/json", "buffer": data}
            )
            if data == b"{}":
                expect(page.get_by_role("alert")).to_be_visible()
        expect(page.locator(".detail")).to_contain_text("2 matched")
        page.get_by_text("Restore sample").click()
        expect(page.locator(".row")).to_have_count(6)
        exercise(page, cli_report, diagnostic, width < 800)
        keyboard(page)
        discovery(page)
        page.close()
        print(f"Passed at {width}px")
    if getenv("STUDIO_DIST"):
        trial = browser.new_page()
        trial.goto(f"http://127.0.0.1:{server.server_port}")
        verify_packaged_imports(trial, Path(getenv("STUDIO_DIST")).parent / "samples")
        trial.close()
    for order in ("A", "B"):
        rehearse(browser, f"http://127.0.0.1:{server.server_port}", order)
    browser.close()
    server.shutdown()
