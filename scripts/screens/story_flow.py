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
  - words added after a waiting story was uploaded in the background reach the server on the next Save;
  - a waiting story left with an unusable date or an emptied box still goes online, and one the server refuses
    is no longer promised.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/story_flow.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import socket
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

STORIES = {}
WORDS = "A made-up story about a trip to the sea."
TAPS = []
NET = {"down": False}
SLOW = {"save": 0, "load": None}  # true: hold the answer to a save or a delete; the story whose load is held
BROKEN = {"points": False}  # the server fails to say whether a point waits
REFUSE = {"on": False}  # the server refuses every story it is sent
SENT = []  # the held replies that have been let go, so a test never passes before one arrives
RELEASE = threading.Event()  # held requests wait for this, not for a length of time
HELD = [0]  # requests being held right now
LOCK = threading.Lock()
QUICK = [False]  # set by watch(): waits end when the page is quiet. Other flows keep their fixed waits.
# Counts the page's requests and notes the time of the last one and of the last change on the page.
WATCH = """(() => { if (window.__net) return; const s = window.__net = { n: 0, t: performance.now() };
  const mark = () => { s.t = performance.now(); }; const real = window.fetch;
  window.fetch = function (...a) { s.n++; mark(); return real.apply(this, a).finally(() => { s.n--; mark(); }); };
  new MutationObserver(mark).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); })()"""
ANOTHER = "a.btn--primary[href='#entry']:not([hidden])"


def hold(path):
    """Keep this request waiting until the test lets it go."""
    with LOCK:
        HELD[0] += 1
    RELEASE.wait(30)
    with LOCK:
        HELD[0] -= 1
    SENT.append(path)


def watch(cdp):
    """From the next page load on, pause() ends as soon as the page is quiet."""
    cdp.call("Page.addScriptToEvaluateOnNewDocument", source=WATCH)
    QUICK[0] = True


def pause(cdp, ms):
    """Wait until the page is drawn, has no request out (but the held ones) and stops changing; at most ms."""
    if not QUICK[0]:
        return cdp.sleep(ms)
    end = time.time() + ms / 1000
    cdp.value("window.__net && (window.__net.t = performance.now())")  # quiet counts from now: a click needs a moment to act
    while time.time() < end:
        got = cdp.value("window.__net && document.readyState === 'complete' && document.fonts.status === 'loaded' ? [window.__net.n, performance.now() - window.__net.t] : null")
        if got and got[0] <= HELD[0] and got[1] >= 150:
            return
        time.sleep(0.03)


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
        if BROKEN["points"] and path == "/api/suggestions":
            return self.send(500, {"error": "server"})
        wait = SLOW["save"] if self.command in ("POST", "PATCH", "DELETE") else self.command == "GET" and SLOW["load"] and path == "/api/entries/" + SLOW["load"]
        if wait:
            hold(path)
        if REFUSE["on"] and self.command in ("POST", "PATCH") and path.startswith("/api/entries"):
            return self.send(400, {"error": "bad_request"})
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
    pause(cdp, 500)
    return True


def open_page(cdp, base, hash_, lang="en"):
    """Load a page fresh (as after leaving the app and coming back)."""
    cdp.call("Page.navigate", url="about:blank")
    while QUICK[0] and cdp.value("location.href") != "about:blank":
        time.sleep(0.02)
    if not QUICK[0]:
        cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang={lang}#{hash_}")
    if not QUICK[0]:
        run.wait_ready(cdp, base)
        return cdp.sleep(500)
    end = time.time() + 20
    while time.time() < end and not cdp.value("location.protocol === 'http:' && !!(document.getElementById('app') || {}).children?.length"):
        time.sleep(0.05)
    pause(cdp, 1200)


