"""Exercise the production worker with deterministic, untrusted GitHub responses."""
from base64 import b64encode
from playwright.sync_api import expect


def exercise_repository(browser, origin):
    page = browser.new_page()
    page.set_default_timeout(12000)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{
      value:{writeText:async text=>{window.copied=text}}})""")
    commit = "a" * 40
    url = "https://github.com/acme/demo"
    css = b":root {--ink:#123456}\n.card {color:#123456} /* <img src=x onerror=alert(1)> */"
    responses = [
        {"full_name": "acme/demo", "private": False, "default_branch": "main"},
        {"name": "main", "commit": {"sha": commit}},
        {"truncated": False, "tree": [
            {"type": "blob", "mode": "100644", "path": name,
             "sha": commit, "size": size}
            for name, size in [("a b.css", len(css)), ("large.css", 300000)]
        ]},
        {"sha": commit, "encoding": "base64", "content": b64encode(css).decode()},
    ]


    def github(route):
        if route.request.url.endswith("/pending"):
            # Keep the first request pending until the worker is terminated.
            return
        route.fulfill(json=responses.pop(0), headers={"Access-Control-Allow-Origin": "*"})

    page.context.route("https://api.github.com/**", github)
    page.goto(origin)
    field = page.get_by_label("Public GitHub repository")
    field.fill(url + "/tree/main")
    field.press("Enter")
    expect(page.get_by_role("alert")).to_contain_text("Paste a repository URL")
    field.fill("https://github.com/acme/pending")
    page.get_by_role("button", name="Retry").click()
    page.get_by_role("button", name="Cancel", exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("canceled")
    field.fill(url)
    page.get_by_role("button", name="Retry").click()
    expect(page.locator(".overview")).to_contain_text("Partial analysis", timeout=12000)
    assert not responses
    page.locator(".pattern > summary").first.press("Enter")
    page.locator(".file > summary").first.press("Enter")
    expect(page.get_by_role("link", name="View source on GitHub")).to_have_attribute(
        "href", f"{url}/blob/{commit}/a%20b.css#L2")
    expect(page.locator(".origin pre")).to_contain_text("<img")
    expect(page.locator(".origin img")).to_have_count(0)
    copy = page.get_by_role("button", name="Copy fix")
    expect(copy).to_have_count(0)
    page.get_by_label("Rationale").fill("Confirmed by the sample card owner")
    page.get_by_label("Proposed token").select_option(label="--ink")
    page.get_by_role("button", name="Propose expectation").click()
    copy.click()
    assert page.evaluate("window.copied") == "color: var(--ink);"
    page.close()
