#!/usr/bin/env python3
"""Story flow test (B4-STORY1): "Tell a story" to a saved story, counted in taps, at 375 px in headless Chrome.

Against a stateful local stub (invented data, 127.0.0.1 only) it proves, signed in, English, day:
  - Home, the main emblem opens the writing area with the keyboard focus already in it (no tap needed);
  - saving an empty story explains why, keeps the focus in the writing area and creates nothing;
  - typed words survive leaving the screen (kept on the device) and come back with a notice;
  - Save stores the story; Back to my stories shows it on the timeline: 3 taps in all (limit 4);
  - the story opens again from its own address (deep link) with its words, and Back leads to the timeline;
  - signed out and offline, "Tell another story" opens an empty page after a save on this device, also when more words
    were typed after that save, and every story stays in My stories (B4-TWO-STORIES);
  - words added after a waiting story was uploaded in the background reach the server on the next Save.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/story_flow.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import socket
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

STORIES = {}
WORDS = "A made-up story about a trip to the sea."
TAPS = []
NET = {"down": False}
ANOTHER = "a.btn--primary[href='#entry']:not([hidden])"


class Flow(run.Handler):
    """The shared stub, with entries that are really stored."""

    def api(self, path):
        if NET["down"]:  # no answer at all, as without a connection
            self.close_connection = True
            return self.connection.shutdown(socket.SHUT_RDWR)
        if not run.STATE["signed_in"]:
            return super().api(path)
        post = self.command == "POST"
        body = {}
        if self.command in ("POST", "PATCH"):
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}")
        if path == "/api/entries" and post and body["id"] in STORIES:  # like the real one: the same id again changes nothing
            return self.send(200, STORIES[body["id"]])
        if path == "/api/entries" and post:
            STORIES[body["id"]] = {"id": body["id"], "profile_id": "p1", "collection_id": "c1", "occurred_at": body["occurred_at"], "text": body["text"], "language": "en", "created_at": 1, "updated_at": 1}
            return self.send(201, STORIES[body["id"]])
        if path == "/api/entries":
            return self.send(200, {"entries": [{"id": e["id"], "occurred_at": e["occurred_at"], "excerpt": e["text"], "created_at": 1} for e in STORIES.values()]})
        if path.startswith("/api/entries/") and not path.endswith("/versions") and path.split("/")[-1] in STORIES:
            STORIES[path.split("/")[-1]].update(body)
            return self.send(200, STORIES[path.split("/")[-1]])
        if path.endswith("/versions"):
            return self.send(200, {"versions": []})
        return super().api(path)


def tap(cdp, selector):
    """A real touch-sized click in the middle of the element; every call counts as one tap."""
    box = cdp.value(f"(() => {{ const e = document.querySelector({json.dumps(selector)}); if (!e) return null; e.scrollIntoView({{block: 'center'}}); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }})()")
    if not box:
        return False
    TAPS.append(selector)
    for kind in ("mousePressed", "mouseReleased"):
        cdp.call("Input.dispatchMouseEvent", type=kind, x=box[0], y=box[1], button="left", clickCount=1)
    cdp.sleep(500)
    return True


def open_page(cdp, base, hash_):
    """Load a page fresh (as after leaving the app and coming back)."""
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang=en#{hash_}")
    run.wait_ready(cdp, base)
    cdp.sleep(500)


def flow(cdp, base):
    """The whole flow."""
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    open_page(cdp, base, "home")
    TAPS.clear()
    run.check("home: main emblem found and tapped", tap(cdp, "a.emblem"))
    cdp.sleep(600)
    run.check("write: opens the story screen", cdp.value("location.hash") == "#entry", cdp.value("location.hash"))
    run.check("write: the keyboard focus is already in the writing area", cdp.value("document.activeElement && document.activeElement.id") == "story")
    run.check("write: the writing area comes before the date", cdp.value("(() => { const a = document.getElementById('story'), y = document.getElementById('year'); return !!(a.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING); })()") is True)
    # An empty save explains and creates nothing; it is a check of its own, not part of the counted flow.
    before = len(TAPS)
    tap(cdp, "button.btn--primary")
    del TAPS[before:]
    cdp.sleep(300)
    run.check("empty save: explains what to do", "write something" in (cdp.value("document.querySelector('.status').textContent") or ""))
    run.check("empty save: focus stays in the writing area", cdp.value("document.activeElement && document.activeElement.id") == "story")
    run.check("empty save: nothing was created", not STORIES)
    # Words survive leaving the screen.
    cdp.call("Input.insertText", text=WORDS)
    cdp.sleep(300)
    open_page(cdp, base, "entry")
    run.check("kept: typed words are back after leaving the app", cdp.value("document.getElementById('story').value") == WORDS, cdp.value("document.getElementById('story').value"))
    run.check("kept: a notice says so", "kept the words" in (cdp.value("document.querySelector('.status').textContent") or ""))
    open_page(cdp, base, "home")
    run.check("home: reopening the app offers to continue the kept words", "Continue your story" in (cdp.value("document.querySelector('a[href^=\"#entry?id=\"]') && document.querySelector('a[href^=\"#entry?id=\"]').textContent") or ""))
    open_page(cdp, base, "entry")
    # Save, then Back: the counted taps.
    run.check("save: Save tapped", tap(cdp, "button.btn--primary"))
    cdp.sleep(700)
    run.check("save: the story is stored", len(STORIES) == 1 and next(iter(STORIES.values()))["text"] == WORDS)
    run.check("save: the screen says it is saved", "Saved" in (cdp.value("document.querySelector('.status').textContent") or ""))
    run.check("next step: one filled button, and it names the next step", cdp.value("[...document.querySelectorAll('.btn--primary')].filter(e => !e.hidden).map(e => e.textContent).join('|')") == "Tell another story")
    run.check("back: Back to my stories tapped", tap(cdp, "a.btn[href='#timeline']"))
    cdp.sleep(900)
    run.check("timeline: the new story is listed", WORDS[:20] in (cdp.value("document.querySelector('.entry-list').textContent") or ""))
    run.check(f"taps from Home to the story on the timeline: {len(TAPS)} (limit 4)", len(TAPS) <= 4, str(TAPS))
    # Deep link.
    sid = next(iter(STORIES))
    open_page(cdp, base, f"entry?id={sid}")
    run.check("deep link: the story opens with its words", cdp.value("document.getElementById('story').value") == WORDS)
    run.check("deep link: Back leads to the timeline", tap(cdp, "a.btn[href='#timeline']") and cdp.value("location.hash") == "#timeline")
    # The question of the day: on Home, and above the writing area after "Answer it".
    open_page(cdp, base, "home")
    run.check("home: today's question is shown", len((cdp.value("(document.querySelector('.ask__text') || {}).textContent") or "")) > 10)
    run.check("home: Answer it tapped", tap(cdp, ".ask a.btn"))
    cdp.sleep(500)
    run.check("question: shown above the writing area", "Today's question" in (cdp.value("(document.getElementById('ask-line') || {}).textContent") or ""))
    open_page(cdp, base, "home")
    m = cdp.value(run.MEASURE)
    run.check("home: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:200])


def typed(cdp, text):
    """Type at the end of the writing area."""
    cdp.value("(() => { const a = document.getElementById('story'); a.focus(); a.setSelectionRange(a.value.length, a.value.length); })()")
    cdp.call("Input.insertText", text=text)
    cdp.sleep(300)


def save(cdp):
    """Press Save (it stops being the filled button after the first save); return the status line."""
    cdp.value("[...document.querySelectorAll('button.btn')].find((b) => b.textContent === 'Save').click()")
    cdp.sleep(900)
    return cdp.value("document.querySelector('.status').textContent") or ""


def empty_page(cdp, name):
    """After "Tell another story": an empty writing area that has the keyboard, on the plain address."""
    got = cdp.value("[location.hash, document.getElementById('story').value, document.activeElement.id, document.querySelector('.status').textContent]")
    run.check(name, got == ["#entry", "", "story", ""], json.dumps(got))


def two_stories(cdp, base, signed_in):
    """Two stories in a row with no upload possible: signed out, or signed in with no connection."""
    who = "offline" if signed_in else "signed out"
    run.STATE["signed_in"], NET["down"] = signed_in, False
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    STORIES.clear()
    open_page(cdp, base, "home")  # a signed-in device has seen its account at least once
    NET["down"] = signed_in
    open_page(cdp, base, "entry")
    typed(cdp, "Made-up story one.")
    said = save(cdp)
    run.check(f"{who}: the first save says it is on this device", "on this device" in said, said)
    tap(cdp, ANOTHER)
    empty_page(cdp, f"{who}: Tell another story opens an empty page")
    typed(cdp, "Made-up story two.")
    save(cdp)
    typed(cdp, " With a late ending.")
    tap(cdp, ANOTHER)
    empty_page(cdp, f"{who}: an empty page also after words typed since the save")
    typed(cdp, "Made-up story three.")
    save(cdp)
    tap(cdp, "a.btn[href='#timeline']")
    cdp.sleep(600)
    rows = cdp.value("[...document.querySelectorAll('.entry-list .entry-link__text')].map((e) => e.textContent).sort()")
    run.check(f"{who}: all three stories are in My stories", rows == ["Made-up story one.", "Made-up story three.", "Made-up story two. With a late ending."], json.dumps(rows))
    open_page(cdp, base, "entry")
    run.check(f"{who}: a saved story does not come back into a new page after a restart", cdp.value("document.getElementById('story').value") == "")
    if signed_in:
        NET["down"] = False
        cdp.value("window.dispatchEvent(new Event('online'))")
        cdp.sleep(900)
        texts = sorted(e["text"] for e in STORIES.values())
        run.check("offline: all three stories go online when the connection returns", texts == rows, json.dumps(texts))


def background_upload(cdp, base):
    """A story saved offline is uploaded while it is still open; words added afterwards must not be lost."""
    run.STATE["signed_in"], NET["down"] = True, False
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    STORIES.clear()
    open_page(cdp, base, "home")  # a signed-in device has seen its account at least once
    NET["down"] = True
    open_page(cdp, base, "entry")
    typed(cdp, "Made-up story four.")
    save(cdp)
    NET["down"] = False
    cdp.value("window.dispatchEvent(new Event('online'))")
    cdp.sleep(900)
    run.check("background: the waiting story reached the server", [e["text"] for e in STORIES.values()] == ["Made-up story four."])
    typed(cdp, " And what came next.")
    said = save(cdp)
    texts = [e["text"] for e in STORIES.values()]
    run.check("background: words added afterwards reach the server", texts == ["Made-up story four. And what came next."], json.dumps([said, texts]))


def main():
    """Run the flow; return the exit code."""
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Flow)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        flow(cdp, base)
        two_stories(cdp, base, False)
        two_stories(cdp, base, True)
        background_upload(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
