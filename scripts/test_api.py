#!/usr/bin/env python3
"""API authorization tests (slice 6). Starts a local Pages dev server on a scratch database, then checks:

- every non-public endpoint answers 401 when signed out (derived from the files in functions/api/);
- /api/me is 401 signed out and 200 signed in; a non-allowlisted email is refused;
- slice 7: entries, versions, collections (entry_tests): a second user reaches none of them; soft delete and Undo;
  versions are kept and restorable; a retry changes nothing; two saves at once get two version numbers;
- user A gets 404 for user B's profile, for reads and writes, and A's own profile works;
- writes without the right Origin are refused; logout ends the session;
- every answer under /api/ carries the security headers (functions/api/_middleware.js) and no open CORS header;
- the OpenID token checks (scripts/test_oidc.mjs: signature, issuer, audience, nonce, expiry, verified email, replay);
- sign-out removes tc.drafts and tc.schema and nothing brings them back (scripts/test_signout.mjs).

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
import threading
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


def entry_tests(a, b, pa, pb, child):
    """Slice 7: collections, entries and versions. B (a second user) must reach none of A's rows."""
    new_id = lambda: secrets.token_urlsafe(16)
    status, cols = a.call("GET", f"/api/collections?profile={pa}")
    mine = [c for c in (cols or {}).get("collections", []) if c["type"] == "life_story"]
    check("A has a default 'My story' collection", status == 200 and len(mine) == 1 and mine[0]["title"] == "My story", status)
    check("asking again creates no second default", a.call("GET", f"/api/collections?profile={pa}")[1]["collections"] == cols["collections"])
    default = mine[0]["id"] if mine else ""
    status, body = b.call("GET", f"/api/collections?profile={pa}")
    check("B gets 404 for A's collections", status == 404, status)
    check("that 404 equals the 404 for a missing profile", body == b.call("GET", "/api/collections?profile=nope")[1])
    _, b_cols = b.call("GET", f"/api/collections?profile={pb}")
    check("B's default collection is a different one", b_cols["collections"][0]["id"] != default)

    e1 = new_id()
    status, entry = a.call("POST", "/api/entries", {"id": e1, "profile_id": pa, "occurred_at": "2026-12-01", "text": "First words"})
    check("A creates an entry in the default collection", status == 201 and entry["collection_id"] == default, status)
    status, again = a.call("POST", "/api/entries", {"id": e1, "profile_id": pa, "occurred_at": "2026-12-01", "text": "First words"})
    check("sending the same id again is a harmless retry (200, same entry)", status == 200 and again["id"] == e1, status)
    check("the retry added no version", len(a.call("GET", f"/api/entries/{e1}/versions")[1]["versions"]) == 1)
    check("B cannot take A's entry id (409)", b.call("POST", "/api/entries", {"id": e1, "profile_id": pb, "occurred_at": "2026-12-01", "text": "mine now"})[0] == 409)
    check("B cannot create an entry in A's profile", b.call("POST", "/api/entries", {"id": new_id(), "profile_id": pa, "occurred_at": "2026-12-01", "text": "x"})[0] == 404)
    check("B cannot create an entry in A's collection",
          b.call("POST", "/api/entries", {"id": new_id(), "profile_id": pb, "collection_id": default, "occurred_at": "2026-12-01", "text": "x"})[0] == 404)
    check("A cannot put an entry in a collection of another profile of A's own",
          a.call("POST", "/api/entries", {"id": new_id(), "profile_id": child, "collection_id": default, "occurred_at": "2026-12-01", "text": "x"})[0] == 404)
    check("a write without the right Origin is refused",
          a.call("POST", "/api/entries", {"id": new_id(), "profile_id": pa, "occurred_at": "2026-12-01", "text": "x"}, origin=False)[0] == 403)

    for label, body in (("empty text", {"text": "  "}), ("text over the limit", {"text": "x" * 20001}),
                        ("an impossible date", {"occurred_at": "2026-02-30"}), ("a text date", {"occurred_at": "yesterday"}),
                        ("a bad id", {"id": "short"})):
        full = {"id": new_id(), "profile_id": pa, "occurred_at": "2026-12-01", "text": "ok"}
        full.update(body)
        check(f"create with {label} is 400", a.call("POST", "/api/entries", full)[0] == 400)

    e2 = new_id()
    check("a year alone is a valid date", a.call("POST", "/api/entries", {"id": e2, "profile_id": pa, "occurred_at": "1963", "text": "The old house"})[0] == 201)
    status, listing = a.call("GET", f"/api/entries?profile={pa}")
    ids = [e["id"] for e in listing["entries"]]
    check("the timeline lists newest event first", status == 200 and ids == [e1, e2], ids)
    check("the list carries an excerpt, not the whole text", "excerpt" in listing["entries"][0] and "text" not in listing["entries"][0])
    check("the list defaults to the user's own profile", a.call("GET", "/api/entries")[1]["entries"] == listing["entries"])
    status, body = b.call("GET", f"/api/entries?profile={pa}")
    check("B gets 404 for A's timeline", status == 404 and body == b.call("GET", "/api/entries?profile=nope")[1], status)
    check("B's own timeline is empty", b.call("GET", f"/api/entries?profile={pb}")[1]["entries"] == [])
    check("a bad page size is 400", a.call("GET", "/api/entries?limit=101")[0] == 400)

    for method, path, body in (("GET", f"/api/entries/{e1}", None), ("PATCH", f"/api/entries/{e1}", {"text": "Hacked"}),
                               ("DELETE", f"/api/entries/{e1}", None), ("POST", f"/api/entries/{e1}/undelete", {}),
                               ("GET", f"/api/entries/{e1}/versions", None), ("POST", f"/api/entries/{e1}/versions", {"n": 1})):
        status, got = b.call(method, path, body)
        missing = a.call(method, "/api/entries/missing" + path.split(e1)[1], body)
        check(f"B gets the same 404 as for a missing entry: {method} {path.split(e1)[1] or '/entry'}", (status, got) == missing, status)
    status, still = a.call("GET", f"/api/entries/{e1}")
    check("A's entry is unchanged after B's attempts", status == 200 and still["text"] == "First words")

    status, edited = a.call("PATCH", f"/api/entries/{e1}", {"text": "Second words"})
    check("A edits the text", status == 200 and edited["text"] == "Second words", status)
    versions = a.call("GET", f"/api/entries/{e1}/versions")[1]["versions"]
    check("the edit made version 2 and kept version 1", [v["n"] for v in versions] == [2, 1] and versions[1]["text"] == "First words")
    a.call("PATCH", f"/api/entries/{e1}", {"text": "Second words"})
    check("saving the same text again makes no version", len(a.call("GET", f"/api/entries/{e1}/versions")[1]["versions"]) == 2)
    status, dated = a.call("PATCH", f"/api/entries/{e1}", {"occurred_at": "2026-11-30"})
    check("changing only the date works and makes no version",
          status == 200 and dated["occurred_at"] == "2026-11-30" and len(a.call("GET", f"/api/entries/{e1}/versions")[1]["versions"]) == 2)
    check("an empty edit is 400", a.call("PATCH", f"/api/entries/{e1}", {})[0] == 400)

    status, restored = a.call("POST", f"/api/entries/{e1}/versions", {"n": 1})
    versions = a.call("GET", f"/api/entries/{e1}/versions")[1]["versions"]
    check("restoring version 1 brings the first words back as version 3",
          status == 200 and restored["text"] == "First words" and versions[0]["n"] == 3 and versions[0]["made_by"] == "restore" and len(versions) == 3, status)
    check("restoring a version that does not exist is 404", a.call("POST", f"/api/entries/{e1}/versions", {"n": 99})[0] == 404)
    check("restoring with a bad number is 400", a.call("POST", f"/api/entries/{e1}/versions", {"n": "x"})[0] == 400)

    results = []
    threads = [threading.Thread(target=lambda t=t: results.append(a.call("PATCH", f"/api/entries/{e1}", {"text": t})[0])) for t in ("Race one", "Race two")]
    [t.start() for t in threads]
    [t.join() for t in threads]
    numbers = [v["n"] for v in a.call("GET", f"/api/entries/{e1}/versions")[1]["versions"]]
    check("two saves at the same moment get different version numbers", results == [200, 200] and numbers == [5, 4, 3, 2, 1], f"{results} {numbers}")

    check("B cannot delete A's entry", b.call("DELETE", f"/api/entries/{e2}")[0] == 404)
    check("A deletes an entry", a.call("DELETE", f"/api/entries/{e2}")[0] == 200)
    check("a deleted entry is missing for GET, PATCH, versions and restore",
          [a.call("GET", f"/api/entries/{e2}")[0], a.call("PATCH", f"/api/entries/{e2}", {"text": "z"})[0],
           a.call("GET", f"/api/entries/{e2}/versions")[0], a.call("POST", f"/api/entries/{e2}/versions", {"n": 1})[0]] == [404] * 4)
    check("a deleted entry leaves the timeline", [e["id"] for e in a.call("GET", f"/api/entries?profile={pa}")[1]["entries"]] == [e1])
    check("deleting twice is 404 (the client treats that as done)", a.call("DELETE", f"/api/entries/{e2}")[0] == 404)
    check("B cannot undo A's delete", b.call("POST", f"/api/entries/{e2}/undelete", {})[0] == 404)
    status, back = a.call("POST", f"/api/entries/{e2}/undelete", {})
    check("A undoes the delete; the entry and its versions are back",
          status == 200 and back["text"] == "The old house" and len(a.call("GET", f"/api/entries/{e2}/versions")[1]["versions"]) == 1, status)

    kid = new_id()
    check("A writes in the child profile; B cannot read it",
          a.call("POST", "/api/entries", {"id": kid, "profile_id": child, "occurred_at": "2026-12-02", "text": "A drawing"})[0] == 201
          and b.call("GET", f"/api/entries/{kid}")[0] == 404 and b.call("GET", f"/api/entries?profile={child}")[0] == 404)


