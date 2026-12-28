#!/usr/bin/env python3
"""Screen tests (B4-SCREENS): every screen in headless Chrome against a local stub of the site.

For each screen, in signed-out and signed-in states, at 375 and 1280 px, day and night, English and Hebrew
(mirrored), and at 375 px with iPhone safe-area insets, it measures:
  - sideways scroll (document wider than the window): must be 0 px;
  - tap targets under 64 px (buttons, links outside running text, fields, summaries): must be 0;
  - console errors and uncaught exceptions: must be 0.
The update test lives in scripts/screens/update_test.py (B4-UPD1).

The server is this file: it serves site/ and answers /api/ with invented data (no real API, no database, no
network beyond 127.0.0.1). Python 3.9, standard library only. Exit 1 on any failure.
Usage: python3 scripts/screens/run.py [--list]   (CHROME=/path/to/chrome to pick a browser)
"""
import http.server
import json
import mimetypes
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import start_chrome, stop_chrome  # noqa: E402

SITE = Path(__file__).resolve().parents[2] / "site"
SCREENS = ["home", "signin", "entry", "interview", "entry?id=ENTRY1", "timeline", "timeline?undo=aaaaaaaaaaaaaaaaaaaaaa",
           "account", "account-delete", "gallery", "collections", "trip?id=TRIP1AAAAAAAAAAAAAAAA", "about", "privacy", "terms"]
# Every name below is invented.
USER = {"user": {"id": "u1", "email": "test@example.invalid", "locale": "en"}, "profiles": [{"id": "p1", "kind": "self", "name": "Test"}]}
ENTRY = {"id": "ENTRY1", "profile_id": "p1", "collection_id": "c1", "occurred_at": "1990-05", "text": "A made-up story about a trip.",
         "language": "en", "created_at": 1, "updated_at": 2}
TRIP_NOTES = [{"id": f"TRIPNOTE{i}AAAAAAAAAAAAAA", "collection_id": "TRIP1AAAAAAAAAAAAAAAA", "occurred_at": "2026-12-01", "excerpt": f"Stop number {i}, a made-up note.",
               "lat": 38.70 + i * 0.006, "lng": -9.15 + (i % 3) * 0.008, "place": None, "created_at": 1790000000 + i * 3600} for i in range(1, 6)]
STATE = {"signed_in": False, "sw_rev": 0, "empty": False}


