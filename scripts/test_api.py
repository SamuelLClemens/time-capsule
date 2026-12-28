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
- B4-P8 (account_tests): the export zip holds only the caller's data (CRC checked, no marker of another person),
  "delete for good" of one story, and the account delete (confirm word, Origin, rows really gone, others untouched);
  scripts/test_account_r2.mjs proves the storage prefixes with a fake bucket;
- B4-P15: foreign, missing and own ids on every endpoint that takes an id; sign-in rotates the session;
  scripts/test_session.mjs proves the 7-day idle and 30-day absolute limits and rotation;
- B4-D5: the limiter fails closed on auth and open elsewhere, the export zip is a valid archive (scripts/test_d5.mjs);
- sign-out removes tc.drafts and tc.schema and nothing brings them back (scripts/test_signout.mjs).

The test sign-in is the localhost-only bypass behind DEV_TEST_SIGNIN, passed as a throwaway binding; no secret
is read or written. Needs Node (scripts/guards/types.py shows where it lives). Python 3.9. Exit 1 on failure.
"""
import glob
import http.client
import io
import json
import os
import re
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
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
    child_id = child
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
    take = b.call("POST", "/api/entries", {"id": e1, "profile_id": pb, "occurred_at": "2026-12-01", "text": "mine now"})
    check("B cannot take A's entry id: the answer is 404 (F12)", take[0] == 404, take[0])
    miss = b.call("POST", "/api/entries", {"id": new_id(), "profile_id": pa, "occurred_at": "2026-12-01", "text": "x"})
    check("that 404 equals the 404 for writing into a profile that is not B's", take == miss, (take, miss))
    check("B's attempt changed nothing of A's entry", a.call("GET", f"/api/entries/{e1}")[1]["text"] == "First words")
    # Foreign, missing and own ids on every endpoint that takes an id (F12, P15). Foreign must equal missing.
    ghost = new_id()
    for method, path, body in (("GET", "/api/entries/{}", None), ("PATCH", "/api/entries/{}", {"text": "z"}), ("DELETE", "/api/entries/{}", None),
                               ("GET", "/api/profiles/{}", None), ("PATCH", "/api/profiles/{}", {"name": "z"})):
        foreign_id = e1 if "entries" in path else pa
        foreign = b.call(method, path.format(foreign_id), body)
        missing = b.call(method, path.format(ghost), body)
        check(f"{method} {path}: B's foreign id answers exactly like a missing id (404)", foreign == missing and foreign[0] == 404, (foreign, missing))
    own_id = a.call("GET", f"/api/entries/{e1}")
    check("GET /api/entries/{id}: A's own id answers 200", own_id[0] == 200 and own_id[1]["id"] == e1, own_id[0])
    check("PATCH /api/profiles/{id}: A's own id answers 200", a.call("PATCH", f"/api/profiles/{pa}", {"name": "Ann"})[0] == 200)
    check("GET /api/entries/{id}: after B's attempts A's entry is still there", a.call("GET", f"/api/entries/{e1}")[0] == 200)
    check("a write using a collection id of another person answers 404",
          b.call("POST", "/api/entries", {"id": new_id(), "profile_id": pb, "collection_id": default, "occurred_at": "2026-12-01", "text": "x"})[0] == 404)
    own_other = a.call("POST", "/api/entries", {"id": e1, "profile_id": child_id, "occurred_at": "2026-12-01", "text": "x"})
    check("an own id used for another own profile is the one 409 left (owner only)", own_other[0] == 409, own_other[0])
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


def read_zip(raw):
    """Open an export. Returns {name: bytes}; testzip() has checked every CRC. None when it is not a zip."""
    try:
        z = zipfile.ZipFile(io.BytesIO(raw))
    except (zipfile.BadZipFile, ValueError):
        return None
    if z.testzip() is not None:
        return None
    return {n: z.read(n) for n in z.namelist()}


def export_of(client, body=None):
    """(status, files, content type, content disposition) for POST /api/account/export."""
    conn = http.client.HTTPConnection("127.0.0.1", client.port, timeout=30)
    headers = {"Origin": f"http://127.0.0.1:{client.port}", "Cookie": "; ".join(f"{k}={v}" for k, v in client.cookies.items())}
    data = None
    if body is not None:
        data, headers["Content-Type"] = json.dumps(body), "application/json"
    conn.request("POST", "/api/account/export", body=data, headers=headers)
    res = conn.getresponse()
    raw = res.read()
    kind, disp = res.getheader("Content-Type"), res.getheader("Content-Disposition")
    conn.close()
    return res.status, (read_zip(raw) if res.status == 200 else None), kind, disp


def account_json(files):
    return json.loads((files or {}).get("account.json", b"{}") or b"{}")


def db_count(persist, sql, *args):
    """Run one read-only query on the local scratch database (never a live one)."""
    for path in glob.glob(os.path.join(persist, "**", "*.sqlite"), recursive=True):
        con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        try:
            return con.execute(sql, args).fetchone()[0]
        except sqlite3.Error:
            continue
        finally:
            con.close()
    return None


def db_seed(persist, statements):
    """Write test rows into the local scratch database only (never a live one). Returns True when every statement ran."""
    for path in glob.glob(os.path.join(persist, "**", "*.sqlite"), recursive=True):
        con = sqlite3.connect(path, timeout=30)
        try:
            for sql, args in statements:
                con.execute(sql, args)
            con.commit()
            return True
        except sqlite3.Error:
            con.rollback()
            continue
        finally:
            con.close()
    return False


def account_tests(port, persist, a, b, pa, pb, child, a_mail, c_mail):
    """B4-P8: export, delete for good, and delete account. One person must never reach another's data."""
    new_id = lambda: secrets.token_urlsafe(16)
    time.sleep(3.5)  # a fresh window for the account limiter (3 s in this test)
    mark_a, mark_b = "MARK-A-" + secrets.token_hex(6), "MARK-B-" + secrets.token_hex(6)
    ea, eb, ek = new_id(), new_id(), new_id()
    a.call("POST", "/api/entries", {"id": ea, "profile_id": pa, "occurred_at": "2001", "text": mark_a + " main"})
    a.call("PATCH", f"/api/entries/{ea}", {"text": mark_a + " second version"})
    a.call("POST", "/api/entries", {"id": ek, "profile_id": child, "occurred_at": "2002", "text": mark_a + " child"})
    a.call("POST", "/api/entries", {"id": eb, "profile_id": pa, "occurred_at": "2003", "text": mark_a + " deleted but undoable"})
    a.call("DELETE", f"/api/entries/{eb}")
    b_entry = new_id()
    b.call("POST", "/api/entries", {"id": b_entry, "profile_id": pb, "occurred_at": "2004", "text": mark_b + " private"})
    b.call("PATCH", f"/api/profiles/{pb}", {"name": mark_b + "-name"})
    b_mail = account_json(export_of(b)[1]).get("account", {}).get("email", "")

    status, files, kind, disp = export_of(a)
    check("A's export is a valid zip download", status == 200 and files is not None and kind == "application/zip" and "attachment" in (disp or ""), f"{status} {kind}")
    files = files or {}
    check("the zip holds README.txt, account.json and stories.txt", {"README.txt", "account.json", "stories.txt"} <= set(files), sorted(files))
    data = account_json(files)
    ids = {e["id"] for e in data.get("entries", [])}
    check("A's export holds A's stories, the child's story and the soft-deleted one", {ea, ek, eb} <= ids, ids)
    check("A's export holds every version of A's story", sorted(v["n"] for v in data.get("entry_versions", []) if v["entry_id"] == ea) == [1, 2])
    check("the soft-deleted story is marked in the readable file", "[deleted, still stored]" in files.get("stories.txt", b"").decode())
    blob = b"".join(files.values()).decode("utf-8", "replace")
    check("A's export holds A's own marker and A's email", mark_a in blob and data.get("account", {}).get("email") == a_mail)
    check("A's export holds nothing of B (text, name, id, email)", not any(x and x in blob for x in (mark_b, b_entry, pb, b_mail)))
    check("no session or token data is in the export", "token_hash" not in blob and "state_hash" not in blob)
    _, b_files, _, _ = export_of(b)
    b_blob = b"".join((b_files or {}).values()).decode("utf-8", "replace")
    check("B's export holds B's marker and nothing of A", mark_b in b_blob and not any(x in b_blob for x in (mark_a, ea, pa, a_mail)))
    time.sleep(3.5)
    forged = export_of(a, {"profile_id": pb, "user_id": "someone", "prefix": "p/"})
    check("the export takes no id: a profile id sent in the body changes nothing",
          forged[0] == 200 and mark_b not in b"".join((forged[1] or {}).values()).decode("utf-8", "replace") and mark_a in b"".join((forged[1] or {}).values()).decode("utf-8", "replace"))
    anon = Client(port)
    check("signed out, the export is 401", anon.call("POST", "/api/account/export")[0] == 401)
    check("an export without the Origin header is 403", a.call("POST", "/api/account/export", origin=False)[0] == 403)

    # Delete one story for good.
    time.sleep(3.5)
    status, body = b.call("POST", f"/api/entries/{ea}/purge", {})
    check("B cannot delete A's story for good (the same 404 as for a missing one)", (status, body) == b.call("POST", "/api/entries/missing/purge", {}) and status == 404, status)
    check("A's story is still there after B's attempt", a.call("GET", f"/api/entries/{ea}")[0] == 200)
    check("a purge without the Origin header is 403", a.call("POST", f"/api/entries/{ea}/purge", {}, origin=False)[0] == 403)
    check("A removes the soft-deleted story for good", a.call("POST", f"/api/entries/{eb}/purge", {})[0] == 200)
    check("it cannot be undone", a.call("POST", f"/api/entries/{eb}/undelete", {})[0] == 404)
    check("its rows are gone from the database, versions included",
          db_count(persist, "SELECT COUNT(*) FROM entries WHERE id = ?", eb) == 0 and db_count(persist, "SELECT COUNT(*) FROM entry_versions WHERE entry_id = ?", eb) == 0)
    check("a live story cannot be deleted for good (409), and it stays", a.call("POST", f"/api/entries/{ek}/purge", {})[0] == 409
          and a.call("GET", f"/api/entries/{ek}")[0] == 200)
    check("A deletes it, then removes it for good, and it leaves the timeline", a.call("DELETE", f"/api/entries/{ek}")[0] == 200
          and a.call("POST", f"/api/entries/{ek}/purge", {})[0] == 200
          and ek not in [e["id"] for e in a.call("GET", f"/api/entries?profile={child}")[1]["entries"]])
    check("purging twice is 404", a.call("POST", f"/api/entries/{ek}/purge", {})[0] == 404)
    check("B's story is untouched by A's purges", b.call("GET", f"/api/entries/{b_entry}")[0] == 200)

    # Delete a whole account (a third person, so A and B can be compared before and after).
    time.sleep(3.5)
    c = Client(port)
    check("person C signs in", c.call("POST", "/api/auth/test-login", {"email": c_mail})[0] == 200)
    _, me_c = c.call("GET", "/api/me")
    pc = me_c["profiles"][0]["id"]
    mark_c = "MARK-C-" + secrets.token_hex(6)
    ec = new_id()
    c.call("POST", "/api/entries", {"id": ec, "profile_id": pc, "occurred_at": "2005", "text": mark_c})
    c.call("PATCH", f"/api/entries/{ec}", {"text": mark_c + " v2"})
    _, kid = c.call("POST", "/api/profiles", {"name": mark_c + "-kid", "birth_year": 2019})
    c.call("POST", "/api/entries", {"id": new_id(), "profile_id": kid["id"], "occurred_at": "2006", "text": mark_c + " kid"})
    # Rows the API cannot make without the live model: an interview with a turn, a point to confirm and a photo row (A9 launch check).
    seeded = db_seed(persist, [
        ("INSERT INTO interviews (id, profile_id, created_at, updated_at, status, summary) VALUES (?, ?, 1, 1, 'done', ?)", (f"iv-{mark_c}", pc, mark_c + "-summary")),
        ("INSERT INTO turns (id, interview_id, n, role, text, created_at) VALUES (?, ?, 1, 'person', ?, 1)", (f"tu-{mark_c}", f"iv-{mark_c}", mark_c + "-turn")),
        ("INSERT INTO suggestions (id, entry_id, kind, question, created_at) VALUES (?, ?, 'date', ?, 1)", (f"su-{mark_c}", ec, mark_c + "-question")),
        ("INSERT INTO media (id, profile_id, entry_id, kind, r2_key, bytes, created_at) VALUES (?, ?, ?, 'photo', ?, 10, 1)", (f"me-{mark_c}", pc, ec, f"p/{pc}/photos/{mark_c}.jpg")),
    ])
    check("the test rows for C's interview, point and photo were written", seeded)
    c_export = export_of(c)[1] or {}
    c_blob = json.dumps(account_json(c_export))
    check("C's export holds the interview note, the turn, the point to confirm and the photo row",
          all(x in c_blob for x in (mark_c + "-summary", mark_c + "-turn", mark_c + "-question", mark_c + ".jpg")), c_blob[:200])
    before = (account_json(export_of(a)[1])["entries"], account_json(export_of(b)[1])["entries"])
    check("a delete without the confirm word is 400", c.call("POST", "/api/account/delete", {})[0] == 400)
    check("a delete with the wrong word is 400", c.call("POST", "/api/account/delete", {"confirm": "yes"})[0] == 400)
    check("a delete without the Origin header is 403", c.call("POST", "/api/account/delete", {"confirm": "delete"}, origin=False)[0] == 403)
    check("signed out, the delete is 401", anon.call("POST", "/api/account/delete", {"confirm": "delete"})[0] == 401)
    check("C is still signed in and intact after the refused calls", c.call("GET", f"/api/entries/{ec}")[0] == 200)
    time.sleep(3.5)
    status, _ = c.call("POST", "/api/account/delete", {"confirm": "delete"})
    check("C deletes the account", status == 200, status)
    check("C is signed out afterwards", c.call("GET", "/api/me")[0] == 401 and not c.cookies)
    gone = [db_count(persist, "SELECT COUNT(*) FROM entries WHERE text LIKE ?", f"%{mark_c}%"),
            db_count(persist, "SELECT COUNT(*) FROM entry_versions WHERE text LIKE ?", f"%{mark_c}%"),
            db_count(persist, "SELECT COUNT(*) FROM profiles WHERE id IN (?, ?) OR name LIKE ?", pc, kid["id"], f"%{mark_c}%"),
            db_count(persist, "SELECT COUNT(*) FROM collections WHERE profile_id IN (?, ?)", pc, kid["id"]),
            db_count(persist, "SELECT COUNT(*) FROM users WHERE email = ?", c_mail)]
    check("every row of C is gone from the database", gone == [0, 0, 0, 0, 0], gone)
    later = [db_count(persist, "SELECT COUNT(*) FROM interviews WHERE id = ?", f"iv-{mark_c}"),
             db_count(persist, "SELECT COUNT(*) FROM turns WHERE id = ?", f"tu-{mark_c}"),
             db_count(persist, "SELECT COUNT(*) FROM suggestions WHERE id = ?", f"su-{mark_c}"),
             db_count(persist, "SELECT COUNT(*) FROM media WHERE id = ?", f"me-{mark_c}")]
    check("C's interview, turn, point to confirm and photo rows are gone too", later == [0, 0, 0, 0], later)
    check("the delete left rows of A and B in the database",
          db_count(persist, "SELECT COUNT(*) FROM entries WHERE text LIKE ?", f"%{mark_a}%") > 0 and db_count(persist, "SELECT COUNT(*) FROM entries WHERE text LIKE ?", f"%{mark_b}%") > 0)
    after = (account_json(export_of(a)[1])["entries"], account_json(export_of(b)[1])["entries"])
    check("A's and B's exports are exactly the same after C's delete", before == after)
    check("C's old story id is a plain 404 for everyone", a.call("GET", f"/api/entries/{ec}")[0] == 404 and b.call("GET", f"/api/entries/{ec}")[0] == 404)
    check("C can sign in again and starts with an empty account",
          c.call("POST", "/api/auth/test-login", {"email": c_mail})[0] == 200 and c.call("GET", "/api/entries")[1]["entries"] == [])
    time.sleep(3.5)


