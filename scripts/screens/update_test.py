#!/usr/bin/env python3
"""Update delivery test (B4-UPD1): the owner's rule, proven on a local server in headless Chrome at 375 px.

Owner rule, 2026-12-11: sites already on someone's phone must update, and nobody may lose anything on their phone.
Release A is served, the app is opened, text is typed into a story that holds unsent words, release B is published on the
same server, and the person returns to the app (the check on return). Then:
  1. the new release is noticed (a waiting worker, both shell caches present);
  2. the page does not reload, no typed text is lost, the page still runs A's files, and A's worker still controls it
     (a waiting worker never takes over a page with typed words, nor forces a navigation);
  3. after the person saves and taps "Update ready", the page reloads once and the version line shows B;
  4. everything stored on the phone before the update (localStorage, IndexedDB) is still there, and only B's shell cache remains.
Also: every start address ever shipped (PAST_ADDRESSES) still answers with the current app. Local servers only.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/update_test.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import shutil
import sys
import tempfile
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))
from cdp import start_chrome, stop_chrome  # noqa: E402
from guards import manifest as gm  # noqa: E402

SITE = HERE.parents[1] / "site"
# Every start address and manifest location that was ever shipped (git history, checked 2026-12-11; docs/update-delivery.md):
#   "/"                     start_url and scope of every manifest since PR 64 (ff5a4ae); before it, a Home Screen shortcut opened "/"
#   "/index.html"           the same document under its file name (Pages answers it with a redirect to "/")
#   "/manifest.webmanifest" the manifest, linked from index.html since PR 64, never moved
#   "/sw.js"                the worker, registered with scope "/" since PR 69 (0051ba9), never moved
# Hosts that cannot be tested here (checked by scripts/live_check.py instead): www.be4now.com, the bare be4now.com (redirects
# to www) and the Pages preview address.
PAST_ADDRESSES = ["/", "/index.html", "/manifest.webmanifest", "/sw.js"]
USER = {"user": {"id": "u1", "email": "test@example.invalid", "locale": "en"}, "profiles": [{"id": "p1", "kind": "self", "name": "Test"}]}
TYPED = "Words typed before the update, not saved yet."
MARK = "\nwindow.__release = 'B';\n"
FAILS = []
COUNT = [0]


def check(name, ok, detail=""):
    COUNT[0] += 1
    if not ok:
        FAILS.append(name)
    print(("ok   " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))


def build_release(dest, mutate):
    """Copy site/ to dest, optionally append a marker to home.js, and write a consistent manifest and worker version."""
    shutil.copytree(SITE, dest)
    if mutate:
        with open(dest / "js/screens/home.js", "a", encoding="utf-8") as f:
            f.write(mutate)
    import hashlib
    files = {}
    for p in sorted(dest.rglob("*")):
        rel = p.relative_to(dest).as_posix()
        if p.is_file() and rel not in gm.EXCLUDE and not p.name.startswith("."):
            files[rel] = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
    version = gm.derive_version(files)
    (dest / "asset-manifest.json").write_text(json.dumps({"version": version, "files": files}))
    sw = (dest / "sw.js").read_text()
    import re
    (dest / "sw.js").write_text(re.sub(r'^const VERSION = "[0-9a-f]*";', f'const VERSION = "{version}";', sw, flags=re.M))
    return version


class Server:
    """Serves one release folder; `root` can be switched to publish another release. Stub /api/ with invented data."""

    def __init__(self, root):
        self.root = Path(root)
        outer = self

        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def handle(self):
                try:
                    super().handle()
                except (BrokenPipeError, ConnectionResetError):
                    pass

            def send(self, status, data, ctype="application/json"):
                data = data if isinstance(data, bytes) else json.dumps(data).encode()
                self.send_response(status)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                path = self.path.split("?")[0]
                if path.startswith("/api/"):
                    return self.send(200, USER) if path == "/api/me" else self.send(200, {"entries": []})
                if path in ("/", "/index.html"):
                    path = "/index.html"
                f = (outer.root / path.lstrip("/")).resolve()
                if outer.root.resolve() not in f.parents or not f.is_file():
                    return self.send(404, b"not found", "text/plain")
                ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
                self.send(200, f.read_bytes(), ctype + ("; charset=utf-8" if ctype.startswith("text") or "javascript" in ctype else ""))

            def do_POST(self):
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}")
                self.send(200, {**body, "profile_id": "p1", "collection_id": "c1", "created_at": 1, "updated_at": 1})

        self.http = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.http.server_address[1]}"

    def close(self):
        self.http.shutdown()


def wait_for(cdp, expr, timeout=25):
    """Poll a page expression (may be async) until it is truthy."""
    for _ in range(int(timeout / 0.3)):
        if cdp.value(expr, wait=True):
            return True
        cdp.sleep(300)
    return False


def load(cdp, url):
    cdp.call("Page.navigate", url=url)
    wait_for(cdp, "document.readyState === 'complete' && document.getElementById('app') && document.getElementById('app').children.length > 0")
    cdp.sleep(400)


STATE = """(async () => { const r = await navigator.serviceWorker.getRegistration();
  const m = await (await fetch('/asset-manifest.json', { cache: 'no-store' })).json();
  return { marker: window.__marker || null, release: window.__release || null, running: m.version, waiting: !!(r && r.waiting),
    caches: (await caches.keys()).sort(), text: (document.getElementById('story') || {}).value || null,
    line: (document.querySelector('.foot__version') || {}).textContent || null,
    ls: localStorage.getItem('tc.keep'), drafts: localStorage.getItem('tc.drafts'),
    idb: await new Promise((ok) => { const q = indexedDB.open('tc-test'); q.onerror = () => ok(null);
      q.onsuccess = () => { try { const g = q.result.transaction('k').objectStore('k').get('a'); g.onsuccess = () => { q.result.close(); ok(g.result); }; g.onerror = () => ok(null); } catch (e) { q.result.close(); ok(null); } }; }) }; })()"""


def update_scenario(tmp):
    save_label = json.loads((SITE / "data/i18n/en.json").read_text(encoding="utf-8"))["entry"]["save"]
    ver_a = build_release(tmp / "a", None)
    ver_b = build_release(tmp / "b", MARK)
    check("two different releases built", ver_a != ver_b, f"{ver_a} {ver_b}")
    srv = Server(tmp / "a")
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        cdp.call("Emulation.setDeviceMetricsOverride", width=375, height=812, deviceScaleFactor=1, mobile=False)
        load(cdp, f"{srv.url}/?lang=en#home")
        check("A: worker installed and in control", wait_for(cdp, "navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)"))
        cdp.call("Page.reload")
        load(cdp, f"{srv.url}/?lang=en#home")
        wait_for(cdp, "navigator.serviceWorker.controller && document.querySelector('.foot__version') && document.querySelector('.foot__version').textContent.length > 8")
        s = cdp.value(STATE, wait=True)
        check("A: version line shows release A", ver_a in (s["line"] or ""), str(s["line"]))
        check("A: no update button yet", cdp.value("document.getElementById('update-ready').hidden") is True)
        # Things already on the phone before the update.
        cdp.value("""(async () => { localStorage.setItem('tc.keep', 'kept'); await new Promise((ok) => { const q = indexedDB.open('tc-test', 2);
          q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => { const t = q.result.transaction('k', 'readwrite');
          t.objectStore('k').put('kept-idb', 'a'); t.oncomplete = () => { q.result.close(); ok(true); }; }; }); return true; })()""", wait=True)
        # Unsent words in a story.
        cdp.value("location.hash = '#entry'; true")
        wait_for(cdp, "!!document.getElementById('story')")
        # The first save asks the browser once to keep storage; here the answer is a refusal (rejected promise).
        cdp.value("window.__persistCalls = 0; navigator.storage.persist = () => { window.__persistCalls += 1; return Promise.reject(new Error('refused')); }; true")
        cdp.events.clear()
        cdp.value("window.__marker = 'alive'; const a = document.getElementById('story'); a.focus(); a.value = %s; a.dispatchEvent(new Event('input', {bubbles: true})); true" % json.dumps(TYPED))
        cdp.sleep(600)
        cdp.value("const a2 = document.getElementById('story'); a2.value += ' More.'; a2.dispatchEvent(new Event('input', {bubbles: true})); a2.value = %s; a2.dispatchEvent(new Event('input', {bubbles: true})); true" % json.dumps(TYPED))
        cdp.sleep(400)
        check("persist: asked exactly once for several saves", cdp.value("window.__persistCalls") == 1, str(cdp.value("window.__persistCalls")))
        check("persist: a refusal is quiet (no page error)", not [e for e in cdp.events if e.get("method") == "Runtime.exceptionThrown"])
        # An unsupported browser: no persist function at all.
        cdp.value("localStorage.removeItem('tc.persistAsked'); Object.defineProperty(navigator.storage, 'persist', {value: undefined, configurable: true}); true")
        cdp.events.clear()
        cdp.value("const a3 = document.getElementById('story'); a3.value += '.'; a3.dispatchEvent(new Event('input', {bubbles: true})); a3.value = %s; a3.dispatchEvent(new Event('input', {bubbles: true})); true" % json.dumps(TYPED))
        cdp.sleep(300)
        check("persist: unsupported browser is quiet and the draft is still kept", not [e for e in cdp.events if e.get("method") == "Runtime.exceptionThrown"] and TYPED in (cdp.value("localStorage.getItem('tc.drafts')") or ""))
        s = cdp.value(STATE, wait=True)
        check("typed words are kept on the device as a draft", TYPED in (s["drafts"] or ""))
        check("browser asked to keep storage once, first save (marker set)", cdp.value("localStorage.getItem('tc.persistAsked')") == "1")
        # Publish B and return to the app.
        srv.root = tmp / "b"
        cdp.value("document.dispatchEvent(new Event('visibilitychange')); true")
        noticed = wait_for(cdp, "navigator.serviceWorker.getRegistration().then(r => !!(r && r.waiting))", 30)
        cdp.sleep(3000)  # long enough for any takeover to have happened
        s = cdp.value(STATE, wait=True)
        check("1: the new release is noticed (waiting worker)", noticed and s["waiting"], str(s)[:200])
        check("1: both shell caches exist", len(s["caches"]) == 2 and any(ver_b in c for c in s["caches"]), str(s["caches"]))
        check("2: page not reloaded", s["marker"] == "alive", str(s)[:200])
        check("2: typed text still in the field", s["text"] == TYPED, str(s["text"]))
        check("2: draft still on the device", TYPED in (s["drafts"] or ""))
        check("2: page still runs release A (waiting worker did not take over)", s["running"] == ver_a and s["release"] is None, str(s)[:200])
        # The person saves, goes home and accepts.
        cdp.value("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === %s).click(); true" % json.dumps(save_label))
        saved = wait_for(cdp, "!(localStorage.getItem('tc.drafts') || '').includes('Words typed')", 15)
        check("saved: the draft was uploaded and removed", saved)
        cdp.value("location.hash = '#home'; true")
        shown = wait_for(cdp, "(() => { const b = document.getElementById('update-ready'); return !!b && !b.hidden; })()")
        check("3: 'Update ready' button shows on Home", shown)
        s = cdp.value(STATE, wait=True)
        check("3: version line still shows A before the tap", ver_a in (s["line"] or ""), str(s["line"]))
        cdp.value("document.getElementById('update-ready').click(); true")
        moved = wait_for(cdp, "window.__release === 'B' && !window.__marker", 30)
        check("3: after the tap the page reloaded once into release B", moved)
        wait_for(cdp, "document.querySelector('.foot__version') && document.querySelector('.foot__version').textContent.includes(%s)" % json.dumps(ver_b))
        cdp.sleep(500)
        s = cdp.value(STATE, wait=True)
        check("3: version line shows release B", ver_b in (s["line"] or ""), str(s["line"]))
        check("3: only release B's shell cache is left", len(s["caches"]) == 1 and ver_b in s["caches"][0], str(s["caches"]))
        check("4: localStorage item from before the update is still there", s["ls"] == "kept", str(s["ls"]))
        check("4: IndexedDB item from before the update is still there", s["idb"] == "kept-idb", str(s["idb"]))
    finally:
        stop_chrome(proc, profile)
        srv.close()


def address_scenario(tmp):
    root = tmp / "cur"
    build_release(root, None)
    srv = Server(root)
    import urllib.request
    try:
        index = (SITE / "index.html").read_bytes()
        manifest = json.loads((SITE / "manifest.webmanifest").read_text())
        sw = (root / "sw.js").read_bytes()
        for path in PAST_ADDRESSES:
            with urllib.request.urlopen(srv.url + path, timeout=10) as r:
                body = r.read()
                ok = r.status == 200
            want = {"/": index, "/index.html": index, "/sw.js": sw}.get(path)
            if path == "/manifest.webmanifest":
                ok = ok and json.loads(body).get("start_url") == "/" and json.loads(body).get("scope") == "/"
            else:
                ok = ok and body == want
            check(f"past address {path} answers with the current app", ok)
        check("manifest start_url and scope are in PAST_ADDRESSES", manifest["start_url"] in PAST_ADDRESSES and manifest["scope"] in PAST_ADDRESSES)
    finally:
        srv.close()


def main():
    mimetypes.add_type("application/javascript", ".js")
    tmp = Path(tempfile.mkdtemp(prefix="tc-upd-"))
    try:
        address_scenario(tmp)
        update_scenario(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{COUNT[0] - len(FAILS)} of {COUNT[0]} checks passed")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
