#!/usr/bin/env python3
"""Read-only live check of a deployed be4now host (B4-LIVECHECK). Not part of CI. Python 3.9, standard library only.

    python3 scripts/live_check.py www.be4now.com [--json] [--no-chrome]

Checks, one line each (PASS or FAIL):
  status     GET and HEAD of the main pages answer as expected (GET and HEAD only, nothing is sent or written)
  headers    every header under `/*` in site/_headers is present on `/` with the repository's value
             (a weaker or different value fails; header names are case-insensitive; the `!` line must be absent)
  not-found  unknown paths answer HTTP 404, not a 200 page
  redirects  http:// goes to https:// and the bare domain goes to the www host
  api        /api/health answers 200 with no-store
  console    headless Chrome loads `/`: 0 console errors (the signed-out 401 of /api/me is expected), 0 exceptions, 0 failed requests
  outside    0 requests to any host other than the site's own (so no analytics host can count the run)

Chrome starts once, on a scratch profile, with --host-resolver-rules mapping every host except the site's own to an
unroutable name, so a run can never reach (or be counted by) an analytics or other third-party host. Chrome and its
profile folder are removed in a finally block. Exit code 0 only when every check passes.
"""
import argparse
import http.client
import json
import os
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "screens"))
import cdp  # noqa: E402  (stdlib DevTools client shared with the screen tests)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "be4now-live-check/1"
NOT_FOUND_PATHS = ["/this-page-does-not-exist-live-check", "/.well-known/security.txt", "/api/this-does-not-exist"]


def repo_headers():
    """The `/*` block of site/_headers: (expected {lowercase name: value}, absent [lowercase names])."""
    expected, absent, in_block = {}, [], False
    with open(os.path.join(ROOT, "site", "_headers"), encoding="utf-8") as f:
        for raw in f:
            line = raw.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            if not line.startswith((" ", "\t")):
                in_block = line.strip() == "/*"
                continue
            if not in_block:
                continue
            text = line.strip()
            if text.startswith("!"):
                absent.append(text[1:].strip().lower())
            else:
                name, value = text.split(":", 1)
                expected[name.strip().lower()] = value.strip()
    return expected, absent


def fetch(method, url):
    """One request without following redirects. Returns (status, {lowercase header: value}). Never sends a body."""
    parts = urllib.parse.urlsplit(url)
    if parts.scheme == "https":
        conn = http.client.HTTPSConnection(parts.netloc, timeout=20, context=ssl.create_default_context())
    else:
        conn = http.client.HTTPConnection(parts.netloc, timeout=20)
    try:
        conn.request(method, (parts.path or "/") + (f"?{parts.query}" if parts.query else ""), headers={"User-Agent": UA})
        res = conn.getresponse()
        res.read()
        return res.status, {k.lower(): v for k, v in res.getheaders()}
    finally:
        conn.close()


def run_http(host):
    """The HTTP checks. Returns a list of (name, ok, detail)."""
    out = []
    base = f"https://{host}"
    apex = host[4:] if host.startswith("www.") else host

    got = {}
    for method in ("GET", "HEAD"):
        status, headers = fetch(method, base + "/")
        got[method] = (status, headers)
        out.append((f"status {method} /", status == 200, f"HTTP {status}"))
    for path in ("/robots.txt", "/manifest.webmanifest", "/sw.js"):
        status, _ = fetch("GET", base + path)
        out.append((f"status GET {path}", status == 200, f"HTTP {status}"))

    expected, absent = repo_headers()
    headers = got["GET"][1]
    for name, want in expected.items():
        have = headers.get(name)
        out.append((f"header {name}", have == want, "present, matches site/_headers" if have == want else
                    ("missing" if have is None else f"differs: live {have!r} vs repo {want!r}")))
    for name in absent:
        out.append((f"header {name} absent", name not in headers, "absent" if name not in headers else "present"))

    for path in NOT_FOUND_PATHS:
        status, _ = fetch("GET", base + path)
        out.append((f"not-found GET {path}", status == 404, f"HTTP {status}"))

    status, h = fetch("GET", f"http://{host}/")
    ok = status in (301, 308) and h.get("location", "").startswith(f"https://{host}")
    out.append(("redirect http to https", ok, f"HTTP {status} to {h.get('location')}"))
    if apex != host:
        status, h = fetch("GET", f"https://{apex}/")
        ok = status in (301, 308) and h.get("location", "").startswith(f"https://{host}")
        out.append(("redirect apex to www", ok, f"HTTP {status} to {h.get('location')}"))

    status, h = fetch("GET", base + "/api/health")
    out.append(("api GET /api/health", status == 200, f"HTTP {status}"))
    out.append(("api cache-control no-store", h.get("cache-control") == "no-store", f"{h.get('cache-control')}"))
    return out


