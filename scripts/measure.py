#!/usr/bin/env python3
"""Measurements (B4-M1), read-only, not a CI guard. Prints numbers for docs/MEASURE-<date>.md.

  python3 -I scripts/measure.py static          dead code and duplicates in the repository (no browser, no network)
  python3 -I scripts/measure.py live [HOST]     what a first-time visitor's browser sends and stores on production
                                                (headless Chrome, 375 px, GET only, nothing typed, nothing submitted;
                                                needs the tool sandbox off; default host www.be4now.com)
Python 3.9, standard library only.
"""
import collections
import hashlib
import json
import re
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "screens"))


def static():
    """Exports nobody imports, text keys nobody reads, CSS classes nobody uses, and repeated blocks."""
    js = {p: p.read_text(encoding="utf-8") for p in sorted((ROOT / "site" / "js").rglob("*.js"))}
    allsrc = "\n".join(js.values())
    print("== dead code ==")
    dead = []
    for p, s in js.items():
        for m in re.finditer(r"^export (?:async )?(?:function|const|let|class) (\w+)", s, re.M):
            name = m.group(1)
            others = "\n".join(t for q, t in js.items() if q != p)
            if not re.search(r"\b%s\b" % name, others):
                dead.append(f"{p.relative_to(ROOT)}: {name}")
    print(f"exports never imported by another module: {len(dead)}")
    for d in dead:
        print("  " + d)
    en = json.loads((ROOT / "site/data/i18n/en.json").read_text(encoding="utf-8"))
    keys = []

    def walk(o, pre=""):
        for k, v in o.items():
            (walk(v, pre + k + ".") if isinstance(v, dict) else keys.append(pre + k))
    walk(en)
    unused = []
    for k in keys:
        stem = k.rsplit(".", 1)[0] + "."
        if k not in allsrc and not re.search(r"t\(`" + re.escape(stem), allsrc) and f"'{k}'" not in allsrc:
            unused.append(k)
    print(f"text keys in en.json: {len(keys)}; not found in any module (some are built from a prefix, check by hand): {len(unused)}")
    for k in unused:
        print("  " + k)
    css = "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / "site" / "css").glob("*.css"))
    classes = sorted(set(re.findall(r"\.([a-z][a-z0-9_-]+)", re.sub(r"/\*.*?\*/", "", css, flags=re.S))))
    html = (ROOT / "site" / "index.html").read_text(encoding="utf-8")
    unusedcss = [c for c in classes if c not in allsrc and c not in html and not re.search(re.escape(c.split("--")[0].split("__")[0]) + r"[\w-]*", allsrc)]
    print(f"CSS classes: {len(classes)}; never named in any module or index.html (even by prefix): {len(unusedcss)}")
    for c in unusedcss:
        print("  ." + c)
    print("== duplicates ==")
    seen = collections.defaultdict(list)
    for p, s in js.items():
        lines = [re.sub(r"\s+", " ", ln.strip()) for ln in s.splitlines()]
        for i in range(len(lines) - 5):
            win = lines[i:i + 6]
            if sum(len(x) > 8 and not x.startswith(("*", "/", "}", "import")) for x in win) >= 6:
                seen[hashlib.sha1("\n".join(win).encode()).hexdigest()].append(f"{p.relative_to(ROOT)}:{i + 1}")
    groups = [v for v in seen.values() if len({x.split(':')[0] + ':' + str(int(x.split(':')[1]) // 6) for x in v}) > 1]
    print(f"blocks of 6 identical lines that occur more than once: {len(groups)}")
    for g in groups[:15]:
        print("  " + ", ".join(g))
    lines_total = sum(len(s.splitlines()) for s in js.values())
    print(f"site/js: {len(js)} files, {lines_total} lines")


def live(host):
    """One first-time visit per screen: requests by host, cookies, stored keys, timing, analytics script."""
    from cdp import start_chrome, stop_chrome
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime", "Network"):
            cdp.call(d + ".enable")
        cdp.call("Emulation.setDeviceMetricsOverride", width=375, height=812, deviceScaleFactor=2, mobile=True)
        for screen in ("home", "signin", "timeline", "entry", "account"):
            cdp.call("Page.navigate", url="about:blank")
            cdp.sleep(200)
            cdp.events.clear()
            cdp.call("Network.clearBrowserCookies")
            cdp.call("Page.navigate", url=f"https://{host}/#{screen}")
            cdp.sleep(4000)
            urls = [e["params"]["request"] for e in cdp.events if e.get("method") == "Network.requestWillBeSent"]
            hosts = collections.Counter(urllib.parse.urlsplit(u["url"]).netloc for u in urls if u["url"].startswith("http"))
            methods = collections.Counter(u["method"] for u in urls)
            posts = [urllib.parse.urlsplit(u["url"]).path for u in urls if u["method"] != "GET"]
            cookies = cdp.call("Network.getAllCookies")["cookies"]
            stored = cdp.value("JSON.stringify({ls: Object.keys(localStorage), ss: Object.keys(sessionStorage)})")
            nav = cdp.value("(() => { const n = performance.getEntriesByType('navigation')[0]; return JSON.stringify({dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), shown: document.getElementById('app').children.length > 0}); })()")
            analytics = cdp.value("!!document.querySelector('script[src*=\"cloudflareinsights\"],script[data-cf-beacon]') || [...performance.getEntriesByType('resource')].some(r => /cloudflareinsights|beacon/i.test(r.name))")
            apis = sorted({urllib.parse.urlsplit(u["url"]).path for u in urls if "/api/" in u["url"]})
            print(f"{screen}: requests {len(urls)}, hosts {dict(hosts)}, methods {dict(methods)}, non-GET {posts}, api paths {apis}, "
                  f"cookies {[c['name'] for c in cookies]}, storage {stored}, timing_ms {nav}, analytics script {analytics}")
    finally:
        stop_chrome(proc, profile)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "static":
        static()
    elif mode == "live":
        live(sys.argv[2] if len(sys.argv) > 2 else "www.be4now.com")
    else:
        sys.exit(__doc__)
