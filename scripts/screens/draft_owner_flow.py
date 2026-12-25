#!/usr/bin/env python3
"""Draft ownership test (B4-DRAFT-OWNER): two accounts share one device, at 375 px in headless Chrome.

Against a stateful local stub (invented data, 127.0.0.1 only) that records which account every write arrived
under, it proves:
  - a draft written while signed in never uploads to, and is never shown to, another account;
  - an ended session keeps the words (hidden while signed out) and they upload when the same account returns;
  - words written signed out, also by the version before this change, upload only after a yes; "Not now" keeps them;
  - sign-out removes only that account's words;
  - a waiting photo and an unsent interview answer survive another account's session;
  - the question fits 375 px, English and Hebrew, day and night.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/draft_owner_flow.py
(CHROME=/path to pick a browser; SHOTS=/dir to keep screenshots of the question)
"""
import base64
import http.server
import json
import mimetypes
import os
import socket
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import interview_flow  # noqa: E402
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402
from story_flow import open_page, save, tap, typed  # noqa: E402

# Both accounts are invented.
USERS = {who: {"user": {"id": f"user-{who}", "email": f"{who.lower()}@example.invalid", "locale": "en"},
               "profiles": [{"id": f"p-{who}", "kind": "adult", "name": who}]} for who in ("A", "B")}
STATE = {"who": None, "down": False}
STORIES = {}  # id -> story, with its "owner"
WRITES = []  # (account, what, text or id) for every write the server accepted or refused
YES = "[...document.querySelectorAll('.claim button')][0]"
NO = "[...document.querySelectorAll('.claim button')][1]"


class Stub(run.Handler):
    """Two accounts; each reaches only its own stories."""

    def api(self, path):
        if STATE["down"]:
            self.close_connection = True
            return self.connection.shutdown(socket.SHUT_RDWR)
        who = STATE["who"]
        raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if path == "/api/auth/status":
            return self.send(200, {"available": True})
        if path == "/api/auth/logout":
            STATE["who"] = None
            return self.send(200, {"ok": True})
        if not who:
            return self.send(401, {"error": "signed out"})
        if path == "/api/me":
            return self.send(200, USERS[who])
        if path == "/api/media" and self.command == "POST":
            entry = next((e for e in STORIES if e.encode() in raw), None)
            WRITES.append((who, "photo", entry))
            if not entry or STORIES[entry]["owner"] != who:
                return self.send(404, {"error": "not_found"})
            return self.send(201, {"photo": {}})
        if path == "/api/media":
            return self.send(200, {"photos": []})
        if path == "/api/interviews":
            return self.send(200, {"available": False})
        if path == "/api/collections":
            return self.send(200, {"collections": []})
        body = json.loads(raw) if raw and self.command in ("POST", "PATCH") else {}
        if path == "/api/entries" and self.command == "POST":
            WRITES.append((who, "create", body["text"]))
            STORIES.setdefault(body["id"], {"id": body["id"], "owner": who, "profile_id": f"p-{who}", "occurred_at": body["occurred_at"], "text": body["text"]})
            return self.send(201, STORIES[body["id"]])
        if path == "/api/entries":
            return self.send(200, {"entries": [{"id": e["id"], "occurred_at": e["occurred_at"], "excerpt": e["text"], "created_at": 1} for e in STORIES.values() if e["owner"] == who]})
        sid = path.split("/")[3] if path.startswith("/api/entries/") else ""
        if self.command in ("PATCH", "POST"):
            WRITES.append((who, "change", body.get("text", sid)))
        if sid not in STORIES or STORIES[sid]["owner"] != who:
            return self.send(404, {"error": "not_found"})
        if path.endswith("/versions"):
            return self.send(200, {"versions": []})
        STORIES[sid].update(body)
        return self.send(200, STORIES[sid])


def signed(cdp, base, who, hash_="home"):
    """Arrive as after the provider's redirect (or as after a session ended, when who is None)."""
    STATE["who"], STATE["down"] = who, False
    for _ in range(5):
        try:
            open_page(cdp, base, hash_)
            cdp.sleep(500)
            return
        except RuntimeError:  # another account arrived: the app restarts the page once (lib/account.js)
            time.sleep(0.5)
    raise RuntimeError("the page kept restarting")


def reset(cdp, base, who):
    """An empty device, with the account (if any) already seen once."""
    STATE["who"], STATE["down"] = None, False
    open_page(cdp, base, "about")
    cdp.value("localStorage.clear(); new Promise((r) => { const q = indexedDB.deleteDatabase('be4now-outbox'); q.onsuccess = q.onerror = q.onblocked = () => r(1); })", wait=True)
    STORIES.clear()
    WRITES.clear()
    signed(cdp, base, who)


def page(cdp):
    """Every word on the screen, and what the writing boxes hold."""
    return cdp.value("document.getElementById('app').textContent + ' ' + [...document.querySelectorAll('textarea')].map((e) => e.value).join(' ')") or ""


def kept(cdp):
    """The texts stored on the device, sorted."""
    return sorted(cdp.value("Object.values(JSON.parse(localStorage.getItem('tc.drafts') || '{\"drafts\":{}}').drafts).map((d) => d.text)") or [])