def signed_out_401(entry, host):
    """True only for the 401 a signed-out visitor's /api/me answers by design."""
    return entry.get("url") == f"https://{host}/api/me" and "status of 401" in entry.get("text", "")


def run_chrome(host):
    """Load the home page once in headless Chrome. Returns (checks, blocked_note). One browser, always closed."""
    port = cdp.free_port()
    profile = tempfile.mkdtemp(prefix="livecheck-prof-")
    rules = f"MAP * ~NOTFOUND, EXCLUDE {host}, EXCLUDE 127.0.0.1, EXCLUDE localhost"
    args = [cdp.find_chrome(), "--headless=new", "--no-sandbox", f"--remote-debugging-port={port}",
            f"--user-data-dir={profile}", f"--host-resolver-rules={rules}", "--no-first-run",
            "--no-default-browser-check", "--disable-gpu", "--disable-background-networking",
            "--disable-component-update", "--disable-sync", "--disable-default-apps", "--metrics-recording-only"]
    proc = subprocess.Popen([*args, "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        cdp.wait_http(f"http://127.0.0.1:{port}/json/version")
        req = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT")
        with urllib.request.urlopen(req, timeout=10) as r:
            target = json.loads(r.read())
        c = cdp.CDP(target["webSocketDebuggerUrl"])
        for domain in ("Page", "Runtime", "Log", "Network"):
            c.call(f"{domain}.enable")
        c.call("Page.navigate", url=f"https://{host}/")
        deadline = time.time() + 30
        while time.time() < deadline and c.value("document.readyState") != "complete":
            time.sleep(0.3)
        c.sleep(4000)  # late scripts, fonts, the service worker registration
        c.sleep(0)
        errors, outside, requests = [], [], 0
        for ev in c.events:
            m, p = ev.get("method"), ev.get("params", {})
            if m == "Runtime.consoleAPICalled" and p.get("type") == "error":
                errors.append("console.error: " + " ".join(str(a.get("value", a.get("description", ""))) for a in p.get("args", []))[:160])
            elif m == "Runtime.exceptionThrown":
                errors.append("exception: " + str(p.get("exceptionDetails", {}).get("text"))[:160])
            elif m == "Log.entryAdded" and p.get("entry", {}).get("level") == "error" and not signed_out_401(p["entry"], host):
                errors.append("log: " + p["entry"].get("text", "")[:160] + " " + p["entry"].get("url", "")[:100])
            elif m == "Network.loadingFailed" and not p.get("canceled"):
                errors.append("request failed: " + str(p.get("errorText")))
            elif m == "Network.requestWillBeSent":
                requests += 1
                netloc = urllib.parse.urlsplit(p["request"]["url"]).netloc
                if p["request"]["url"].startswith(("http:", "https:")) and netloc != host:
                    outside.append(netloc)
    finally:
        cdp.stop_chrome(proc, profile)
    checks = [
        ("console errors", not errors, "0 console errors" if not errors else f"{len(errors)}: " + "; ".join(sorted(set(errors)))[:300]),
        ("outside requests", not outside, f"0 of {requests} requests left {host}" if not outside else
         "to " + ", ".join(sorted(set(outside)))),
    ]
    return checks, rules, len(errors), requests


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("host", help="live host name, for example www.be4now.com (no scheme, no path)")
    ap.add_argument("--json", action="store_true", help="print one JSON object instead of the table")
    ap.add_argument("--no-chrome", action="store_true", help="skip the browser checks (HTTP checks only)")
    a = ap.parse_args()
    if "/" in a.host or ":" in a.host:
        sys.exit("host must be a bare host name such as www.be4now.com")

    checks = run_http(a.host)
    blocked, console_errors, requests = None, None, None
    if not a.no_chrome:
        extra, blocked, console_errors, requests = run_chrome(a.host)
        checks += extra
    hdr = [c for c in checks if c[0].startswith("header ") and not c[0].endswith("absent")]
    hdr_ok = sum(1 for c in hdr if c[1])
    fails = [c for c in checks if not c[1]]
    summary = (f"LIVE-CHECK host={a.host} checks={len(checks) - len(fails)}/{len(checks)} headers={hdr_ok}/{len(hdr)} "
               f"console_errors={console_errors if console_errors is not None else 'skipped'} "
               f"result={'PASS' if not fails else 'FAIL'}")
    if a.json:
        print(json.dumps({"host": a.host, "date": time.strftime("%Y-%m-%d", time.gmtime()), "summary": summary,
                          "blocked_rule": blocked, "browser_requests": requests,
                          "checks": [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks]}, indent=2))
    else:
        for n, ok, d in checks:
            print(f"{'PASS' if ok else 'FAIL'}  {n:<34} {d}")
        if blocked:
            print(f"INFO  chrome host rule: {blocked}  (every other host is unroutable)")
        print(summary)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
