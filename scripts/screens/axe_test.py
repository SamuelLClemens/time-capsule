#!/usr/bin/env python3
"""Accessibility test (B4-AXE): axe-core on every screen in headless Chrome, at 375 and 1280 px, day and night.

axe-core 4.14.1 is vendored under tools/axe-core/ (MPL-2.0), pinned by SHA-256 below and never shipped: the test
refuses to run when the file differs from the pin, and fails when any file under site/ contains axe. It runs
against the same local stub as run.py (invented data, no network beyond 127.0.0.1). Rules: WCAG 2.0 and 2.1 A and
AA, plus best practices. Any violation fails the run, whatever its impact. Python 3.9, standard library only.
Usage: python3 -I scripts/screens/axe_test.py [--list]   (CHROME=/path/to/chrome to pick a browser)
"""
import hashlib
import http.server
import json
import mimetypes
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
AXE = ROOT / "tools" / "axe-core" / "axe.min.js"
AXE_SHA256 = "29348999450cdf2849a8e70b7912fc2da85a849da39c0d0d5394f51d4a9ed95c"  # axe-core 4.14.1, npm and jsDelivr agree
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]
RUN = "axe.run(document, {runOnly: {type: 'tag', values: %s}, resultTypes: ['violations']}).then(r => JSON.stringify({v: r.violations.map(x => ({id: x.id, impact: x.impact, n: x.nodes.length, t: x.nodes.slice(0, 3).map(n => n.target.join(' '))})), rules: r.violations.length}))"


def pin_ok():
    """The vendored file is the pinned one, and nothing under site/ ships axe."""
    if hashlib.sha256(AXE.read_bytes()).hexdigest() != AXE_SHA256:
        return False, "tools/axe-core/axe.min.js differs from the pinned SHA-256"
    for f in (ROOT / "site").rglob("*"):
        if f.is_file() and f.suffix in (".js", ".html", ".json") and b"axe-core" in f.read_bytes():
            return False, f"axe-core appears in shipped file {f.relative_to(ROOT)}"
    return True, ""


def audit(cdp, base, source, list_only):
    """Every screen under signed-out and signed-in, 375 and 1280 px, day and night, English and Hebrew."""
    for signed in (False, True):
        for width in (375, 1280):
            for scheme in ("light", "dark"):
                for lang in ("en", "he"):
                    run.STATE["signed_in"] = signed
                    run.set_env(cdp, width, scheme, False)
                    for screen in run.SCREENS:
                        if screen == "gallery" and signed:
                            continue
                        tag = f"axe {screen.split('?')[0]}{'+' + screen.split('?')[1].split('=')[0] if '?' in screen else ''} {'in' if signed else 'out'} {width}px {'night' if scheme == 'dark' else 'day'} {lang}"
                        if list_only:
                            print(tag)
                            continue
                        cdp.call("Page.navigate", url="about:blank")
                        cdp.sleep(100)
                        cdp.call("Page.navigate", url=f"{base}/?lang={lang}#{screen}")
                        run.wait_ready(cdp, base)
                        cdp.value(source)
                        res = json.loads(cdp.value(RUN % json.dumps(TAGS), wait=True))
                        run.check(f"{tag}: violations 0", not res["v"], json.dumps(res["v"])[:300])


def self_test(cdp, base, source):
    """The audit must catch a planted defect: an image with no text alternative and a link with no name."""
    run.STATE["signed_in"] = False
    run.set_env(cdp, 375, "light", False)
    cdp.call("Page.navigate", url=f"{base}/?lang=en#home")
    run.wait_ready(cdp, base)
    cdp.value("(() => { document.body.insertAdjacentHTML('beforeend', '<img src=\"data:image/gif;base64,R0lGODlhAQABAAAAACw=\"><a href=\"#x\"></a>'); return true; })()")
    cdp.value(source)
    res = json.loads(cdp.value(RUN % json.dumps(TAGS), wait=True))
    ids = {x["id"] for x in res["v"]}
    run.check("self-test: planted image without alt is found", "image-alt" in ids, json.dumps(res["v"])[:160])
    run.check("self-test: planted link without a name is found", "link-name" in ids, json.dumps(res["v"])[:160])


def main():
    """Run everything; return the exit code."""
    list_only = "--list" in sys.argv
    ok, why = pin_ok()
    run.check("axe-core pinned and not shipped", ok, why)
    if not ok:
        return 1
    source = AXE.read_text(encoding="utf-8")
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), run.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        if not list_only:
            self_test(cdp, base, source)
        audit(cdp, base, source, list_only)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    if list_only:
        return 0
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
