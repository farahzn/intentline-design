"""Opt-in acceptance test against the approved beta. Uses live anonymous GitHub reads."""
import json
from shutil import which
from sys import argv
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from repository_test import exercise_demo


def verify(browser, origin):
    exercise_demo(browser, origin)
    page = browser.new_page()
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    response = page.goto(origin)
    assert response.ok
    policy = response.headers.get("content-security-policy") or page.locator(
        'meta[http-equiv="Content-Security-Policy"]'
    ).get_attribute("content")
    assert "worker-src 'self'" in policy
    url = "https://github.com/farahzn/recruiter-intelligence-workspace"
    field = page.get_by_label("Public GitHub repository")
    field.fill(url)
    field.press("Enter")
    page.locator(".results, [role=alert]").first.wait_for(timeout=70000)
    if page.get_by_role("alert").count():
        raise AssertionError(page.get_by_role("alert").first.inner_text())
    card = page.locator(".finding").filter(has_text="--wash").first
    expect(card).to_be_visible()
    expect(card.locator(".paint")).to_have_count(2)
    card.get_by_text("View source", exact=False).first.click()
    href = card.locator("a").first.get_attribute("href")
    card.get_by_text("Preview fix", exact=True).click()
    card.get_by_role("checkbox").check()
    card.get_by_role("button", name="Copy fix").click()
    expect(card.get_by_role("status")).to_have_text("Copied")
    assert page.evaluate("navigator.clipboard.readText()") == "background: var(--wash);"
    page.get_by_role("button", name="Discovery report").click()
    with page.expect_download() as downloaded:
        page.get_by_role("button", name="Export report").click()
    data = json.loads(downloaded.value.path().read_text())
    assert data["repo"] == "farahzn/recruiter-intelligence-workspace"
    assert href.startswith(url + "/blob/" + data["commit"] + "/")
    if data["commit"] == "cc3d68c5f78206f63960cc164463859fffce7c6d":
        assert href.endswith("/src/style.css#L48")
    page.get_by_role("button", name="Analyze another").click()
    expect(field).to_have_value("")
    assert not errors, errors
    print("Verified demo, repository card, pinned link, clipboard, export and reset", href)
    page.close()


if __name__ == "__main__":
    if len(argv) != 2 or urlsplit(argv[1]).scheme != "https":
        raise SystemExit("Pass the approved HTTPS origin as the only argument")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        verify(browser, argv[1])
        browser.close()