def press(cdp, expression):
    """Click the button an expression finds."""
    ok = cdp.value(f"(() => {{ const e = {expression}; if (e) e.click(); return !!e; }})()")
    cdp.sleep(900)
    return ok


def button(label):
    """An expression for the button with this text."""
    return f"[...document.querySelectorAll('button')].find((b) => b.textContent === {json.dumps(label)})"


def sent_to(who):
    """What arrived under one account."""
    return [w for w in WRITES if w[0] == who]


def ended_session(cdp, base):
    """A writes without a connection, the session ends, B uses the device, A returns."""
    one, two = "Invented words of A, saved.", "Invented words of A, still open."
    reset(cdp, base, "A")
    open_page(cdp, base, "entry")
    STATE["down"] = True
    typed(cdp, one)
    save(cdp)
    tap(cdp, story_flow.ANOTHER)
    typed(cdp, two)
    ids = cdp.value("Object.keys(JSON.parse(localStorage.getItem('tc.drafts')).drafts)")
    for who, name in ((None, "signed out"), ("B", "account B")):
        for screen in ("home", "timeline", "entry", "signin"):
            signed(cdp, base, who, screen)
            run.check(f"{name}: A's words are not on {screen}", "Invented words of A" not in page(cdp), page(cdp)[:200])
    run.check("signed out and B: nothing of A was sent", not WRITES, json.dumps(WRITES))
    signed(cdp, base, None, "home")
    run.check("signed out: a line says words wait for their account", "waiting for their account" in page(cdp), page(cdp)[:200])
    for sid in ids:
        signed(cdp, base, "B", f"entry?id={sid}")
        run.check("account B: a direct link shows nothing of A", "Invented words of A" not in page(cdp))
    signed(cdp, base, "B", "signin")
    press(cdp, button("Sign out"))
    run.check("B signs out: no warning about another account's words", "have not reached" not in page(cdp) and STATE["who"] is None, page(cdp)[:200])
    run.check("B signs out: A's words are still on the device", kept(cdp) == sorted([one, two]), json.dumps(kept(cdp)))
    signed(cdp, base, "A", "home")
    run.check("A returns: the saved story uploads to A, once", [w for w in WRITES] == [("A", "create", one)], json.dumps(WRITES))
    open_page(cdp, base, "entry")
    run.check("A returns: the open words are back in the writing area", cdp.value("document.getElementById('story').value") == two)


def expiry_while_typing(cdp, base):
    """The session ends with words in the box, then Save."""
    words = "Invented words typed as the session ended."
    reset(cdp, base, "A")
    open_page(cdp, base, "entry")
    typed(cdp, words)
    STATE["who"] = None
    said = save(cdp)
    run.check("expiry: Save says the words are on this device", "Saved on this device" in said, said)
    run.check("expiry: nothing was sent", not WRITES)
    signed(cdp, base, "B", "timeline")
    run.check("expiry: B sees and receives nothing", words not in page(cdp) and not WRITES)
    signed(cdp, base, "A", "home")
    run.check("expiry: A signs in again and they upload", WRITES == [("A", "create", words)], json.dumps(WRITES))


def signed_out_words(cdp, base):
    """Words stored by the version before this change (schema 1, no owner) ask first."""
    words = "Invented words written signed out."
    reset(cdp, base, None)
    old = {"drafts": {"OLDDRAFTAAAAAAAAAAAAAA": {"id": "OLDDRAFTAAAAAAAAAAAAAA", "kind": "new", "text": words, "date": "2000", "language": "en", "state": "pending", "rev": 1, "savedAt": 1}}}
    cdp.value(f"localStorage.setItem('tc.drafts', {json.dumps(json.dumps(old))}); localStorage.setItem('tc.schema', '1')")
    signed(cdp, base, "A", "signin")
    run.check("old words: nothing is sent before a yes", not WRITES, json.dumps(WRITES))
    run.check("old words: the question shows them and names the account", words in page(cdp) and "a@example.invalid" in page(cdp), page(cdp)[:300])
    run.check("old words: one filled button on the screen", cdp.value("document.querySelectorAll('.btn--primary:not([hidden])').length") == 1)
    press(cdp, NO)
    signed(cdp, base, "A", "home")
    run.check("not now: not asked again on Home, nothing sent, words kept", not cdp.value("!!document.querySelector('.claim')") and not WRITES and kept(cdp) == [words])
    open_page(cdp, base, "entry")
    run.check("not now: a new page does not fill with them", cdp.value("document.getElementById('story').value") == "")
    signed(cdp, base, "A", "entry?id=OLDDRAFTAAAAAAAAAAAAAA")
    said = save(cdp)
    run.check("Save on those words asks before sending", not WRITES and cdp.value("!!document.querySelector('.claim')"), said)
    signed(cdp, base, "A", "signin")
    press(cdp, button("Sign out"))
    run.check("sign out: words never added stay on the device, without a warning", kept(cdp) == [words] and STATE["who"] is None, page(cdp)[:200])
    signed(cdp, base, "A", "timeline")
    run.check("not now: My stories still offers them", cdp.value("!!document.querySelector('.claim')"))
    run.check("yes: pressed", press(cdp, YES))
    run.check("yes: they upload to that account, once", WRITES == [("A", "create", words)], json.dumps(WRITES))
    signed(cdp, base, "B", "home")
    run.check("yes: B is asked nothing afterwards", not cdp.value("!!document.querySelector('.claim')"))