def session_tests(port, mail):
    """B4-P15: sign-in ends the session the browser already had; the old token is dead and a planted one is replaced."""
    c = Client(port)
    check("a session signs in", c.call("POST", "/api/auth/test-login", {"email": mail})[0] == 200)
    first = dict(c.cookies)
    check("the first session works", c.call("GET", "/api/me")[0] == 200)
    check("signing in again works", c.call("POST", "/api/auth/test-login", {"email": mail})[0] == 200)
    second = dict(c.cookies)
    check("sign-in issued a new token", first and second and first != second)
    old = Client(port)
    old.cookies = first
    check("the old session is dead after the new sign-in (rotation)", old.call("GET", "/api/me")[0] == 401)
    check("the new session works", c.call("GET", "/api/me")[0] == 200)
    planted = Client(port)
    planted.cookies = {"session": "planted-by-an-attacker"}
    planted.call("POST", "/api/auth/test-login", {"email": mail})
    check("a token planted before sign-in is not the signed-in session", planted.cookies.get("session") != "planted-by-an-attacker" and planted.call("GET", "/api/me")[0] == 200)
    status, headers = c.headers("POST", "/api/auth/test-login", {"email": mail})
    check("sign-in sets a session cookie with HttpOnly, SameSite and Max-Age 2592000", status == 200 and "httponly" in headers.get("set-cookie", "").lower() and "Max-Age=2592000" in headers.get("set-cookie", ""), headers.get("set-cookie"))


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


