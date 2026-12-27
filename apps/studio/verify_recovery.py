"""Use the production worker and real GitHub API. Only the raw host is faulted."""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import quote

from playwright.sync_api import sync_playwright, expect

CASES = {
    "chota": ("jenil/chota", ""),
    "water": ("kognise/water.css", ""),
    "props": ("argyleink/open-props", ""),
    "david": ("farahzn/david-ai-trust-calibration", "src/styles.css"),
    "clinical": ("farahzn/clinical-ai-triage", "src/styles.css"),
    "workspace": ("farahzn/recruiter-intelligence-workspace", "src/style.css"),
    "studio": ("farahzn/intentline-design", "apps/studio/style.css"),
}


def exercise(browser, origin, case, explicit=True, offline_raw=True):
    repo, path = CASES[case]
    page = browser.new_page()
    page.set_default_timeout(15000)
    if offline_raw:
        # Leave Chota pending through the worker deadline. Other cases disconnect immediately.
        def fail_raw(route):
            if case != "chota":
                route.abort()
        page.context.route("https://raw.githubusercontent.com/**", fail_raw)
    assert page.goto(origin).ok
    url = "https://github.com/" + repo
    page.get_by_label("Public GitHub repository").fill(url)
    if path and explicit:
        page.get_by_text("Design reference, branch", exact=False).first.click()
        reference = url + "/blob/main/" + path if case == "clinical" else path
        page.get_by_label("Design-system reference").fill(reference)
    page.get_by_role("button", name="Analyze repository").click()
    page.locator(".results,[role=alert]").first.wait_for(timeout=120000)
    if page.get_by_role("alert").count():
        raise AssertionError(page.get_by_role("alert").first.inner_text())
    cards = page.locator(".finding")
    count = cards.count()
    if count:
        print(case, cards.first.inner_text()[:250])
    page.get_by_role("button", name="Discovery report").click()
    with page.expect_download() as save:
        page.get_by_role("button", name="Export report").click()
    report = json.loads(save.value.path().read_text())
    t = report["metrics"]["transfer"]
    d = report["discovery"]
    print(case, report["commit"][:8], "found", report["discovered"], "parsed",len(d["files"]),
          "ignored", report["ignored"], "selected", t["selected"], "retrieved", t["retrieved"],
          "raw", t["rawRequests"], "blobs", t["blobReads"], "quota", t["budget"]["limit"],
          "left", t["budget"]["remaining"], "cards", count, "confirmed",len(report["enforcement"]["findings"]),
          "ms",report["elapsed"], d["summary"], "issues", str(report["issues"])[:95],flush=True)
    if os.getenv("GITHUB_ACTIONS"):
        assert t["budget"]["limit"] == 60
    if explicit and path:
        assert report["referenceReview"]["path"] == path
    if offline_raw:
        assert t["blobReads"] and (not t["rawRequests"] or t["rawFailures"])
    if case == "chota" and offline_raw:
        assert any("timed out" in event for event in t["events"])
        assert t["retrieved"] == 11
    if case == "props" and t["selected"] > 32:
        assert t["retrieved"] == 32 and report["skipped"]
        expect(page.locator(".overview")).to_contain_text("Partial analysis")
        print("Scope limit verified. Incomplete scan excluded from acceptance.")
    else:
        assert t["retrieved"] == t["selected"]
    if explicit and case == "david":
        expect(cards.first).to_contain_text("Different definitions of --primary")
        expect(cards.first.get_by_role("button", name="Copy fix")).to_have_count(0)
    if case in ("clinical","workspace","studio") and explicit:
        page.get_by_role("button", name="Back to findings").first.click()
        token, prop = {"clinical":("--primary","color"), "workspace":("--wash","background"), "studio":("--step","margin-bottom")}[case]
        card = cards.filter(has_text=token).first
        row = next(o for o in d["observations"] if o["candidates"] == [token] and
                   o["location"]["fileName"] == path and o["property"] == prop)
        card.locator("summary").filter(has_text="View source").first.click()
        href = url + "/blob/" + report["commit"] + "/" + quote(path) + "#L" + str(row["location"]["line"])
        assert href in card.locator("a").evaluate_all("links=>links.map(a=>a.href)")
        card.get_by_text("Preview fix",exact=True).click()
        card.get_by_role("checkbox").check()
        expect(card.locator(".correction")).to_contain_text(row["property"] + ": var(" + token + ");")
        if browser.browser_type.name == "chromium":
            page.context.grant_permissions(["clipboard-read", "clipboard-write"])
            card.get_by_role("button",name="Copy fix").click()
            expect(card.get_by_role("status")).to_have_text("Copied")
            assert page.evaluate("navigator.clipboard.readText()")==row["property"] + ": var(" + token + ");"
        print("Verified source and proposal",href,token)
    page.close()


if __name__=="__main__":
    with TemporaryDirectory() as site, sync_playwright() as pw:
        copytree(Path(__file__).parent / "dist",Path(site)/"intentline-design")
        handler=partial(SimpleHTTPRequestHandler,directory=site)
        with ThreadingHTTPServer(("127.0.0.1",0),handler) as server:
            Thread(target=server.serve_forever,daemon=True).start()
            origin=f"http://127.0.0.1:{server.server_port}/intentline-design/"
            engine=os.getenv("STUDIO_BROWSER","chromium")
            opts={"executable_path":"/usr/bin/chromium"} if not os.getenv("GITHUB_ACTIONS") and engine=="chromium" else {}
            browser=getattr(pw,engine).launch(**opts)
            for case in sys.argv[1:]:
                exercise(browser,origin,case,not os.getenv("AUTO_ONLY"),not os.getenv("NORMAL_RAW"))
            browser.close()
            server.shutdown()