def own_sign_out(cdp, base):
    """Sign-out warns about this account's words, removes them, and keeps the others."""
    mine, theirs = "Invented unsent words of A.", "Invented words of nobody."
    reset(cdp, base, None)
    open_page(cdp, base, "entry")
    typed(cdp, theirs)
    signed(cdp, base, "A", "entry")
    STATE["down"] = True
    typed(cdp, mine)
    STATE["down"] = False
    open_page(cdp, base, "signin")
    press(cdp, button("Sign out"))
    run.check("sign out: warns about this account's unsent words", "have not reached" in page(cdp))
    press(cdp, button("Sign out and remove these words"))
    run.check("sign out: this account's words go, the others stay", kept(cdp) == [theirs], json.dumps(kept(cdp)))


def photo_and_interview(cdp, base):
    """A waiting photo and an unsent interview answer of A survive B."""
    reset(cdp, base, "A")
    STORIES["STORYOFAAAAAAAAAAAAAAA"] = {"id": "STORYOFAAAAAAAAAAAAAAA", "owner": "A", "profile_id": "p-A", "occurred_at": "2000", "text": "x"}
    STATE["down"] = True
    cdp.value("import('/js/lib/photo-queue.js').then((q) => q.queuePhoto({ id: 'PHOTOAAAAAAAAAAAAAAAAA', entryId: 'STORYOFAAAAAAAAAAAAAAA', blob: new Blob(['x']), takenAt: null, place: null }))", wait=True)
    cdp.value("localStorage.setItem('tc.interview', 'INTERVIEWAAAAAAAAAAAAA'); localStorage.setItem('tc.interviewDraft', JSON.stringify({ id: 'INTERVIEWAAAAAAAAAAAAA', text: 'Invented answer of A.' }))")
    count = "new Promise((r) => { const q = indexedDB.open('be4now-outbox'); q.onsuccess = () => { const g = q.result.transaction('photos').objectStore('photos').count(); g.onsuccess = () => { q.result.close(); r(g.result); }; }; })"
    signed(cdp, base, "B")
    run.check("photo: B's session neither sends nor drops A's photo", cdp.value(count, wait=True) == 1 and not WRITES, json.dumps(WRITES))
    run.check("interview: A's answer is not in the slot B uses", cdp.value("[localStorage.getItem('tc.interview'), localStorage.getItem('tc.interviewDraft')]") == [None, None])
    signed(cdp, base, "B", "signin")
    press(cdp, button("Sign out"))
    run.check("photo: B's sign-out keeps A's photo", cdp.value(count, wait=True) == 1)
    signed(cdp, base, "A")
    run.check("photo: it uploads when A returns", cdp.value(count, wait=True) == 0 and WRITES == [("A", "photo", "STORYOFAAAAAAAAAAAAAAA")], json.dumps(WRITES))
    run.check("interview: A's answer is back", "Invented answer of A." in (cdp.value("localStorage.getItem('tc.interviewDraft')") or ""))


def layout(cdp, base):
    """The question at 375 px."""
    reset(cdp, base, None)
    open_page(cdp, base, "entry")
    typed(cdp, "An invented longer memory of a summer by the sea, with a ferry, a red kite and far too much ice cream.")
    STATE["who"] = "A"
    for lang, scheme, screen in (("en", "light", "home"), ("en", "dark", "signin"), ("he", "light", "timeline"), ("he", "dark", "home")):
        run.set_env(cdp, 375, scheme, False)
        cdp.call("Page.navigate", url="about:blank")
        cdp.sleep(100)
        cdp.call("Page.navigate", url=f"{base}/?lang={lang}#{screen}")
        run.wait_ready(cdp, base)
        m = cdp.value(run.MEASURE)
        run.check(f"375 px {screen} {lang} {scheme}: question shown, sideways 0 px, targets under 64 px = 0",
                  cdp.value("!!document.querySelector('.claim')") and m["sideways"] == 0 and not m["small"], json.dumps(m)[:200])
        interview_flow.axe_clean(cdp, f"the question on {screen}, {lang} {scheme}")
        if os.environ.get("SHOTS"):
            shot = cdp.call("Page.captureScreenshot", format="png")["data"]
            Path(os.environ["SHOTS"], f"claim-{screen}-{lang}-{scheme}.png").write_bytes(base64.b64decode(shot))
    run.set_env(cdp, 375, "light", False)


def main():
    """Run the flow; return the exit code."""
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Stub)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        run.set_env(cdp, 375, "light", False)
        for part in (ended_session, expiry_while_typing, signed_out_words, own_sign_out, photo_and_interview, layout):
            part(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