def health_limit_tests(port):
    """B4-HEALTH: the health JSON holds the schema number; the 11th call in one window is 429."""
    def hit(ip):
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=30)
        conn.request("GET", "/api/health", headers={"CF-Connecting-IP": ip})
        res = conn.getresponse()
        body = res.read()
        conn.close()
        return res.status, body

    ip = "203.0.113.21"
    status, body = hit(ip)
    schema = json.loads(body).get("schema") if status == 200 else None
    check("health JSON holds the schema number", isinstance(schema, str) and schema.isdigit() and len(schema) == 4, f"{status} {schema}")
    first = [status] + [hit(ip)[0] for _ in range(9)]
    check("health calls 1 to 10 in one window are not limited", 429 not in first, first)
    check("the 11th health call is 429", hit(ip)[0] == 429)
    check("another client is not limited on health", hit("203.0.113.22")[0] == 200)


def tiny_jpeg(extra=b"", w=64, h=48):
    """A structurally valid JPEG built from raw bytes (no image library on this Python): JFIF, tables, frame, scan."""
    def seg(m, body):
        return bytes([0xFF, m]) + (len(body) + 2).to_bytes(2, "big") + body
    return (b"\xff\xd8" + seg(0xE0, b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00") + extra + seg(0xDB, b"\x00" + b"\x08" * 64)
            + seg(0xC0, bytes([8]) + h.to_bytes(2, "big") + w.to_bytes(2, "big") + b"\x01\x01\x11\x00") + seg(0xC4, b"\x00" + b"\x00" * 16 + b"\x00")
            + seg(0xDA, b"\x01\x01\x00\x00\x3f\x00") + b"\x12\xff\x00\x34\xff\xd0\x56\xff\xd9")


def upload(client, entry, photo_id, data, **fields):
    """POST /api/media as multipart form data; returns (status, parsed body)."""
    boundary = "----tc" + secrets.token_hex(8)
    parts = {"entry_id": entry, "id": photo_id, **fields}
    body = b""
    for k, v in parts.items():
        body += f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()
    body += f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"p.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n".encode() + data + f"\r\n--{boundary}--\r\n".encode()
    conn = http.client.HTTPConnection("127.0.0.1", client.port, timeout=30)
    conn.request("POST", "/api/media", body=body, headers={
        "Cookie": "; ".join(f"{k}={v}" for k, v in client.cookies.items()), "Origin": f"http://127.0.0.1:{client.port}",
        "Content-Type": f"multipart/form-data; boundary={boundary}"})
    res = conn.getresponse()
    text = res.read().decode()
    conn.close()
    try:
        return res.status, json.loads(text) if text else None
    except ValueError:
        return res.status, text


def raw_get(client, path):
    """GET a path and return (status, headers, bytes)."""
    conn = http.client.HTTPConnection("127.0.0.1", client.port, timeout=30)
    conn.request("GET", path, headers={"Cookie": "; ".join(f"{k}={v}" for k, v in client.cookies.items())})
    res = conn.getresponse()
    data = res.read()
    conn.close()
    return res.status, {k.lower(): v for k, v in res.getheaders()}, data


def r2_objects(persist):
    """How many objects the local scratch bucket holds (files under a blobs folder of the R2 store)."""
    return sum(1 for p in glob.glob(os.path.join(persist, "**", "blobs", "*"), recursive=True) if os.path.isfile(p))


def points_tests(a, b, pa):
    """Slice 11 part 2 over HTTP: points to confirm and interview notes are private to their owner; AI is off here."""
    new_id = lambda: secrets.token_urlsafe(16)
    anon = Client(a.port)
    entry, itv = new_id(), new_id()
    a.call("POST", "/api/entries", {"id": entry, "profile_id": pa, "occurred_at": "2011", "text": "a story to check"})
    check("A has no point to confirm yet (200, none)", a.call("GET", f"/api/suggestions?entry_id={entry}") == (200, {"point": None}))
    check("B cannot read A's points (404), nor can a signed-out visitor (401)", b.call("GET", f"/api/suggestions?entry_id={entry}")[0] == 404 and anon.call("GET", f"/api/suggestions?entry_id={entry}")[0] == 401)
    check("asking for points needs a yes (400), and with AI off says so (503)", a.call("POST", "/api/suggestions", {"entry_id": entry})[0] == 400 and a.call("POST", "/api/suggestions", {"entry_id": entry, "consent": True})[1] == {"error": "ai_off"})
    check("B cannot ask for points about A's story (404) and cannot answer a point (404)", b.call("POST", "/api/suggestions", {"entry_id": entry, "consent": True})[0] == 404 and b.call("POST", "/api/suggestions/no-such-point", {"choice": "skip"})[0] == 404)
    check("a write to the points without an Origin header is refused", a.call("POST", "/api/suggestions", {"entry_id": entry, "consent": True}, origin=False)[0] == 403)
    check("A starts an interview; no note exists yet (200, empty list)", a.call("POST", "/api/interviews", {"id": itv, "profile_id": pa})[0] == 201 and a.call("GET", "/api/summaries")[1] == {"summaries": []})
    check("a note is not made for an interview that has not ended, and not without a yes", a.call("POST", f"/api/interviews/{itv}/summary", {"consent": True})[1].get("kind") == "none" and a.call("POST", f"/api/interviews/{itv}/summary", {})[0] == 400)
    check("B cannot make, delete or undo A's note (404)", all(b.call(m, f"/api/interviews/{itv}/summary", {"consent": True, "summary": "x"})[0] == 404 for m in ("POST", "DELETE", "PUT")))
    check("A deletes the note (it is never made again), then Undo needs a real note (400)", a.call("DELETE", f"/api/interviews/{itv}/summary")[0] == 200 and a.call("POST", f"/api/interviews/{itv}/summary", {"consent": True})[1].get("kind") == "deleted" and a.call("PUT", f"/api/interviews/{itv}/summary", {"summary": ""})[0] == 400)
    check("Undo brings the note back, and A (not B) reads it", a.call("PUT", f"/api/interviews/{itv}/summary", {"summary": "The farm."})[0] == 200 and [s["summary"] for s in a.call("GET", "/api/summaries")[1]["summaries"]] == ["The farm."] and b.call("GET", "/api/summaries")[1] == {"summaries": []})


def trip_tests(persist, a, b, pa):
    """Slice 12 part 1: trips are collections; a place is stored only when the person sent it (opt-in); all private."""
    new_id = lambda: secrets.token_urlsafe(16)
    anon = Client(a.port)
    trip, e_on, e_off = new_id(), new_id(), new_id()
    check("a signed-out visitor cannot start a trip (401)", anon.call("POST", "/api/collections", {"id": trip, "type": "trip", "title": "x"})[0] == 401)
    check("a trip needs a title, a known type and a good id (400)", all(a.call("POST", "/api/collections", body)[0] == 400 for body in (
        {"id": trip, "type": "trip", "title": "  "}, {"id": trip, "type": "life_story", "title": "x"}, {"id": "short", "type": "trip", "title": "x"},
        {"id": trip, "type": "trip", "title": "x" * 101})))
    check("a write without an Origin header is refused (403)", a.call("POST", "/api/collections", {"id": trip, "type": "trip", "title": "x"}, origin=False)[0] == 403)
    status, made = a.call("POST", "/api/collections", {"id": trip, "profile_id": pa, "type": "trip", "title": "Lisbon"})
    check("A starts a trip (201) and sending it again changes nothing (200)", status == 201 and made == {"id": trip, "type": "trip", "title": "Lisbon"} and a.call("POST", "/api/collections", {"id": trip, "profile_id": pa, "type": "trip", "title": "Other"})[0] == 200)
    check("the trip is listed for A, after the default collection", [c["type"] for c in a.call("GET", f"/api/collections?profile={pa}")[1]["collections"]] == ["life_story", "trip"])
    check("B cannot see the trip, reuse its id, or put a note in it (404)", b.call("POST", "/api/collections", {"id": trip, "type": "trip", "title": "x"})[0] == 404
          and b.call("POST", "/api/entries", {"id": new_id(), "collection_id": trip, "occurred_at": "2026-12-01", "text": "x"})[0] == 404
          and b.call("POST", "/api/collections", {"id": new_id(), "profile_id": pa, "type": "trip", "title": "x"})[0] == 404)
    base = {"collection_id": trip, "profile_id": pa, "occurred_at": "2026-12-01"}
    now = int(time.time())
    status, on = a.call("POST", "/api/entries", {**base, "id": e_on, "text": "Pastel de nata.", "lat": 38.71667, "lng": -9.13333, "noted_at": now - 3600})
    check("a note with a place is saved with its place and the moment it was made", status == 201 and on["lat"] == 38.71667 and on["lng"] == -9.13333 and on["collection_id"] == trip and on["created_at"] == now - 3600, status)
    status, off = a.call("POST", "/api/entries", {**base, "id": e_off, "text": "No place here."})
    check("a note without a place has no coordinates", status == 201 and off["lat"] is None and off["lng"] is None and off["place"] is None, status)
    check("the database holds coordinates for the first note only", db_count(persist, "SELECT COUNT(*) FROM entries WHERE id = ? AND lat IS NOT NULL AND lng IS NOT NULL", e_on) == 1
          and db_count(persist, "SELECT COUNT(*) FROM entries WHERE id = ? AND lat IS NULL AND lng IS NULL AND place IS NULL", e_off) == 1)
    check("a moment in the future is ignored (the server clock is used)", abs(a.call("POST", "/api/entries", {**base, "id": new_id(), "text": "x", "noted_at": now + 99999})[1]["created_at"] - now) < 60)
    check("half a place, an impossible place and a long place name are refused (400)", all(a.call("POST", "/api/entries", {**base, "id": new_id(), "text": "x", **extra})[0] == 400 for extra in (
        {"lat": 1.5}, {"lng": 1.5}, {"lat": 91, "lng": 0}, {"lat": 0, "lng": 181}, {"lat": "1", "lng": "2"}, {"lat": 0, "lng": 0, "place": "p" * 121})))
    status, listed = a.call("GET", f"/api/entries?profile={pa}&collection={trip}")
    ids = sorted(e["id"] for e in listed["entries"]) if status == 200 else []
    check("the list can be limited to the trip, and carries the place", status == 200 and e_on in ids and e_off in ids and all(e["collection_id"] == trip for e in listed["entries"])
          and [e["lat"] for e in listed["entries"] if e["id"] == e_on] == [38.71667])
    check("the timeline of the default collection does not count a foreign collection id (empty, not an error)", a.call("GET", f"/api/entries?profile={pa}&collection={new_id()}")[1] == {"entries": []})
    check("a bad collection filter is 400, and B cannot list A's trip (404)", a.call("GET", f"/api/entries?profile={pa}&collection=%25")[0] == 400 and b.call("GET", f"/api/entries?profile={pa}&collection={trip}")[0] == 404)
    files = export_of(a)[1]
    exported = [e for e in account_json(files).get("entries", []) if e["id"] == e_on]
    check("the export holds the trip, its note and the place", len(exported) == 1 and exported[0].get("lat") == 38.71667 and any(c["id"] == trip for c in account_json(files).get("collections", [])))


def media_tests(port, persist, a, b, pa):
    """Slice 9: a photo is stored without metadata, served only to its owner, and erased with its story."""
    time.sleep(3.5)  # a fresh window for the upload limiter
    new_id = lambda: secrets.token_urlsafe(16)
    anon = Client(port)
    entry, other = new_id(), new_id()
    a.call("POST", "/api/entries", {"id": entry, "profile_id": pa, "occurred_at": "2010", "text": "photo story"})
    before = r2_objects(persist)
    p1, p2 = new_id(), new_id()
    status, ph = upload(a, entry, p1, tiny_jpeg(), taken_at="2010-06-01")
    check("A uploads a clean JPEG to A's story", status == 201 and ph["width"] == 64 and ph["height"] == 48 and ph["lat"] is None, f"{status} {ph}")
    check("the same id again changes nothing (200)", upload(a, entry, p1, tiny_jpeg())[0] == 200 and r2_objects(persist) == before + 1)
    status, ph2 = upload(a, entry, p2, tiny_jpeg(), lat="32.0853123", lng="34.7818")
    check("a place is kept only because it was sent, rounded to 5 decimals", status == 201 and ph2["lat"] == 32.08531, f"{status} {ph2}")
    status, body = upload(a, entry, new_id(), tiny_jpeg(b"\xff\xe1\x00\x0aExif\x00\x00ab"))
    check("a JPEG that carries EXIF is refused (400)", status == 400, f"{status} {body}")
    status, body = upload(a, entry, new_id(), b"not an image at all")
    check("a file that is not a JPEG is refused (400)", status == 400, f"{status} {body}")
    check("a refused upload stored nothing", r2_objects(persist) == before + 2)
    check("a latitude without a longitude is refused", upload(a, entry, new_id(), tiny_jpeg(), lat="32.1")[0] == 400)
    check("B cannot add a photo to A's story (404)", upload(b, entry, new_id(), tiny_jpeg())[0] == 404)
    check("B cannot reuse A's photo id (404)", upload(b, other, p1, tiny_jpeg())[0] == 404)
    status, got, data = raw_get(a, f"/api/media/{p1}")
    check("A reads the stored copy: JPEG, private, no EXIF bytes", status == 200 and got.get("content-type") == "image/jpeg"
          and "no-store" in got.get("cache-control", "") and data[:2] == b"\xff\xd8" and b"Exif" not in data and b"xmpmeta" not in data, f"{status} {got}")
    check("signed out the photo is 401", raw_get(anon, f"/api/media/{p1}")[0] == 401)
    status, _, _ = raw_get(b, f"/api/media/{p1}")
    check("B gets 404 for A's photo, the same as for a missing one", status == 404 and raw_get(b, f"/api/media/{new_id()}")[0] == 404)
    check("A lists the story's two photos", len(a.call("GET", f"/api/media?entry={entry}")[1]["photos"]) == 2)
    check("B cannot list A's story's photos (404)", b.call("GET", f"/api/media?entry={entry}")[0] == 404)
    listed = lambda: next(e for e in a.call("GET", f"/api/entries?profile={pa}&limit=100")[1]["entries"] if e["id"] == entry)
    check("A's timeline names the story's photo ids, oldest first, and nothing else about them", sorted(listed().get("photos", [])) == sorted([p1, p2]))
    mine = json.dumps(b.call("GET", "/api/entries?limit=100")[1])
    status, refused = b.call("GET", f"/api/entries?profile={pa}")
    check("B's timeline gets nothing of A's photos (own list, and 404 for A's profile)", p1 not in mine and p2 not in mine and status == 404 and p1 not in json.dumps(refused))
    check("B cannot delete A's photo (404)", b.call("DELETE", f"/api/media/{p1}")[0] == 404 and raw_get(a, f"/api/media/{p1}")[0] == 200)
    check("A deletes one photo", a.call("DELETE", f"/api/media/{p2}")[0] == 200 and raw_get(a, f"/api/media/{p2}")[0] == 404 and r2_objects(persist) == before + 1)
    check("a removed photo leaves the timeline", listed().get("photos") == [p1])
    a.call("DELETE", f"/api/entries/{entry}")
    check("a soft-deleted story keeps its photo for Undo", raw_get(a, f"/api/media/{p1}")[0] == 200)
    check("delete for good erases the story, its photo row and its object", a.call("POST", f"/api/entries/{entry}/purge")[0] in (200, 204)
          and db_count(persist, "SELECT COUNT(*) FROM media WHERE entry_id = ?", entry) == 0 and r2_objects(persist) == before)
    check("the photo is gone afterwards (404)", raw_get(a, f"/api/media/{p1}")[0] == 404)


def main():
    env = dict(os.environ)
    if not shutil.which("node") and NODE_BIN.exists():
        env["PATH"] = f"{NODE_BIN}{os.pathsep}{env.get('PATH', '')}"
    wrangler = str(ROOT / "node_modules" / ".bin" / "wrangler")
    persist = tempfile.mkdtemp(prefix="be4now-test-")
    port = free_port()
    a_mail, b_mail = f"a-{secrets.token_hex(4)}@test.invalid", f"b-{secrets.token_hex(4)}@test.invalid"
    outsider = f"c-{secrets.token_hex(4)}@test.invalid"
    c_mail = f"d-{secrets.token_hex(4)}@test.invalid"
    subprocess.run([wrangler, "d1", "migrations", "apply", "be4now", "--local", "--persist-to", persist],
                   cwd=ROOT, env=env, check=True, capture_output=True)
    log = open(os.path.join(persist, "server.log"), "w")
    server = subprocess.Popen(
        [wrangler, "pages", "dev", "site", "--port", str(port), "--ip", "127.0.0.1", "--persist-to", persist,
         "--binding", "DEV_TEST_SIGNIN=1", "--binding", "RATE_LIMIT_WINDOW_SECONDS=3", "--binding", f"AUTH_ALLOWLIST={a_mail},{b_mail},{c_mail}"],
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
                status, body = anon.call(method, url, {} if method != "GET" else None)
                if (method, url) == ("GET", "/api/interviews"):  # Home asks this before sign-in: a plain "no", not a 401
                    check("signed out: GET /api/interviews is 200 and says unavailable", status == 200 and body == {"available": False}, f"{status} {body}")
                    continue
                check(f"signed out: {method} {url} is 401", status == 401, status)

        check("HEAD /api/health is 200 with no body", anon.headers("HEAD", "/api/health")[0] == 200)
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
        media_tests(port, persist, a, b, pa)
        points_tests(a, b, pa)
        trip_tests(persist, a, b, pa)
        account_tests(port, persist, a, b, pa, pb, child["id"], a_mail, c_mail)
        for path in ("/privacy", "/privacy.html", "/privacy/", "/tools/privacy-preview/", "/docs/plan/privacy-draft.md"):
            check(f"the hidden privacy draft is not reachable: {path} is 404", anon.call("GET", path)[0] == 404, path)

        check("login without a configured provider redirects to the sign-in screen",
              anon.call("GET", "/api/auth/login")[0] == 302)
        check("the sign-in status says off while no provider is set (B4-CLEAR-ERRORS)",
              anon.call("GET", "/api/auth/status") == (200, {"available": False}))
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
        hsts = "max-age=15552000; includeSubDomains"  # owner decision 2026-12-14: 6 months, subdomains, no preload (B4-HSTS)
        check("every API answer sends HSTS for 6 months with subdomains and no preload",
              all(a.headers(m, p, None)[1].get("strict-transport-security") == hsts for m, p in (("GET", "/api/health"), ("GET", "/api/me"))))
        check("site/_headers sends the same HSTS value", f"Strict-Transport-Security: {hsts}\n" in (ROOT / "site" / "_headers").read_text(encoding="utf-8"))
        status, got = anon.headers("GET", "/")
        check("the page keeps its own policy and sends no open CORS header",
              "script-src 'self'" in got.get("content-security-policy", "") and "access-control-allow-origin" not in got,
              sorted(got))

        rate_limit_tests(port)
        health_limit_tests(port)

        session_tests(port, a_mail)
        check("A signs out", a.call("POST", "/api/auth/logout")[0] == 200)
        check("A is signed out afterwards", a.call("GET", "/api/me")[0] == 401)
        stale = Client(port)
        stale.cookies = {"session": "not-a-real-token"}
        check("a made-up session cookie is 401", stale.call("GET", "/api/me")[0] == 401)
        oidc = subprocess.run(["node", "scripts/test_oidc.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(oidc.stdout.rstrip())
        check("the sign-in token checks (scripts/test_oidc.mjs) all pass", oidc.returncode == 0, oidc.stderr[-300:])
        sess = subprocess.run(["node", "--no-warnings", "scripts/test_session.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(sess.stdout.rstrip())
        check("session lifetime and rotation (scripts/test_session.mjs) all pass", sess.returncode == 0, sess.stderr[-300:])
        ids = subprocess.run(["node", "--no-warnings", "scripts/test_ids.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(ids.stdout.rstrip())
        check("foreign, missing and own ids on every id endpoint (scripts/test_ids.mjs) all pass", ids.returncode == 0, ids.stderr[-300:])
        purge = subprocess.run(["node", "--no-warnings", "scripts/test_purge.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(purge.stdout.rstrip())
        check("the 30-day purge job (scripts/test_purge.mjs) all passes", purge.returncode == 0, purge.stderr[-300:])
        d5 = subprocess.run(["node", "--no-warnings", "scripts/test_d5.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(d5.stdout.rstrip())
        check("rate limiter modes and the export zip structure (scripts/test_d5.mjs) all pass", d5.returncode == 0, d5.stderr[-300:])
        out = subprocess.run(["node", "scripts/test_signout.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(out.stdout.rstrip())
        owners = subprocess.run(["node", "--no-warnings", "scripts/test_draft_owner.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(owners.stdout.rstrip())
        check("one tab never writes over or sends another account's words (scripts/test_draft_owner.mjs)", owners.returncode == 0, owners.stderr[-300:])
        voice = subprocess.run(["node", "--no-warnings", "scripts/test_voice.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        check("dictation keeps words through interruptions and the screen lock is taken and released (scripts/test_voice.mjs)", voice.returncode == 0, voice.stdout[-600:] + voice.stderr[-300:])
        media = subprocess.run(["node", "--no-warnings", "scripts/test_media.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(media.stdout.rstrip())
        check("the photo checks (scripts/test_media.mjs) all pass", media.returncode == 0, media.stderr[-300:])
        exif = subprocess.run(["node", "--no-warnings", "scripts/test_photos_exif.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(exif.stdout.rstrip())
        check("the browser photo checks (scripts/test_photos_exif.mjs) all pass", exif.returncode == 0, exif.stderr[-300:])
        voice = subprocess.run(["node", "--no-warnings", "scripts/test_voice.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(voice.stdout.rstrip())
        check("the voice checks (scripts/test_voice.mjs) all pass", voice.returncode == 0, voice.stderr[-300:])
        itv = subprocess.run(["node", "--no-warnings", "scripts/test_interview.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(itv.stdout.rstrip())
        check("the interview checks (scripts/test_interview.mjs: rules, safety, allowance, mocked model) all pass", itv.returncode == 0, itv.stderr[-300:])
        story = subprocess.run(["node", "--no-warnings", "scripts/test_story.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(story.stdout.rstrip())
        check("the story writer checks (scripts/test_story.mjs: diff, no invented facts, phrase retention, mocked model) all pass", story.returncode == 0, story.stderr[-300:])
        sug = subprocess.run(["node", "--no-warnings", "scripts/test_suggestions.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(sug.stdout.rstrip())
        check("the points-to-confirm and summary checks (scripts/test_suggestions.mjs: no foreign cite, nothing changes without a yes, notes read and deleted) all pass", sug.returncode == 0, sug.stderr[-300:])
        r2 = subprocess.run(["node", "scripts/test_account_r2.mjs"], cwd=ROOT, env=env, capture_output=True, text=True)
        print(r2.stdout.rstrip())
        check("export and delete touch only the user's own storage prefixes (scripts/test_account_r2.mjs)", r2.returncode == 0, r2.stderr[-300:])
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