class Handler(http.server.BaseHTTPRequestHandler):
    """Serves site/ and a stub /api/."""

    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass  # the page left before the answer was sent

    def send(self, status, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        self.do_GET()

    do_PATCH = do_DELETE = do_POST

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.startswith("/api/"):
            return self.api(path)
        if path == "/":
            path = "/index.html"
        f = (SITE / path.lstrip("/")).resolve()
        if SITE not in f.parents or not f.is_file():
            return self.send(404, b"not found", "text/plain")
        data = f.read_bytes()
        if path == "/sw.js":  # a new byte makes the browser see a new worker version
            data += f"\n// rev {STATE['sw_rev']}\n".encode()
        if path == "/asset-manifest.json":
            data = json.dumps({**json.loads(data), "version": f"rev{STATE['sw_rev']}"}).encode()
        ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
        self.send(200, data, ctype + ("; charset=utf-8" if ctype.startswith("text") or "javascript" in ctype else ""))

    def api(self, path):
        if path == "/api/me":
            return self.send(200, USER) if STATE["signed_in"] else self.send(401, {"error": "signed out"})
        if not STATE["signed_in"]:
            return self.send(401, {"error": "signed out"})
        if path == "/api/entries":
            if "collection=TRIP1" in self.path:
                return self.send(200, {"entries": TRIP_NOTES})
            if STATE["empty"]:
                return self.send(200, {"entries": []})
            return self.send(200, {"entries": [{"id": "ENTRY1", "occurred_at": "1990-05", "excerpt": ENTRY["text"], "created_at": 1, "photos": ["PHOTO1AAAAAAAAAAAAAAA", "PHOTO2AAAAAAAAAAAAAAA"]}]})
        if path.startswith("/api/media/"):  # so the timeline's pictures are real elements for axe and the layout checks
            return self.send(200, (SITE / "icons" / "icon-192.png").read_bytes(), "image/png")
        if path == "/api/interviews":
            return self.send(200, {"available": True})
        if path == "/api/collections":
            return self.send(200, {"collections": [{"id": "c1", "type": "life_story", "title": "My story"},
                                                   {"id": "TRIP1AAAAAAAAAAAAAAAA", "type": "trip", "title": "Lisbon in the spring"}]})
        if path.endswith("/versions"):
            return self.send(200, {"versions": [{"n": 1, "text": ENTRY["text"], "made_by": "person", "created_at": 1}]})
        if path.startswith("/api/entries/"):
            return self.send(200, ENTRY)
        return self.send(404, {"error": "unknown"})


# One page-side measurement. Tap targets: interactive elements that are visible, not hidden, and not links that
# sit inside a running line of text.
MEASURE = r"""(() => {
  const w = document.documentElement;
  const sideways = Math.max(0, Math.max(w.scrollWidth, document.body.scrollWidth) - w.clientWidth);
  const sel = 'button,a[href],select,input:not([type=hidden]),textarea,summary,[role=button],[tabindex]:not([tabindex="-1"])';
  const small = [];
  document.querySelectorAll(sel).forEach((e) => {
    if (e.closest('[hidden],[aria-hidden=true]') || e.hasAttribute('hidden')) return;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (e.tagName === 'A' && cs.display === 'inline') return;
    if (Math.round(r.width) < 64 || Math.round(r.height) < 64) {
      small.push((e.tagName + '.' + String(e.className).split(' ')[0] + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' "' + (e.textContent || '').trim().slice(0, 20) + '"'));
    }
  });
  return { sideways, small, dir: document.documentElement.dir, scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day' };
})()"""

FAILS = []
ROWS = []


def check(name, ok, detail=""):
    """Record one check and print it."""
    ROWS.append((name, ok))
    if not ok:
        FAILS.append(name)
    print(("ok   " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))


def wait_ready(cdp, base, timeout=20):
    """Wait for the document and for the screen to draw (the app fills #app asynchronously)."""
    end = time.time() + timeout
    while time.time() < end:
        if cdp.value("document.readyState") == "complete" and cdp.value("(document.getElementById('app')||{}).children?.length || 0"):
            break
        time.sleep(0.15)
    cdp.sleep(700)


def set_env(cdp, width, scheme, insets):
    """Window size, colour scheme and safe-area insets."""
    cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=812 if width < 800 else 900, deviceScaleFactor=2 if width < 800 else 1, mobile=width < 800)
    cdp.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-color-scheme", "value": scheme}])
    try:
        cdp.call("Emulation.setSafeAreaInsetsOverride", insets={"top": 47, "bottom": 34, "left": 0, "right": 0} if insets else {"top": 0, "bottom": 0, "left": 0, "right": 0})
    except RuntimeError:
        pass  # an older Chrome has no insets override; the run still measures everything else


