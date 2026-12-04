#!/usr/bin/env python3
"""API authorization tests (slice 6). Starts a local Pages dev server on a scratch database, then checks:

- every non-public endpoint answers 401 when signed out (derived from the files in functions/api/);
- /api/me is 401 signed out and 200 signed in; a non-allowlisted email is refused;
- user A gets 404 for user B's profile, for reads and writes, and A's own profile works;
- writes without the right Origin are refused; logout ends the session;
- every answer under /api/ carries the security headers (functions/api/_middleware.js) and no open CORS header;
- the OpenID token checks (scripts/test_oidc.mjs: signature, issuer, audience, nonce, expiry, verified email, replay).

The test sign-in is the localhost-only bypass behind DEV_TEST_SIGNIN, passed as a throwaway binding; no secret
is read or written. Needs Node (scripts/guards/types.py shows where it lives). Python 3.9. Exit 1 on failure.
"""
import http.client
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = {"api/health.js", "api/auth/[[path]].js"}
NODE_BIN = Path.home() / "Library" / "Caches" / "be4now-node" / "node" / "bin"
API_HEADERS = ("content-security-policy", "x-content-type-options", "referrer-policy", "strict-transport-security",
               "x-robots-tag", "cross-origin-resource-policy", "cache-control")
RESULTS = []


def check(name, ok, detail=""):
    RESULTS.append(ok)
    print(f"{'ok  ' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail and not ok else ""))


class Client:
    """A tiny HTTP client that keeps cookies and never follows redirects."""

    def __init__(self, port):
        self.port, self.cookies = port, {}

    def headers(self, method, path, body=None):
        """Like call(), but returns (status, {lower-case header name: value}) and keeps no cookies."""
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=30)
        sent = {"Origin": f"http://127.0.0.1:{self.port}", "Cookie": "; ".join(f"{k}={v}" for k, v in self.cookies.items())}
        data = None
        if body is not None:
            data, sent["Content-Type"] = json.dumps(body), "application/json"
        conn.request(method, path, body=data, headers=sent)
        res = conn.getresponse()
        res.read()
        conn.close()
        return res.status, {k.lower(): v for k, v in res.getheaders()}

    def call(self, method, path, body=None, origin=True):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=30)
        headers = {"Cookie": "; ".join(f"{k}={v}" for k, v in self.cookies.items())}
        if origin:
            headers["Origin"] = f"http://127.0.0.1:{self.port}"
        data = None
        if body is not None:
            data = json.dumps(body)
            headers["Content-Type"] = "application/json"
        conn.request(method, path, body=data, headers=headers)
        res = conn.getresponse()
        text = res.read().decode()
        for key, value in res.getheaders():
            if key.lower() == "set-cookie":
                name, _, rest = value.partition("=")
                val = rest.split(";")[0]
                if "Max-Age=0" in value:
                    self.cookies.pop(name, None)
                else:
                    self.cookies[name] = val
        conn.close()
        try:
            return res.status, json.loads(text) if text else None
        except ValueError:
            return res.status, text


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def endpoints():
    """(file, url template, methods) for every endpoint file, from the files themselves."""
    found = []
    for f in sorted((ROOT / "functions" / "api").rglob("*.js")):
        if f.name.startswith("_"):
            continue  # a middleware, not an endpoint
        rel = f.relative_to(ROOT / "functions").as_posix()
        text = f.read_text()
        methods = [m.upper() for m in re.findall(r"export\s+(?:async\s+)?function\s+onRequest(Get|Post|Put|Patch|Delete)\b", text)]
        url = "/" + rel[:-3].replace("/index", "").replace("[id]", "no-such-id")
        found.append((rel, url, methods))
    return found


