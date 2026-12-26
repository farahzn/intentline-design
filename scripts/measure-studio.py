"""Local synthetic measurements after npm run build. Outputs metrics only."""
import json
import shutil
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
generate = """
import { analyzeCss } from "@intentline/engine";
const expectations = Array.from({length:Number(process.argv[1])}, (_,i)=>({
  selector:".card"+i, property:"color", token:"ink"+i
}));
const tokens = Object.fromEntries(expectations.map(e=>[e.token,{kind:"color",value:"#fff"}]));
const source = expectations.map(e=>e.selector+"{color:#000}").join("\\n");
const start = performance.now();
const report = analyzeCss({fileName:"card.css",source,expectations,tokens});
const ms = performance.now()-start;
console.log(JSON.stringify({ms,rss:process.memoryUsage().rss,report}));
"""


def frame(page):
    return page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(performance.now()))))")


handler = partial(SimpleHTTPRequestHandler, directory=root / "apps/studio/dist")
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    print("rows,scan_ms,rss_MiB,bytes,import_ms,filter_ms,heap_delta_MiB")
    for n in (50, 250, 500, 1000, 2000):
        result = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", generate, str(n)], cwd=root))
        data = json.dumps(result["report"], separators=(",", ":")).encode()
        assert len(result["report"]["findings"]) == n
        page = browser.new_page()
        page.goto(f"http://127.0.0.1:{server.server_port}")
        page.wait_for_selector(".row")
        cdp = page.context.new_cdp_session(page)
        heap = lambda: cdp.send("Runtime.getHeapUsage")["usedSize"]
        before = heap()
        start = frame(page)
        page.locator("#load").set_input_files(
            {"name": "bench.json", "mimeType": "application/json", "buffer": data})
        page.wait_for_function("(n)=>document.querySelectorAll('.row').length===n || !!document.querySelector('[role=alert]')", arg=n)
        end = frame(page)
        delta = heap()-before
        if page.locator("[role=alert]").count():
            print(n, "rejected", len(data), round(end-start))
        else:
            start_filter = frame(page)
            page.get_by_role("searchbox").fill(".card"+str(n-1))
            page.wait_for_function("()=>document.querySelectorAll('.row').length===1")
            print(n, round(result["ms"]), round(result["rss"]/2**20), len(data),
                  round(end-start), round(frame(page)-start_filter), round(delta/2**20, 1))
        page.close()
    browser.close()
    server.shutdown()