def run_screens(cdp, base, list_only):
    """Every screen under every environment."""
    envs = []
    for signed in (False, True):
        for width in (375, 1280):
            for scheme in ("light", "dark"):
                for lang in ("en", "he"):
                    envs.append((signed, width, scheme, lang, False))
        envs.append((signed, 375, "light", "en", True))
    for signed, width, scheme, lang, insets in envs:
        STATE["signed_in"] = signed
        set_env(cdp, width, scheme, insets)
        for screen in SCREENS:
            if screen == "gallery" and signed:
                continue
            tag = f"{screen.split('?')[0]}{'+' + screen.split('?')[1].split('=')[0] if '?' in screen else ''} {'in' if signed else 'out'} {width}px {'night' if scheme == 'dark' else 'day'} {lang}{' insets' if insets else ''}"
            if list_only:
                print(tag)
                continue
            cdp.events.clear()
            sep = "&" if "?" in screen else "?"
            cdp.call("Page.navigate", url="about:blank")
            cdp.sleep(100)
            cdp.call("Page.navigate", url=f"{base}/?lang={lang}#{screen}")
            wait_ready(cdp, base)
            m = cdp.value(MEASURE)
            errs = [e for e in cdp.events if e.get("method") == "Runtime.exceptionThrown"
                    or (e.get("method") == "Runtime.consoleAPICalled" and e["params"].get("type") == "error")
                    or (e.get("method") == "Log.entryAdded" and e["params"]["entry"].get("level") == "error"
                        and "401" not in e["params"]["entry"].get("text", "") and "404" not in e["params"]["entry"].get("text", ""))]
            check(f"{tag}: sideways scroll 0 px", m["sideways"] == 0, f"{m['sideways']} px")
            check(f"{tag}: tap targets under 64 px = 0", not m["small"], "; ".join(m["small"][:6]))
            check(f"{tag}: direction and scheme", m["dir"] == ("rtl" if lang == "he" else "ltr") and m["scheme"] == ("night" if scheme == "dark" else "day"), json.dumps(m)[:120])
            check(f"{tag}: console errors 0", not errs, str(errs[0])[:160] if errs else "")


def empty_state(cdp, base):
    """A signed-in person with no stories sees a picture and the next step, with no sideways scroll or small target."""
    STATE["signed_in"], STATE["empty"] = True, True
    try:
        for scheme in ("light", "dark"):
            set_env(cdp, 375, scheme, False)
            cdp.call("Page.navigate", url="about:blank")
            cdp.sleep(100)
            cdp.call("Page.navigate", url=f"{base}/?lang=en#timeline")
            wait_ready(cdp, base)
            cdp.sleep(500)
            m = cdp.value(MEASURE)
            tag = f"empty timeline 375px {scheme}"
            check(f"{tag}: picture shown", cdp.value("!!document.querySelector('.empty-art svg')") is True)
            check(f"{tag}: next step text shown", "Tell a story" in cdp.value("document.querySelector('.status').textContent"))
            check(f"{tag}: sideways scroll 0 px", m["sideways"] == 0, f"{m['sideways']} px")
            check(f"{tag}: tap targets under 64 px = 0", not m["small"], "; ".join(m["small"][:6]))
    finally:
        STATE["empty"] = False


def self_test(cdp, base):
    """The measurement must catch a planted defect: a 40 px button and a 2000 px wide block."""
    STATE["signed_in"] = False
    set_env(cdp, 375, "light", False)
    cdp.call("Page.navigate", url=f"{base}/?lang=en#home")
    wait_ready(cdp, base)
    cdp.value("""(() => { const b = document.createElement('button'); b.textContent = 'planted'; b.style.cssText = 'width:40px;height:40px';
      const d = document.createElement('div'); d.style.cssText = 'width:2000px;height:5px'; document.body.append(b, d); return true; })()""")
    m = cdp.value(MEASURE)
    check("self-test: planted wide block is seen as sideways scroll", m["sideways"] > 0, json.dumps(m)[:120])
    check("self-test: planted 40 px button is seen as a small tap target", any("planted" in x for x in m["small"]), json.dumps(m)[:160])


def main():
    """Run everything; return the exit code."""
    list_only = "--list" in sys.argv
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime", "Log"):
            cdp.call(d + ".enable")
        if not list_only:
            self_test(cdp, base)
        run_screens(cdp, base, list_only)
        if not list_only:
            empty_state(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    if list_only:
        return 0
    print(f"\n{sum(1 for _, ok in ROWS if ok)} of {len(ROWS)} checks passed; screens: {len(SCREENS)}")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
