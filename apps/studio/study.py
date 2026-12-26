"""Scripted study rehearsal. No participant observations are collected here."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import expect


def rehearse(browser, url, order):
    width = 1280 if order == "A" else 320
    page = browser.new_page(viewport={"width": width, "height": 850})
    external = []

    def local_only(route):
        if route.request.url.startswith(url.rstrip("/") + "/"):
            route.continue_()
        else:
            external.append(route.request.url)
            route.abort()

    page.route("**/*", local_only)
    page.goto(url)
    page.get_by_role("button", name="Quick guide").click()
    page.get_by_role("button", name="Enforcement sample").click()
    page.get_by_role("button", name="Invisible", exact=False).first.press("Space")
    row = page.locator(".row").filter(has_text="--text-muted")
    row.press("Enter")
    panel = page.locator("#evidence")
    for value in ["Role · border", "Role · text", "#475569", "#CBD5E1", "Withheld",
                  "Missing replacement", "Caption.css", "Badge.css"]:
        expect(panel).to_contain_text(value)
    page.keyboard.press("Escape")
    expect(row).to_be_focused()
    page.locator(".try").press("Enter")
    search = page.get_by_role("searchbox")
    view = page.get_by_role("combobox", name="View", exact=True)
    for i, query in enumerate(["#fff", "8px"]):
        grouped = (order == "A") == (i == 0)
        view.select_option("Patterns" if grouped else "Occurrences")
        search.fill(query)
        headers = page.locator(".pattern > summary")
        expect(headers).to_have_count(1 if grouped else 2)
        for header in headers.all():
            header.press("Enter")
        expect(page.locator(".file")).to_have_count(2)
        for file in ("Card.css", "Menu.css"):
            expect(page.locator(".file").filter(has_text=file)).to_be_visible()
        expect(page.locator(".candidate").first).to_contain_text("Ambiguous")
        search.clear()
    search.fill("6px")
    page.locator(".pattern > summary").press("Enter")
    expect(page.locator(".review")).to_contain_text("26px · differs")
    page.locator(".file > summary").press("Enter")
    note = page.get_by_label("Rationale")
    note.fill("Check wide spacing")
    search.fill("Menu.css")
    page.get_by_role("button", name="Show drafts").press("Enter")
    page.locator(".pattern > summary").press("Enter")
    page.locator(".file > summary").press("Enter")
    expect(note).to_have_value("Check wide spacing")
    page.get_by_role("button", name="Flag for review").press("Space")
    with TemporaryDirectory() as work:
        with page.expect_download() as download:
            page.get_by_role("button", name="Export review (1)").click()
        saved = Path(work) / "review.json"
        download.value.save_as(saved)
        # Discard the whole browser context to prevent recovery via in-memory state.
        page.close()
        page = browser.new_page(viewport={"width": width, "height": 850})
        page.route("**/*", local_only)
        page.goto(url)
        page.get_by_role("button", name="Quick guide").click()
        page.get_by_role("button", name="Enforcement sample").click()
        page.locator(".try").press("Enter")
        page.locator("#resume").set_input_files(saved)
        expect(page.locator(".review")).to_contain_text("Restored 1 decision")
        page.get_by_role("combobox", name="Decision", exact=True).select_option("review")
        page.locator(".pattern > summary").press("Enter")
        source = page.locator(".file > summary")
        expect(source).to_contain_text(".badge")
        source.press("Enter")
        expect(page.get_by_label("Rationale")).to_have_value("Check wide spacing")
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.close()
    assert not external, "Unexpected network request"
    print("Scripted sample tasks passed in order", order)


def verify_packaged_imports(page, directory):
    for name, selector, count in (("sample.json", ".row", 6),
                                  ("discovery-sample.json", ".pattern", 4)):
        page.locator("#load").set_input_files(directory / name)
        expect(page.locator(".meta")).to_contain_text(name)
        expect(page.locator(selector)).to_have_count(count)
    expect(page.locator(".file")).to_have_count(6)
    page.get_by_role("searchbox").fill("6px")
    page.locator(".pattern > summary").press("Enter")
    expect(page.locator(".review")).to_contain_text("26px · differs")