def main():
    env = dict(os.environ)
    if not shutil.which("node") and NODE_BIN.exists():
        env["PATH"] = f"{NODE_BIN}{os.pathsep}{env.get('PATH', '')}"
    wrangler = str(ROOT / "node_modules" / ".bin" / "wrangler")
    persist = tempfile.mkdtemp(prefix="be4now-test-")
    port = free_port()
    a_mail, b_mail = f"a-{secrets.token_hex(4)}@test.invalid", f"b-{secrets.token_hex(4)}@test.invalid"
    outsider = f"c-{secrets.token_hex(4)}@test.invalid"
    subprocess.run([wrangler, "d1", "migrations", "apply", "be4now", "--local", "--persist-to", persist],
                   cwd=ROOT, env=env, check=True, capture_output=True)
    log = open(os.path.join(persist, "server.log"), "w")
    server = subprocess.Popen(
        [wrangler, "pages", "dev", "site", "--port", str(port), "--ip", "127.0.0.1", "--persist-to", persist,
         "--binding", f"DEV_TEST_SIGNIN=1", "--binding", f"AUTH_ALLOWLIST={a_mail},{b_mail}"],
        cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
    try:
        for _ in range(120):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=1).close()
                break
            except OSError:
                time.sleep(0.5)
        else:
            print("FAIL  the dev server did not start; see", os.path.join(persist, "server.log"))
            return 1
        anon, a, b = Client(port), Client(port), Client(port)

        for rel, url, methods in endpoints():
            if rel in PUBLIC:
                continue
            for method in methods or ["GET"]:
                status, _ = anon.call(method, url, {} if method != "GET" else None)
                check(f"signed out: {method} {url} is 401", status == 401, status)

        status, _ = anon.call("GET", "/api/me")
        check("/api/me is 401 when signed out", status == 401, status)
        status, _ = anon.call("POST", "/api/auth/test-login", {"email": outsider})
        check("a non-allowlisted email is refused", status == 403, status)
        status, _ = anon.call("GET", "/api/me")
        check("the refused email got no session", status == 401, status)
        status, _ = Client(port).call("POST", "/api/auth/test-login", {"email": a_mail}, origin=False)
        check("test sign-in without an Origin header is refused", status == 403, status)

        check("user A signs in", a.call("POST", "/api/auth/test-login", {"email": a_mail})[0] == 200)
        check("user B signs in", b.call("POST", "/api/auth/test-login", {"email": b_mail})[0] == 200)
        status, me_a = a.call("GET", "/api/me")
        check("/api/me is 200 for A and lists A's profile", status == 200 and len(me_a["profiles"]) == 1, status)
        _, me_b = b.call("GET", "/api/me")
        pa, pb = me_a["profiles"][0]["id"], me_b["profiles"][0]["id"]
        check("A and B have different profiles", pa != pb)

        check("A reads A's profile", a.call("GET", f"/api/profiles/{pa}")[0] == 200)
        status, body = a.call("GET", f"/api/profiles/{pb}")
        check("A gets 404 for B's profile", status == 404, status)
        check("the 404 for B's profile equals the 404 for a missing one",
              body == a.call("GET", "/api/profiles/does-not-exist")[1])
        check("A cannot rename B's profile", a.call("PATCH", f"/api/profiles/{pb}", {"name": "Hacked"})[0] == 404)
        _, after = b.call("GET", f"/api/profiles/{pb}")
        check("B's profile is unchanged", after["name"] != "Hacked")
        status, renamed = a.call("PATCH", f"/api/profiles/{pa}", {"name": "Ann"})
        check("A renames A's profile", status == 200 and renamed["name"] == "Ann", status)
        check("a write with a foreign Origin is refused",
              a.call("PATCH", f"/api/profiles/{pa}", {"name": "X"}, origin=False)[0] == 403)
        status, child = a.call("POST", "/api/profiles", {"name": "Kid", "birth_year": 2018})
        check("A adds a child profile", status == 201 and child["kind"] == "child", status)
        check("B cannot read A's child profile", b.call("GET", f"/api/profiles/{child['id']}")[0] == 404)

        check("login without a configured provider redirects to the sign-in screen",
              anon.call("GET", "/api/auth/login")[0] == 302)
        check("an unknown auth route is 404", anon.call("GET", "/api/auth/nothing")[0] == 404)
        check("the callback without a code does not sign in",
              anon.call("GET", "/api/auth/callback")[0] == 302 and anon.call("GET", "/api/me")[0] == 401)

        for method, path, body, want in (("GET", "/api/health", None, 200), ("GET", "/api/me", None, 200),
                                         ("GET", "/api/auth/login", None, 302), ("GET", "/api/auth/nothing", None, 404),
                                         ("POST", "/api/profiles", {"name": "x" * 101}, 400), ("GET", "/api/no-such-endpoint", None, None)):
            status, got = a.headers(method, path, body)
            missing = [h for h in API_HEADERS if h not in got]
            wrong = [] if "'none'" in got.get("content-security-policy", "") and got.get("cache-control") == "no-store" else ["value"]
            open_cors = ["cors"] if "access-control-allow-origin" in got else []
            check(f"security headers on {method} {path}", not (missing or wrong or open_cors) and want in (None, status),
                  f"{status} {missing + wrong + open_cors}")
        status, got = anon.headers("GET", "/")
        check("the page keeps its own policy and sends no open CORS header",
              "script-src 'self'" in got.get("content-security-policy", "") and "access-control-allow-origin" not in got,
              sorted(got))

        check("A signs out", a.call("POST", "/api/auth/logout")[0] == 200)
        check("A is signed out afterwards", a.call("GET", "/api/me")[0] == 401)
        stale = Client(port)
        stale.cookies = {"session": "not-a-real-token"}
        check("a made-up session cookie is 401", stale.call("GET", "/api/me")[0] == 401)
        oidc = subprocess.run(["node", "scripts/test_oidc.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(oidc.stdout.rstrip())
        check("the sign-in token checks (scripts/test_oidc.mjs) all pass", oidc.returncode == 0, oidc.stderr[-300:])
    finally:
        server.terminate()
        try:
            server.wait(10)
        except subprocess.TimeoutExpired:
            server.kill()
        log.close()
        failed = not all(RESULTS)
        if not failed:
            shutil.rmtree(persist, ignore_errors=True)
    print(f"\n{sum(RESULTS)} of {len(RESULTS)} checks passed")
    return 1 if failed or not RESULTS else 0


if __name__ == "__main__":
    sys.exit(main())
