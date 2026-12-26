"""Opt-in real browser checks. No request interception, tokens or cached profiles."""
import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

REPOS = (
    "andybrewer/mvp jenil/chota kevquirk/simple.css kognise/water.css "
    "farahzn/recruiter-intelligence-workspace argyleink/open-props uswds/uswds "
    "primer/css shoelace-style/shoelace jgthms/minireset.css csstools/sanitize.css"
).split()


def exercise(browser, origin):
    page = browser.new_page()
    assert page.goto(origin).ok
    failures = []
    for repo in REPOS:
        field = page.get_by_label("Public GitHub repository")
        field.fill("https://github.com/" + repo)
        field.press("Enter")
        page.locator(".results,[role=alert]").first.wait_for(timeout=70000)
        if page.get_by_role("alert").count():
            error = page.get_by_role("alert").first.inner_text()
            print(repo, error[:300])
            failures.append(repo)
            if "limit" in error or "denied" in error:
                break
            page.reload()
            continue
        cards = page.locator(".finding").count()
        page.get_by_role("button", name="Discovery report").click()
        with page.expect_download() as save:
            page.get_by_role("button", name="Export report").click()
        data = json.loads(save.value.path().read_text())
        discovery = data["discovery"]
        summary = discovery["summary"]
        transfer = data["metrics"]["transfer"]
        budget = transfer["budget"]
        print(repo, data["commit"][:8], len(discovery["files"]), data["discovered"],
              len(discovery["tokens"]), cards, summary["analyzed"], summary["eligible"],
              transfer["rawRequests"], transfer.get("blobReads", 0), budget["limit"],
              budget["remaining"], data["elapsed"])
        if budget["limit"] != 60:
            raise RuntimeError("Ordinary anonymous quota not verified")
        if not discovery["files"] or (repo == REPOS[4] and not cards):
            failures.append(repo)
        if budget["remaining"] is None or budget["remaining"] < 3:
            raise RuntimeError("Shared anonymous quota too low to continue")
        page.get_by_role("button", name="Analyze another").click()
    if failures:
        raise RuntimeError(f"Check failed for {failures}")


if __name__ == "__main__":
    engine, target = sys.argv[1:]
    with TemporaryDirectory() as site, sync_playwright() as pw:
        copytree(Path(__file__).parent / "dist", Path(site) / "intentline-design")
        handler = partial(SimpleHTTPRequestHandler, directory=site)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            origin = ("https://farahzn.github.io/intentline-design/" if target == "public"
                      else f"http://127.0.0.1:{server.server_port}/intentline-design/")
            browser = getattr(pw, engine).launch()
            try:
                exercise(browser, origin)
            finally:
                browser.close()
                server.shutdown()