def rate_limit_tests(port):
    """B4-P5: the 11th sign-in call in one window is 429 with Retry-After; the counter resets after the window.
    The test window is 3 seconds (RATE_LIMIT_WINDOW_SECONDS, a throwaway binding); production uses 60."""
    def hit(ip):
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=30)
        conn.request("GET", "/api/auth/login", headers={"CF-Connecting-IP": ip})
        res = conn.getresponse()
        res.read()
        conn.close()
        return res.status, res.getheader("Retry-After")

    ip, other = "203.0.113.7", "203.0.113.8"
    first = [hit(ip)[0] for _ in range(10)]
    check("sign-in calls 1 to 10 in one window are not limited", 429 not in first, first)
    status, retry = hit(ip)
    check("the 11th sign-in call is 429 with a Retry-After header", status == 429 and retry and retry.isdigit() and int(retry) >= 1, f"{status} {retry}")
    check("another client is not limited", hit(other)[0] != 429)
    time.sleep(4)
    check("the counter resets after the window", hit(ip)[0] != 429)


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
         "--binding", "DEV_TEST_SIGNIN=1", "--binding", "RATE_LIMIT_WINDOW_SECONDS=3", "--binding", f"AUTH_ALLOWLIST={a_mail},{b_mail}"],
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

        entry_tests(a, b, pa, pb, child["id"])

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

        rate_limit_tests(port)

        check("A signs out", a.call("POST", "/api/auth/logout")[0] == 200)
        check("A is signed out afterwards", a.call("GET", "/api/me")[0] == 401)
        stale = Client(port)
        stale.cookies = {"session": "not-a-real-token"}
        check("a made-up session cookie is 401", stale.call("GET", "/api/me")[0] == 401)
        oidc = subprocess.run(["node", "scripts/test_oidc.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(oidc.stdout.rstrip())
        check("the sign-in token checks (scripts/test_oidc.mjs) all pass", oidc.returncode == 0, oidc.stderr[-300:])
        out = subprocess.run(["node", "scripts/test_signout.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(out.stdout.rstrip())
        check("sign-out leaves no key of the person in storage (scripts/test_signout.mjs)", out.returncode == 0, out.stderr[-300:])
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