def flow(cdp, base):
    """The whole flow."""
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    open_page(cdp, base, "home")
    TAPS.clear()
    run.check("home: main emblem found and tapped", tap(cdp, "a.emblem"))
    pause(cdp, 600)
    run.check("write: opens the story screen", cdp.value("location.hash") == "#entry", cdp.value("location.hash"))
    run.check("write: the keyboard focus is already in the writing area", cdp.value("document.activeElement && document.activeElement.id") == "story")
    run.check("write: the writing area comes before the date", cdp.value("(() => { const a = document.getElementById('story'), y = document.getElementById('year'); return !!(a.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING); })()") is True)
    # An empty save explains and creates nothing; it is a check of its own, not part of the counted flow.
    before = len(TAPS)
    tap(cdp, "button.btn--primary")
    del TAPS[before:]
    pause(cdp, 300)
    run.check("empty save: explains what to do", "write something" in (cdp.value("document.querySelector('.status').textContent") or ""))
    run.check("empty save: focus stays in the writing area", cdp.value("document.activeElement && document.activeElement.id") == "story")
    run.check("empty save: nothing was created", not STORIES)
    # Words survive leaving the screen.
    cdp.call("Input.insertText", text=WORDS)
    pause(cdp, 300)
    open_page(cdp, base, "entry")
    run.check("kept: typed words are back after leaving the app", cdp.value("document.getElementById('story').value") == WORDS, cdp.value("document.getElementById('story').value"))
    run.check("kept: a notice says so", "kept the words" in (cdp.value("document.querySelector('.status').textContent") or ""))
    open_page(cdp, base, "home")
    run.check("home: reopening the app offers to continue the kept words", "Continue your story" in (cdp.value("document.querySelector('a[href^=\"#entry?id=\"]') && document.querySelector('a[href^=\"#entry?id=\"]').textContent") or ""))
    open_page(cdp, base, "entry")
    # Save, then Back: the counted taps.
    run.check("save: Save tapped", tap(cdp, "button.btn--primary"))
    pause(cdp, 700)
    run.check("save: the story is stored", len(STORIES) == 1 and next(iter(STORIES.values()))["text"] == WORDS)
    run.check("save: the screen says it is saved", "Saved" in (cdp.value("document.querySelector('.status').textContent") or ""))
    run.check("next step: one filled button, and it names the next step", cdp.value("[...document.querySelectorAll('.btn--primary')].filter(e => !e.hidden).map(e => e.textContent).join('|')") == "Tell another story")
    run.check("back: Back to my stories tapped", tap(cdp, "a.btn[href='#timeline']"))
    pause(cdp, 900)
    run.check("timeline: the new story is listed", WORDS[:20] in (cdp.value("document.querySelector('.entry-list').textContent") or ""))
    run.check(f"taps from Home to the story on the timeline: {len(TAPS)} (limit 4)", len(TAPS) <= 4, str(TAPS))
    # Deep link.
    sid = next(iter(STORIES))
    open_page(cdp, base, f"entry?id={sid}")
    run.check("deep link: the story opens to read, with its words", cdp.value("(document.querySelector('.storyread__text') || {}).textContent") == WORDS)
    tap(cdp, ".story-change")
    run.check("deep link: the story opens with its words", cdp.value("(document.getElementById('story') || {}).value") == WORDS)
    run.check("deep link: Back leads to the timeline", tap(cdp, "a.btn[href='#timeline']") and cdp.value("location.hash") == "#timeline")
    # The question of the day: on Home, and above the writing area after "Answer it".
    open_page(cdp, base, "home")
    run.check("home: today's question is shown", len((cdp.value("(document.querySelector('.ask__text') || {}).textContent") or "")) > 10)
    run.check("home: Answer it tapped", tap(cdp, ".ask a.btn"))
    pause(cdp, 500)
    run.check("question: shown above the writing area", "Today's question" in (cdp.value("(document.getElementById('ask-line') || {}).textContent") or ""))
    open_page(cdp, base, "home")
    m = cdp.value(run.MEASURE)
    run.check("home: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:200])


def unfold(cdp, name):
    """Open a folded part of the writing screen with a tap, as a person would."""
    tap(cdp, f"details.{name}:not([open]) > summary")


def change(cdp, *folds):
    """A saved story opens to read: press "Change something", then open the named parts."""
    tap(cdp, ".story-change")
    pause(cdp, 500)
    for name in folds:
        unfold(cdp, name)


def typed(cdp, text):
    """Type at the end of the writing area."""
    cdp.value("(() => { const a = document.getElementById('story'); a.focus(); a.setSelectionRange(a.value.length, a.value.length); })()")
    cdp.call("Input.insertText", text=text)
    pause(cdp, 300)


def save(cdp):
    """Press Save (it stops being the filled button after the first save); return the status line."""
    cdp.value("[...document.querySelectorAll('button.btn')].find((b) => b.textContent === 'Save').click()")
    pause(cdp, 900)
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
    pause(cdp, 600)
    rows = cdp.value("[...document.querySelectorAll('.entry-list .entry-link__text')].map((e) => e.textContent).sort()")
    run.check(f"{who}: all three stories are in My stories", rows == ["Made-up story one.", "Made-up story three.", "Made-up story two. With a late ending."], json.dumps(rows))
    open_page(cdp, base, "entry")
    run.check(f"{who}: a saved story does not come back into a new page after a restart", cdp.value("document.getElementById('story').value") == "")
    if signed_in:
        NET["down"] = False
        cdp.value("window.dispatchEvent(new Event('online'))")
        pause(cdp, 900)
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
    pause(cdp, 900)
    run.check("background: the waiting story reached the server", [e["text"] for e in STORIES.values()] == ["Made-up story four."])
    typed(cdp, " And what came next.")
    said = save(cdp)
    texts = [e["text"] for e in STORIES.values()]
    run.check("background: words added afterwards reach the server", texts == ["Made-up story four. And what came next."], json.dumps([said, texts]))


def value(cdp, js):
    """A value from the page."""
    return cdp.value(js)


def sheet_checks(cdp, base, address, what):
    """The same screen by night, in Hebrew and on a wide window: axe, sideways scroll and tap targets."""
    import interview_flow  # here, not at the top: interview_flow imports this file
    for name, width, theme, lang in (("day", 375, "light", "en"), ("night", 375, "dark", "en"), ("Hebrew", 375, "light", "he"), ("wide", 1280, "light", "en")):
        run.set_env(cdp, width, theme, False)
        open_page(cdp, base, address, lang)
        if what == "writing screen":
            change(cdp, "fold--ai", "fold--photos", "fold--versions")
        interview_flow.axe_clean(cdp, f"{what}, {name}")
        m = cdp.value(run.MEASURE)
        run.check(f"{what}, {name}: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    run.set_env(cdp, 375, "light", False)


def saved_story(cdp, base):
    """A saved story opens as a sheet to read; unsaved words and an empty Save are never out of sight."""
    run.STATE["signed_in"], NET["down"] = True, False
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    STORIES.clear()
    STORIES["madeupstory0000001"] = {"id": "madeupstory0000001", "profile_id": "p1", "collection_id": "c1", "occurred_at": "1970-06-15", "text": WORDS + "\nWe swam until dark.", "language": "en", "created_at": 1, "updated_at": 1}
    address = "entry?id=madeupstory0000001"
    open_page(cdp, base, "home")
    open_page(cdp, base, address)
    run.check("read: a saved story opens to read, with no writing box", value(cdp, "!document.getElementById('story') && !!document.querySelector('.storyread h2')"))
    run.check("read: the whole text is on the sheet", "We swam until dark." in (value(cdp, "(document.querySelector('.storyread__text') || {}).textContent") or ""))
    run.check("read: one filled button, Read aloud", value(cdp, "[...document.querySelectorAll('.btn--primary')].filter(e => !e.hidden).map(e => e.textContent).join('|')") == "Read aloud")
    sheet_checks(cdp, base, address, "reading sheet")
    open_page(cdp, base, address)
    run.check("change: Change something tapped", tap(cdp, ".story-change"))
    run.check("change: the focus is in the writing area", value(cdp, "document.activeElement && document.activeElement.id") == "story")
    run.check("change: 'Your story' is on the screen once", value(cdp, "[...document.querySelectorAll('h1, h2, label, summary')].filter(e => e.textContent === 'Your story').length") == 1)
    sheet_checks(cdp, base, address, "writing screen")
    open_page(cdp, base, address)
    change(cdp)
    typed(cdp, " Unsaved ending.")
    open_page(cdp, base, "home")
    open_page(cdp, base, address)
    got = value(cdp, "(document.getElementById('story') || {}).value") or ""
    run.check("unsaved draft: the saved story opens with the writing box and the unsaved words", got.endswith("Unsaved ending."), got)
    run.check("unsaved draft: a notice says so", "kept the words" in (value(cdp, "document.querySelector('.status').textContent") or ""))
    run.check("unsaved draft: Save tapped", tap(cdp, "button.btn--primary"))
    pause(cdp, 900)
    run.check("after Save: back to the sheet with the new words", "Unsaved ending." in (value(cdp, "(document.querySelector('.storyread__text') || {}).textContent") or ""))
    run.check("after Save: focus on the story title, status says Saved", value(cdp, "document.activeElement === document.querySelector('.storyread h2')") and "Saved" in value(cdp, "document.querySelector('.status').textContent"))
    # Empty Save: the reason is beside the box and both are in view.
    tap(cdp, ".story-change")
    cdp.value("(() => { const a = document.getElementById('story'); a.value = ''; a.dispatchEvent(new Event('input', { bubbles: true })); })()")
    tap(cdp, "button.btn--primary")
    pause(cdp, 500)
    seen = value(cdp, "(() => { const e = document.getElementById('story-error'), a = document.getElementById('story'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(), b = a.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, box: b.top, h: innerHeight, focus: document.activeElement.id, invalid: a.getAttribute('aria-invalid'), by: a.getAttribute('aria-describedby') }; })()")
    run.check("empty Save: the reason is shown beside the writing box, in view", bool(seen) and seen["top"] >= 0 and seen["bottom"] <= seen["h"] and 0 <= seen["box"] - seen["bottom"] < 40 and seen["box"] < seen["h"] - 60, json.dumps(seen))
    run.check("empty Save: focus moves to the writing box, marked and described", bool(seen) and seen["focus"] == "story" and seen["invalid"] == "true" and "story-error" in seen["by"] and "story-hint" in seen["by"], json.dumps(seen))
    run.check("empty Save: the stored story is unchanged", STORIES["madeupstory0000001"]["text"].endswith("Unsaved ending."))
    typed(cdp, "Words again.")
    run.check("empty Save: typing clears the error", value(cdp, "document.getElementById('story-error').hidden && !document.getElementById('story').hasAttribute('aria-invalid')"))
    cdp.value("localStorage.clear()")


def story(sid, words):
    """One stored story, with invented words."""
    return {"id": sid, "profile_id": "p1", "collection_id": "c1", "occurred_at": "1970-06-15", "text": words, "language": "en", "created_at": 1, "updated_at": 1}


ONE, TWO = "madeupstory0000001", "madeupstory0000002"
BOX = "(document.getElementById('story') || {}).value"
SHEET = "(document.querySelector('.storyread') || {}).textContent || ''"


def go(cdp, hash_):
    """Move to another screen inside the running app, as a tap on a link does."""
    cdp.value(f"location.hash = {json.dumps(hash_)}")
    pause(cdp, 700)


def press_save(cdp):
    """Press Save and do not wait for the reply."""
    cdp.value("[...document.querySelectorAll('button.btn')].find((b) => b.textContent === 'Save').click()")
    pause(cdp, 300)


def replied(cdp):
    """Let the held reply go, then wait until the page has had it and acted on it."""
    RELEASE.set()
    for _ in range(500):
        if SENT:
            break
        time.sleep(0.02)
    pause(cdp, 2000)


def fresh(cdp, base, hash_):
    """Two stored stories, nothing kept on the device, the named screen open."""
    run.STATE["signed_in"], NET["down"] = True, False
    SLOW.update(save=0, load=None)
    RELEASE.clear()
    BROKEN["points"] = REFUSE["on"] = False
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    STORIES.clear()
    STORIES.update({ONE: story(ONE, "Made-up first story."), TWO: story(TWO, "Made-up second story.")})
    SENT.clear()
    open_page(cdp, base, "home")
    open_page(cdp, base, hash_)


def late_replies(cdp, base):
    """A reply that arrives after the person has moved on must not repaint the screen they are on."""
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    typed(cdp, " Added.")
    SLOW["save"] = True
    press_save(cdp)
    go(cdp, "#timeline")
    replied(cdp)
    got = value(cdp, "[location.hash, !!document.querySelector('.entry-list'), !!document.querySelector('.storyread')]")
    run.check("late Save: the timeline stays on the screen", got == ["#timeline", True, False], json.dumps(got))
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    typed(cdp, " Added.")
    SLOW["save"] = True
    press_save(cdp)
    go(cdp, f"#entry?id={TWO}")
    change(cdp)
    typed(cdp, " Still typing.")
    replied(cdp)
    got = value(cdp, f"[location.hash, {BOX}, !!document.querySelector('.storyread')]")
    run.check("late Save: the other story being edited stays, with its words", got == [f"#entry?id={TWO}", "Made-up second story. Still typing.", False], json.dumps(got))
    fresh(cdp, base, "home")
    SLOW["load"] = ONE
    go(cdp, f"#entry?id={ONE}")
    go(cdp, f"#entry?id={TWO}")
    replied(cdp)
    got = value(cdp, f"[location.hash, {SHEET}]")
    run.check("late load: the story asked for last stays on the screen", "Made-up second story." in got[1] and "Made-up first story." not in got[1], json.dumps(got))


def late_delete(cdp, base):
    """A delete answered after the person went back to My stories still offers Undo."""
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    SLOW["save"] = True
    tap(cdp, "button.btn--danger")
    go(cdp, "#timeline")
    replied(cdp)
    got = value(cdp, "[location.hash, [...document.querySelectorAll('button')].some((b) => b.textContent === 'Undo delete')]")
    run.check("late delete: My stories offers Undo", got == [f"#timeline?undo={ONE}", True], json.dumps(got))


def late_delete_elsewhere(cdp, base):
    """A delete answered on another screen still offers Undo, and the words being written there are kept."""
    for name, hash_ in (("another story", f"#entry?id={TWO}"), ("Home, then a new story", "#entry")):
        fresh(cdp, base, f"entry?id={ONE}")
        change(cdp)
        SLOW["save"] = True
        tap(cdp, "button.btn--danger")
        if hash_ == "#entry":
            go(cdp, "#home")
        go(cdp, hash_)
        if hash_ != "#entry":
            change(cdp)
        typed(cdp, " Still typing.")
        words = value(cdp, BOX)
        replied(cdp)
        got = value(cdp, "[location.hash, [...document.querySelectorAll('button')].some((b) => b.textContent === 'Undo delete')]")
        run.check(f"late delete, {name}: Undo is offered", got == [f"#timeline?undo={ONE}", True], json.dumps(got))
        SLOW["save"] = 0
        open_page(cdp, base, hash_.lstrip("#"))
        run.check(f"late delete, {name}: the words being written are kept", value(cdp, BOX) == words and words.endswith("Still typing."), json.dumps([words, value(cdp, BOX)]))


def state(cdp):
    """The status line, and what the server holds for every story."""
    return cdp.value("document.querySelector('.status').textContent") or "", [e["text"] for e in STORIES.values()]


def reconnect(cdp):
    NET["down"] = False
    cdp.value("window.dispatchEvent(new Event('online'))")
    pause(cdp, 1500)


def offline_then_more(cdp, base):
    """Saved offline, then more typing: the screen said the story will go online, so the newer words go too."""
    # A new story, and one that is already on the server.
    for kind in ("new", "edit"):
        if kind == "new":
            run.STATE["signed_in"], NET["down"] = True, False
            open_page(cdp, base, "home")
            cdp.value("localStorage.clear()")
            STORIES.clear()
            open_page(cdp, base, "home")
            NET["down"] = True
            open_page(cdp, base, "entry")
            typed(cdp, "Made-up start.")
        else:
            fresh(cdp, base, f"entry?id={ONE}")
            change(cdp)
            NET["down"] = True
            typed(cdp, " Made-up start.")
        said = save(cdp)
        run.check(f"offline more ({kind}): the line promises to send", "will go online" in said, said)
        typed(cdp, " And the rest.")
        want = cdp.value("document.getElementById('story').value")
        reconnect(cdp)
        said, texts = state(cdp)
        run.check(f"offline more ({kind}): the newer words reach the server", want in texts, json.dumps([said, texts]))
        run.check(f"offline more ({kind}): the line no longer says it has yet to go online", "will go online" not in said, said)

    # Words typed while Save is on its way, and the Save then finds no connection.
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    typed(cdp, " Sent.")
    cdp.value("window.__real = window.fetch; window.fetch = (u, o) => o && o.method === 'PATCH' ? new Promise((r, no) => setTimeout(() => no(new TypeError('down')), 1200)) : window.__real(u, o)")
    press_save(cdp)
    typed(cdp, " Typed during.")
    want = cdp.value("document.getElementById('story').value")
    cdp.sleep(2000)  # the held request is the page's own stub, which pause() does not see
    cdp.value("window.fetch = window.__real")
    reconnect(cdp)
    said, texts = state(cdp)
    run.check("offline more: words typed during a failing Save reach the server", want in texts, json.dumps([said, texts]))

    # Words emptied after the offline save: nothing empty is sent.
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    before = STORIES[ONE]["text"]
    NET["down"] = True
    typed(cdp, " Made-up.")
    save(cdp)
    cdp.value("(() => { const a = document.getElementById('story'); a.value = ''; a.dispatchEvent(new Event('input', { bubbles: true })); })()")
    reconnect(cdp)
    run.check("offline more: an emptied box sends nothing empty", STORIES[ONE]["text"] == before, repr(STORIES[ONE]["text"]))

    # Words typed while the waiting story is being uploaded in the background go up too, without another tap.
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    NET["down"] = True
    typed(cdp, " First part.")
    save(cdp)
    SENT.clear()
    RELEASE.clear()
    SLOW["save"] = True
    reconnect(cdp)
    typed(cdp, " Typed while it went.")
    want = cdp.value("document.getElementById('story').value")
    SLOW["save"] = 0
    replied(cdp)
    for _ in range(100):
        if STORIES[ONE]["text"] == want:
            break
        cdp.sleep(250)
    run.check("offline more: words typed during a background upload reach the server", STORIES[ONE]["text"] == want, repr(STORIES[ONE]["text"]))


def stale_and_broken(cdp, base):
    """The promise follows the draft as it is now, and survives a moment when the date cannot be used."""
    # The waiting story goes up while its screen is still loading: nothing more is promised.
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    NET["down"] = True
    typed(cdp, " Saved offline.")
    save(cdp)
    go(cdp, "#home")
    NET["down"] = False
    # The screen waits for its second reply (a delayed one), while the upload goes through.
    cdp.value("window.__real = window.fetch; window.fetch = (u, o) => String(u).includes('/api/suggestions') ? new Promise((r) => setTimeout(r, 4000)).then(() => window.__real(u, o)) : window.__real(u, o)")
    cdp.value(f"location.hash = '#entry?id={ONE}'")
    cdp.sleep(800)
    cdp.value("window.dispatchEvent(new Event('online'))")
    cdp.sleep(1500)
    run.check("offline more: the upload finishes while the screen is still loading", "Saved offline." in STORIES[ONE]["text"] and not cdp.value("!!document.getElementById('story')"), STORIES[ONE]["text"])
    cdp.sleep(4000)
    cdp.value("window.fetch = window.__real")
    change(cdp)
    typed(cdp, " Never saved.")
    cdp.value("window.dispatchEvent(new Event('online'))")
    pause(cdp, 1500)
    run.check("offline more: words typed after a background upload, without Save, are not sent", "Never saved." not in STORIES[ONE]["text"], STORIES[ONE]["text"])

    # The year is unusable when the connection comes back, and is corrected afterwards.
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    NET["down"] = True
    typed(cdp, " Saved offline.")
    save(cdp)
    year = "(v) => { const y = document.getElementById('year'); y.value = v; y.dispatchEvent(new Event('input', { bubbles: true })); }"
    cdp.value(f"({year})('197')")
    reconnect(cdp)
    cdp.value(f"({year})('1971')")
    for _ in range(100):
        if STORIES[ONE]["occurred_at"].startswith("1971"):
            break
        cdp.sleep(250)
    run.check("offline more: a date corrected after reconnect is still sent", STORIES[ONE]["occurred_at"].startswith("1971") and "Saved offline." in STORIES[ONE]["text"], json.dumps(STORIES[ONE]))


def corrected_during_other_upload(cdp, base):
    """A date corrected while another story is on its way still gets its own try."""
    fresh(cdp, base, f"entry?id={TWO}")
    change(cdp)
    NET["down"] = True
    typed(cdp, " The other waits.")
    save(cdp)
    NET["down"] = False
    go(cdp, "#home")
    go(cdp, f"#entry?id={ONE}")
    change(cdp)
    NET["down"] = True
    typed(cdp, " Saved offline.")
    save(cdp)
    year = "(v) => { const y = document.getElementById('year'); y.value = v; y.dispatchEvent(new Event('input', { bubbles: true })); }"
    cdp.value(f"({year})('197')")
    SENT.clear()
    RELEASE.clear()
    SLOW["save"] = True
    reconnect(cdp)
    cdp.value(f"({year})('1971')")
    cdp.sleep(500)
    SLOW["save"] = 0
    replied(cdp)
    for _ in range(100):
        if STORIES[ONE]["occurred_at"].startswith("1971"):
            break
        cdp.sleep(250)
    run.check("offline more: a date corrected during another upload is still sent", STORIES[ONE]["occurred_at"].startswith("1971") and "The other waits." in STORIES[TWO]["text"], json.dumps([STORIES[ONE], STORIES[TWO]["text"]]))


def typed_during_save(cdp, base):
    """Words or a date changed while Save is on its way are not on the server, so the page must not say they are."""
    for what in ("words", "date"):
        fresh(cdp, base, f"entry?id={ONE}")
        change(cdp)
        typed(cdp, " Sent.")
        SLOW["save"] = True
        press_save(cdp)
        if what == "words":
            typed(cdp, " Late words.")
        else:
            cdp.value("(() => { const y = document.getElementById('year'); y.value = '1980'; y.dispatchEvent(new Event('input', { bubbles: true })); })()")
        replied(cdp)
        got = value(cdp, f"[{BOX}, (document.getElementById('year') || {{}}).value, document.querySelector('.status').textContent]")
        newer = bool(got[0]) and (got[0].endswith("Late words.") if what == "words" else got[1] == "1980")
        run.check(f"typed during Save ({what}): the writing box stays, with the newer {what}", newer, json.dumps(got))
        run.check(f"typed during Save ({what}): the page does not claim they are saved as a version", "version" not in got[2], got[2])
        SLOW["save"] = 0
        cdp.value("window.dispatchEvent(new Event('online'))")
        pause(cdp, 900)
        if what == "words":
            run.check("typed during Save (words): after an online Save, nothing more is sent without a tap", "Late words." not in STORIES[ONE]["text"], STORIES[ONE]["text"])
        open_page(cdp, base, f"entry?id={ONE}")
        got = value(cdp, f"[{BOX}, (document.getElementById('year') || {{}}).value]")
        run.check(f"typed during Save ({what}): the newer {what} are still there on return", bool(got[0]) and (got[0].endswith("Late words.") if what == "words" else got[1] == "1980"), json.dumps(got))


def points_unknown(cdp, base):
    """The server cannot say whether a point waits: the page must not behave as if none did."""
    fresh(cdp, base, "home")
    BROKEN["points"] = True
    open_page(cdp, base, f"entry?id={ONE}")
    got = value(cdp, f"[{BOX}, !!document.querySelector('details.fold--ai[open]'), document.querySelector('.status').textContent]")
    run.check("points unknown: the story opens with the writing box and the helper open", got[0] == "Made-up first story." and got[1] is True, json.dumps(got))
    run.check("points unknown: the page says so", "could not answer" in got[2], got[2])
    typed(cdp, " Added.")
    save(cdp)
    run.check("points unknown: Save does not fold the helper away", value(cdp, "!!document.querySelector('details.fold--ai[open]') && !document.querySelector('.storyread')"))
    BROKEN["points"] = False


def press_skip(cdp, label):
    """Enter on the skip link moves the focus to the main part and leaves the route alone."""
    before = cdp.value("location.hash")
    cdp.value("document.querySelector('.skip').focus()")
    for kind in ("keyDown", "keyUp"):
        cdp.call("Input.dispatchKeyEvent", type=kind, key="Enter", code="Enter", windowsVirtualKeyCode=13, **({"text": "\r"} if kind == "keyDown" else {}))
    pause(cdp, 500)
    got = cdp.value("[location.hash, document.activeElement.id, [...document.querySelectorAll('.status')].some((s) => s.textContent.includes('That page is not here'))]")
    run.check(f"skip link on {label}: same route, focus on the main part, no 'not here' line", got == [before, "main", False], f"{before} -> {got}")


def skip_and_photo_hint(cdp, base):
    """The skip link on each kind of screen, and the photo hint after a save that stays on this device."""
    run.STATE["signed_in"] = False
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    for page in ("home", "about", "entry"):
        open_page(cdp, base, page)
        press_skip(cdp, page)
    cdp.value("document.getElementById('story').focus()")
    cdp.call("Input.insertText", text="Made-up words kept here.")
    press_skip(cdp, "a story with typed words")
    run.check("skip link: the typed words are still in the box", cdp.value("document.getElementById('story').value") == "Made-up words kept here.")
    # A fresh page, so these checks stand even when the skip checks above fail.
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    open_page(cdp, base, "entry")
    typed(cdp, "Made-up words kept here.")
    photos = "(document.querySelector('.photos') || {}).textContent || ''"
    run.check("new story: the photos part says to save first", "Save the story first" in cdp.value(photos))
    tap(cdp, ".sea-land button.btn--primary")
    pause(cdp, 900)
    said = cdp.value(photos)
    run.check("signed-out save: the photos part no longer says to save first", "Save the story first" not in said and "on this device" in said, said)
    line = "document.querySelector('.status').textContent"
    empty = "(() => { const a = document.getElementById('story'); a.value = ''; a.dispatchEvent(new Event('input', { bubbles: true })); })()"
    cdp.value(empty)
    pause(cdp, 300)
    said, status = cdp.value(photos), cdp.value(line)
    run.check("cleared after a signed-out save: the photos part does not say it is saved", "is saved on this device" not in said and "Save the story first" in said, said)
    run.check("cleared after a signed-out save: the status line does not say it is saved", "Saved" not in status, status)
    typed(cdp, "Made-up words kept here.")
    said = cdp.value(photos)
    run.check("typed again after clearing: the photos part says it is on this device", "is saved on this device" in said, said)
    sid = cdp.value("location.hash")
    open_page(cdp, base, sid[1:])
    tap(cdp, ".story-change")
    unfold(cdp, "fold--photos")
    said = cdp.value(photos)
    run.check("reopened device-only story: the photos part does not say to save first", "Save the story first" not in said and "on this device" in said, said)
    cdp.value("localStorage.clear()")


def set_year(cdp, v):
    """Type this into the year box."""
    cdp.value(f"(() => {{ const y = document.getElementById('year'); y.value = '{v}'; y.dispatchEvent(new Event('input', {{ bubbles: true }})); }})()")


def empty_box(cdp):
    """Clear the writing area."""
    cdp.value("(() => { const a = document.getElementById('story'); a.value = ''; a.dispatchEvent(new Event('input', { bubbles: true })); })()")


def new_offline(cdp, base, words):
    """A new story, saved with no connection."""
    run.STATE["signed_in"], NET["down"], REFUSE["on"] = True, False, False
    open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    STORIES.clear()
    open_page(cdp, base, "home")
    NET["down"] = True
    open_page(cdp, base, "entry")
    typed(cdp, words)
    save(cdp)


def edit_offline(cdp, base, words):
    """A change to a stored story, saved with no connection."""
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    NET["down"] = True
    typed(cdp, words)
    save(cdp)


def left_unusable(cdp, base):
    """A waiting story, then an unusable date or an empty box, then the person leaves: the words still go."""
    for how in ("leave, then reconnect", "reconnect, then leave", "full reload"):
        edit_offline(cdp, base, " Saved offline.")
        set_year(cdp, "197")
        if how == "leave, then reconnect":
            go(cdp, "#home")
            reconnect(cdp)
        elif how == "reconnect, then leave":
            reconnect(cdp)
            go(cdp, "#home")
            pause(cdp, 900)
        else:
            NET["down"] = False
            open_page(cdp, base, "home")
            pause(cdp, 900)
        got = [STORIES[ONE]["text"], STORIES[ONE]["occurred_at"]]
        run.check(f"unusable year, {how}: the saved words reach the server with the last usable date", got == ["Made-up first story. Saved offline.", "1970-06-15"], json.dumps(got))

    edit_offline(cdp, base, " Saved offline.")
    empty_box(cdp)
    go(cdp, "#home")
    reconnect(cdp)
    run.check("emptied change, leave: the words of the last Save reach the server", STORIES[ONE]["text"] == "Made-up first story. Saved offline.", repr(STORIES[ONE]["text"]))

    new_offline(cdp, base, "Made-up first try.")
    empty_box(cdp)
    typed(cdp, "Made-up second try.")
    go(cdp, "#home")
    reconnect(cdp)
    texts = [e["text"] for e in STORIES.values()]
    run.check("new story emptied and typed again, leave: the words reach the server", texts == ["Made-up second try."], json.dumps(texts))

    # The Save itself fails after the person has left, with an unusable year on the screen they left.
    fresh(cdp, base, f"entry?id={ONE}")
    change(cdp)
    typed(cdp, " Sent.")
    cdp.value("window.__real = window.fetch; window.fetch = (u, o) => o && o.method === 'PATCH' ? new Promise((r, no) => setTimeout(() => no(new TypeError('down')), 1500)) : window.__real(u, o)")
    press_save(cdp)
    set_year(cdp, "197")
    go(cdp, "#home")
    cdp.sleep(4000)  # two held requests of 1.5 s each (the Save, then the retry); pause() does not see the page's own stub
    cdp.value("window.fetch = window.__real")
    reconnect(cdp)
    run.check("Save fails after leaving with an unusable year: the words still go", STORIES[ONE]["text"] == "Made-up first story. Sent.", repr(STORIES[ONE]["text"]))


def refused(cdp, base):
    """A waiting story the server refuses on reconnect: the screen stops saying it will go online."""
    note = "(document.querySelector('.entry-list') || {}).textContent || ''"
    for kind in ("new", "edit"):
        if kind == "new":
            new_offline(cdp, base, "Made-up refused words.")
        else:
            edit_offline(cdp, base, " Made-up refused words.")
        want = value(cdp, BOX)
        REFUSE["on"] = True
        reconnect(cdp)
        said = state(cdp)[0]
        run.check(f"refused ({kind}): the line no longer says it will go online", "will go online" not in said, said)
        run.check(f"refused ({kind}): the line says the server did not accept it", "did not accept" in said, said)
        run.check(f"refused ({kind}): the words stay in the box and on the device", value(cdp, BOX) == want and want in value(cdp, "Object.values(JSON.parse(localStorage.getItem('tc.drafts')).drafts).map((d) => d.text).join('|')"))
        run.check(f"refused ({kind}): Save is the one filled button again", value(cdp, "[...document.querySelectorAll('.btn--primary')].filter(e => !e.hidden).map(e => e.textContent).join('|')") == "Save")
        if kind == "new":
            typed(cdp, " More.")
            go(cdp, "#timeline")
            run.check("refused, then typed: My stories still says it is not saved online", "Not saved online yet" in value(cdp, note) and "Waiting to be saved" not in value(cdp, note), value(cdp, note))
        REFUSE["on"] = False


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
        watch(cdp)
        flow(cdp, base)
        saved_story(cdp, base)
        late_replies(cdp, base)
        late_delete(cdp, base)
        late_delete_elsewhere(cdp, base)
        typed_during_save(cdp, base)
        points_unknown(cdp, base)
        STORIES.clear()
        two_stories(cdp, base, False)
        two_stories(cdp, base, True)
        background_upload(cdp, base)
        offline_then_more(cdp, base)
        stale_and_broken(cdp, base)
        corrected_during_other_upload(cdp, base)
        left_unusable(cdp, base)
        refused(cdp, base)
        skip_and_photo_hint(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
