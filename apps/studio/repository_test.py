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
        key = route.request.url.split("/")[-1]
        index = next((i for i, data in enumerate(responses) if data.get("sha") == key), 0)
        route.fulfill(json=responses.pop(index), headers={"Access-Control-Allow-Origin": "*"})

    page.context.route("https://api.github.com/**", github)
    page.goto(origin)
    field = page.get_by_label("Public GitHub repository")
    field.fill(url + "/blob/main/a.css")
    field.press("Enter")
    expect(page.get_by_role("alert")).to_contain_text("Paste a repository URL")
    field.fill("https://github.com/acme/pending")
    page.get_by_role("button", name="Retry").click()
    page.get_by_role("button", name="Cancel", exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("canceled")
    field.fill(url + "/tree/main")
    page.get_by_role("button", name="Retry").click()
    expect(page.locator(".results")).to_contain_text("Partial analysis", timeout=12000)
    expect(page.locator(".finding")).to_have_count(0)
    page.get_by_role("button", name="Discovery report").click()
    expect(page.locator(".overview")).to_contain_text("Partial analysis", timeout=12000)
    assert not responses
    page.locator(".pattern > summary").first.press("Enter")
    page.locator(".file > summary").first.press("Enter")
    expect(page.get_by_role("link", name="View source on GitHub")).to_have_attribute(
        "href", f"{url}/blob/{commit}/a%20b.css#L2")
    expect(page.locator(".occurrence .origin pre")).to_contain_text("<img")
    expect(page.locator(".origin img")).to_have_count(0)
    copy = page.get_by_role("button", name="Copy fix")
    expect(copy).to_have_count(0)
    page.get_by_label("Rationale").fill("Confirmed by the sample card owner")
    page.get_by_label("Proposed token").select_option(label="--ink")
    page.get_by_role("button", name="Propose expectation").click()
    copy.click()
    assert page.evaluate("window.copied") == "color: var(--ink);"
    page.get_by_role("button", name="Clear decision").click()
    page.get_by_role("button", name="Analyze another").click()
    expect(field).to_have_value("")
    clean = b":root{--ink:#123456}.card{color:var(--ink)}"
    responses.extend([
        {"full_name":"acme/clean", "private":False,"default_branch":"main"},
        {"name":"main","commit":{"sha":commit}},
        {"truncated":False,"tree":[{"type":"blob","mode":"100644","path":"clean.css","sha":commit,"size":len(clean)}]},
        {"sha":commit,"encoding":"base64","content":b64encode(clean).decode()}
    ])
    field.fill("github.com/acme/clean")
    field.press("Enter")
    expect(page.locator(".results")).to_contain_text("No design inconsistencies detected", timeout=12000)
    expect(page.locator("h1")).to_have_text("acme/clean")
    expect(page.locator(".results .warning")).to_have_count(0)
    assert not responses
    # A configured semantic correction with a pinned, unconditional local import.
    import json
    from tempfile import TemporaryDirectory
    from pathlib import Path
    from subprocess import run
    tokens = {"--ink":{"kind":"color","value":"#123456","role":"text"},
              "--line":{"kind":"color","value":"#123456","role":"border"}}
    rule = {"selector":".title","property":"color","token":"--ink"}
    config = json.dumps({"tokens":tokens,"themes":{"Day":tokens},"files":{"card.css":[rule]}}).encode()
    css = b'@import "./tokens.css";\n.title {\n  color:var(--line);\n}\n'
    palette = b':where(html) {--ink:#123456;--line:#123456}\n'
    for with_tokens in (True, False):
        page.get_by_role("button", name="Analyze another").click()
        files = [("intentline.json",config),("card.css",css)]
        if with_tokens:
            files.append(("tokens.css",palette))
        responses.extend([
            {"full_name":"acme/ui", "private":False,"default_branch":"main"},
            {"name":"main","commit":{"sha":commit}},
            {"truncated":False,"tree":[{"type":"blob","mode":"100644","path":name,"sha":str(i)*40,"size":len(data)} for i,(name,data) in enumerate(files)]},
            *[{"sha":str(i)*40,"encoding":"base64","content":b64encode(data).decode()} for i,(_,data) in enumerate(files)]
        ])
        field.fill("github.com/acme/ui")
        field.press("Enter")
        card = page.locator(".finding")
        card.get_by_text("Preview fix",exact=True).click()
        if not with_tokens:
            expect(card.get_by_role("button", name="Copy fix")).to_have_count(0)
            expect(card).to_contain_text("could not be verified")
            continue
        expect(card).to_contain_text("How to fix")
        expect(card.locator(".correction pre").first).to_have_text("color:var(--line);")
        expect(card.locator(".correction a")).to_have_attribute("href",f"https://github.com/acme/ui/blob/{commit}/card.css#L3")
        with page.expect_download() as downloaded:
            card.get_by_role("button",name="Download patch").click()
        patch = downloaded.value.path()
        assert commit in patch.read_text()
        with TemporaryDirectory() as work:
            target = Path(work)/"card.css"
            target.write_bytes(css)
            run(["git","apply","--check",str(patch)],cwd=work,check=True)
            run(["git","apply",str(patch)],cwd=work,check=True)
            assert target.read_bytes() == css.replace(b"color:var(--line);",b"color: var(--ink);")
    page.close()


def exercise_demo(browser, origin):
    import json
    page = browser.new_page(viewport={"width": 320, "height": 800}, reduced_motion="reduce")
    page.goto(origin)
    page.get_by_role("button", name="Explore synthetic demo").press("Enter")
    expect(page.locator(".finding")).to_have_count(5, timeout=25000)
    expect(page.locator(".results .warning:visible")).to_have_count(0)
    expect(page.locator(".overview")).to_be_hidden()
    page.get_by_role("button",name="Spacing",exact=True).press("Enter")
    expect(page.locator(".finding")).to_have_count(2)
    page.get_by_role("button",name="All",exact=True).press("Enter")
    first = page.locator(".finding").first
    first.get_by_text("View source", exact=False).press("Enter")
    expect(first.locator(".place")).to_have_count(2)
    expect(first.locator("a")).to_have_count(0)
    semantic = page.locator(".finding").filter(has_text="--text-muted")
    semantic.get_by_text("Preview fix", exact=True).press("Enter")
    expect(semantic.locator(".theme")).to_have_count(2)
    expect(semantic.locator(".theme").last).to_contain_text("changed")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.get_by_role("button", name="Discovery report").click()
    with page.expect_download() as downloaded:
        page.get_by_role("button", name="Export report").click()
    data = json.loads(downloaded.value.path().read_text())
    assert data["enforcement"]["matched"] == 2
    assert len(data["enforcement"]["findings"]) == 5
    assert data["requests"] == 0 and len(data["discovery"]["tokens"]) == 6
    page.locator("#load").set_input_files(downloaded.value.path())
    expect(page.locator(".review")).to_be_visible()
    expect(page.locator(".results")).to_have_count(0)
    page.close()
