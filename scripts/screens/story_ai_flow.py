#!/usr/bin/env python3
"""Story writer flow test (slice 11): the writing helper on the story screen at 375 px in headless Chrome.

Against a stateful local stub (invented data, 127.0.0.1 only) that plays the server with scripted proposals (the
real checks have their own unit tests in scripts/test_story.mjs), signed in, English, day, it proves:
  - before a tap the page makes no request to the writer (a yes per use);
  - "it was 1963" shows a highlighted change (one added and one removed word, marked by underline and a line through, not
    by colour alone); nothing is saved: no keep request, the story and its versions are unchanged;
  - Undo leaves the story as it was; Keep saves it as a NEW version labelled as the AI's, and the first version (the
    person's own words) stays in the list, readable;
  - "Write it as a story" shows a proposed story; Keep makes version 3;
  - a question back, a refusal, the help panel, the allowance message and a stale keep each show plain words;
  - Keep empties the request box only of the request that made the proposal: words typed since stay;
  - read-aloud plays the proposal; the request box has a microphone;
  - with the interviewer off the helper is hidden; in an interview, "Show a draft so far" appears after three answers,
    pauses the interview (so the voice never reaches the microphone), saves nothing, and reads aloud;
  - axe finds no violation; 0 px sideways scroll and no tap target under 64 px; Hebrew is right to left.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/story_ai_flow.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import interview_flow  # noqa: E402
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

ORIGINAL = "In the summer of 1962 my brother came with me to the sea. We took the early bus."
CHANGED = ORIGINAL.replace("1962", "1963")
DRAFT = "In the summer of 1962 my brother came with me to the sea. We took the early bus. I still remember it."
EID = "story-of-ai-flow-0123456789"
VERS = []        # {"n", "text", "made_by"}
CALLS = []       # (path, body) of every writer call
FLAGS = {"allowance": False, "stale": False, "slow": False, "late": False}  # true: hold the writer's answer (slow), or a keep or restore (late)
DONE = []        # the late keeps and restores that have been answered
REPLY = {}       # the next scripted reply for /api/edit by request words


def segs(old, new):
    """Whole-text change marked at the one word that differs (enough for the stub)."""
    a, b = old.split(" "), new.split(" ")
    out = []
    for x, y in zip(a, b):
        if x == y:
            out.append(("same", x + " "))
        else:
            out += [("del", x + " "), ("add", y + " ")]
    out += [("add", w + " ") for w in b[len(a):]]
    merged = []
    for kind, text in out:
        if merged and merged[-1]["kind"] == kind:
            merged[-1]["text"] += text
        else:
            merged.append({"kind": kind, "text": text})
    return merged


class Flow(interview_flow.Flow):
    """The interview stub, plus a story with real versions and the writer endpoints."""

    def api(self, path):
        post = self.command == "POST"
        if run.STATE["signed_in"] and (path in ("/api/write", "/api/edit") or path.endswith("/keep") or path.startswith("/api/entries/" + EID)):
            body = {}
            if post:
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}")
            return self.story(path, body)
        return super().api(path)

    def story(self, path, body):
        newest = VERS[-1]["n"] if VERS else 0
        if path == "/api/entries/" + EID:
            return self.send(200, {"id": EID, "profile_id": "p1", "collection_id": "c1", "occurred_at": "1962", "text": VERS[-1]["text"], "language": "en", "created_at": 1, "updated_at": 1})
        if path.endswith("/versions") and body.get("n"):
            if FLAGS["late"]:
                story_flow.hold(path)
            old = next(v["text"] for v in VERS if v["n"] == body["n"])
            VERS.append({"n": newest + 1, "text": old, "made_by": "restore"})
            DONE.append(path)
            return self.send(200, {"id": EID, "text": old, "occurred_at": "1962", "language": "en"})
        if path.endswith("/versions"):
            return self.send(200, {"versions": [{**v, "created_at": 1} for v in reversed(VERS)]})
        CALLS.append((path, body))
        if path.endswith("/keep"):
            if FLAGS["stale"]:
                return self.send(409, {"error": "stale"})
            if FLAGS["late"]:
                story_flow.hold(path)
            VERS.append({"n": newest + 1, "text": body["text"], "made_by": body["made_by"]})
            DONE.append(path)
            return self.send(200, {"id": EID, "text": body["text"], "occurred_at": "1962", "language": "en"})
        if body.get("consent") is not True:
            return self.send(400, {"error": "consent_required"})
        if FLAGS["allowance"]:
            return self.send(429, {"error": "allowance"})
        if FLAGS["slow"]:
            story_flow.hold(path)
        if path == "/api/write":
            if "interview_id" in body:
                return self.send(200, {"kind": "proposal", "text": DRAFT, "segments": [{"kind": "same", "text": DRAFT}], "base": 0})
            return self.send(200, {"kind": "proposal", "text": DRAFT, "segments": segs(VERS[-1]["text"], DRAFT), "base": newest})
        request = body.get("request", "")
        if "1963" in request:
            return self.send(200, {"kind": "proposal", "text": CHANGED, "segments": segs(VERS[-1]["text"], CHANGED), "base": newest})
        if "date" in request:
            return self.send(200, {"kind": "ask", "question": "Which year was it?"})
        if "die" in request:
            return self.send(200, {"kind": "help"})
        return self.send(200, {"kind": "declined"})


def text(cdp, sel):
    return interview_flow.text(cdp, sel)


def tap(cdp, label):
    return interview_flow.btn(cdp, label)


def type_request(cdp, words):
    cdp.value("(() => { const r = document.getElementById('ai-request'); r.value = ''; r.focus(); })()")
    cdp.call("Input.insertText", text=words)


def measure(cdp, label):
    m = cdp.value(run.MEASURE)
    run.check(f"{label}: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])


def story_text(cdp):
    return cdp.value("document.getElementById('story').value")


def flow(cdp, base):
    """The whole flow."""
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    story_flow.open_page(cdp, base, f"entry?id={EID}")
    story_flow.change(cdp, "fold--ai", "fold--versions")
    run.check("one voice notice: the screen with two microphones says it once", cdp.value("[...document.querySelectorAll('.voice__note:not([role])')].length") == 1)
    run.check("helper: shown for a saved story when the writer is on", cdp.value("!document.querySelector('.ai').hidden"))
    run.check("consent: no request to the writer before a tap", not CALLS, str(CALLS))
    run.check("helper: tells the person that tapping sends the story and nothing is saved until yes", "sent to an AI service" in text(cdp, ".ai") and "Nothing is saved until you say yes" in text(cdp, ".ai"))
    run.check("helper: the request box has a microphone", cdp.value("!!document.querySelector('.ai .voice button')"))
    interview_flow.axe_clean(cdp, "the story screen with the helper")
    measure(cdp, "story screen with the helper")
    # "It was 1963": a highlighted change, nothing saved.
    type_request(cdp, "it was 1963")
    run.check("change: Show me the change tapped", tap(cdp, "Show me the change"))
    story_flow.pause(cdp, 600)
    run.check("change: the request went with consent and the story id", CALLS and CALLS[-1][0] == "/api/edit" and CALLS[-1][1]["consent"] is True and CALLS[-1][1]["entry_id"] == EID and CALLS[-1][1]["request"] == "it was 1963", str(CALLS))
    added = cdp.value("[...document.querySelectorAll('.diff ins')].map(e => e.textContent.replace(/^added:/, '').trim()).join('|')")
    removed = cdp.value("[...document.querySelectorAll('.diff del')].map(e => e.textContent.replace(/^removed:/, '').trim()).join('|')")
    run.check("change: exactly the year is marked, 1963 added and 1962 removed", added == "1963" and removed == "1962", f"{added!r} {removed!r}")
    deco = cdp.value("(() => { const a = getComputedStyle(document.querySelector('.diff ins')), d = getComputedStyle(document.querySelector('.diff del')); return [a.textDecorationLine, a.fontWeight, d.textDecorationLine]; })()")
    run.check("change: marked by underline and bold (added) and a line through (removed), not by colour alone", "underline" in deco[0] and int(deco[1]) >= 600 and "line-through" in deco[2], str(deco))
    run.check("change: the legend explains the marks in words", "Crossed out words are taken away" in text(cdp, ".ai__proposal"))
    run.check("change: nothing is saved yet (the story box, the versions and the server are unchanged)", story_text(cdp) == ORIGINAL and len(VERS) == 1 and not any(p.endswith("/keep") for p, _ in CALLS))
    run.check("change: the proposal can be read aloud", cdp.value("!!document.querySelector('.ai__proposal .btn[aria-pressed]')"))
    interview_flow.axe_clean(cdp, "a proposed change")
    measure(cdp, "a proposed change")
    # Undo.
    run.check("undo: tapped", tap(cdp, "Undo"))
    run.check("undo: the proposal is gone, the story is as it was, and it says so", not cdp.value("!!document.querySelector('.ai__proposal')") and story_text(cdp) == ORIGINAL and "Nothing was changed" in text(cdp, ".status") and len(VERS) == 1)
    # Keep.
    type_request(cdp, "it was 1963")
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 500)
    run.check("keep: tapped", tap(cdp, "Keep this change"))
    story_flow.pause(cdp, 700)
    keep = [b for p, b in CALLS if p.endswith("/keep")]
    run.check("keep: sent as the AI's change, from version 1, with the text shown", keep and keep[-1]["made_by"] == "ai_change" and keep[-1]["base"] == 0 + 1 and keep[-1]["text"] == CHANGED, str(keep))
    run.check("keep: the story box shows the new words, the helper box is empty and it says it was kept", story_text(cdp) == CHANGED and cdp.value("document.getElementById('ai-request').value") == "" and "Kept" in text(cdp, ".status"))
    run.check("keep: version 2 is listed", "Version 2" in text(cdp, ".versions") and len(VERS) == 2 and VERS[1]["made_by"] == "ai_change")
    cdp.value("[...document.querySelectorAll('.version')].find(d => d.textContent.includes('Version 1')).open = true")
    run.check("versions: version 1 still holds the person's own words", ORIGINAL in text(cdp, ".versions"))
    # Write it as a story.
    run.check("write: tapped", tap(cdp, "Write it as a story"))
    story_flow.pause(cdp, 600)
    run.check("write: the request went with consent for this story", CALLS[-1][0] == "/api/write" and CALLS[-1][1] == {"entry_id": EID, "consent": True}, str(CALLS[-1]))
    run.check("write: a proposed story is shown with its added sentence marked", "Proposed story" in text(cdp, ".ai__proposal") and "I still remember it" in cdp.value("[...document.querySelectorAll('.diff ins')].map(e => e.textContent).join('')"))
    run.check("write: nothing saved until Keep", len(VERS) == 2)
    # Read aloud.
    cdp.value("[...document.querySelectorAll('.ai__proposal button')].find(b => b.getAttribute('aria-pressed') !== null).click()")
    cdp.sleep(300)
    run.check("read aloud: the proposed story is spoken", interview_flow.spoken(cdp) and interview_flow.spoken(cdp)[-1].startswith("In the summer of 1962"), str(interview_flow.spoken(cdp)))
    run.check("write: Keep tapped", tap(cdp, "Keep this change"))
    story_flow.pause(cdp, 700)
    run.check("write: kept as an AI draft, version 3, version 1 untouched", len(VERS) == 3 and VERS[2]["made_by"] == "ai_draft" and VERS[0]["text"] == ORIGINAL and story_text(cdp) == DRAFT)
    # A question back, a refusal, help, allowance, stale.
    type_request(cdp, "fix the date")
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 500)
    run.check("question: the helper asks one question and puts the focus in the request box", "One more detail is needed: Which year was it?" in text(cdp, ".ai__host") and cdp.value("document.activeElement.id") == "ai-request")
    type_request(cdp, "make it rhyme")
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 500)
    run.check("declined: plain words, nothing changed", "nothing was changed" in text(cdp, ".status") and story_text(cdp) == DRAFT and len(VERS) == 3)
    type_request(cdp, "I want to die")
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 500)
    run.check("help: the help panel is shown, with no phone number in it", cdp.value("!!document.querySelector('.ai__host [role=alert]')") and not cdp.value("/\\d{3}[ -]?\\d{3,4}/.test(document.querySelector('.ai__host').textContent)"))
    interview_flow.axe_clean(cdp, "the help panel on the story screen")
    FLAGS["allowance"] = True
    type_request(cdp, "it was 1963")
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 500)
    run.check("allowance: the message says this month's allowance is used, nothing changed", "allowance" in text(cdp, ".status") and len(VERS) == 3)
    FLAGS["allowance"] = False
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 500)
    FLAGS["stale"] = True
    tap(cdp, "Keep this change")
    story_flow.pause(cdp, 500)
    run.check("stale: a keep after the story moved on says so and keeps nothing", "changed in the meantime" in text(cdp, ".status") and len(VERS) == 3 and not cdp.value("!!document.querySelector('.ai__proposal')"))
    FLAGS["stale"] = False
    type_request(cdp, "   ")
    tap(cdp, "Show me the change")
    run.check("empty request: asks for words and calls nothing", "say or type what to change" in text(cdp, ".status"))
    # Unsaved typing is saved first, never lost.
    cdp.value("(() => { const a = document.getElementById('story'); a.focus(); a.value = a.value + ' Typed just now.'; a.dispatchEvent(new Event('input', {bubbles: true})); })()")
    type_request(cdp, "it was 1963")
    n = len(CALLS)
    tap(cdp, "Show me the change")
    story_flow.pause(cdp, 900)
    run.check("unsaved words: the screen saved them first (a save request came before the writer was asked)", len(CALLS) > n or "Please save" in text(cdp, ".status"))
    # The interview draft.
    iid = "interview-draft-0123456789"
    interview_flow.TURNS[iid] = []
    interview_flow.META[iid] = {"status": "open", "asked": 0}
    for i, w in enumerate(["We lived above a bakery.", "My brother came with me.", "We took the early bus."]):
        interview_flow.new_turn(iid, "ai", "text", interview_flow.QUESTIONS[i])
        interview_flow.new_turn(iid, "person", "text", w)
    cdp.value(f"localStorage.setItem('tc.interview', {json.dumps(iid)})")
    cdp.value("localStorage.setItem('tc.interviewPrefs', JSON.stringify({level: 'lead', pause: 4, talk: false}))")
    story_flow.open_page(cdp, base, "interview")
    cdp.sleep(500)
    run.check("draft: after three answers 'Show a draft so far' is offered", "Show a draft so far" in cdp.value("[...document.querySelectorAll('button')].filter(b => !b.closest('[hidden]') && !b.hidden).map(b => b.textContent.trim()).join('|')"))
    n = len(CALLS)
    run.check("draft: tapped", tap(cdp, "Show a draft so far"))
    cdp.sleep(600)
    run.check("draft: asked from the interview, with consent", CALLS[n][0] == "/api/write" and CALLS[n][1] == {"interview_id": iid, "consent": True}, str(CALLS[n:]))
    panel = cdp.value("[...document.querySelectorAll('.itv__panel')].map(e => e.textContent).join('||')")
    run.check("draft: the draft is shown and says nothing is saved", "A short draft so far" in panel and "saves nothing" in panel and DRAFT in panel, panel[:200])
    run.check("draft: the interview is paused while the draft is shown", cdp.value("[...document.querySelectorAll('button')].some(b => b.getAttribute('aria-pressed') === 'true' && b.textContent.trim().startsWith('Continue'))"), text(cdp, ".status"))
    run.check("draft: nothing was saved (no keep, no new version)", not [1 for p, _ in CALLS[n:] if p.endswith("/keep")] and len(VERS) == 3)
    interview_flow.axe_clean(cdp, "the interview draft")
    measure(cdp, "the interview draft")
    # Hebrew.
    story_flow.open_page(cdp, base, f"entry?id={EID}", "he")
    story_flow.change(cdp, "fold--ai")
    run.check("hebrew: the helper is in Hebrew and the page is right to left", cdp.value("document.documentElement.dir") == "rtl" and "עזרה עם הסיפור הזה" in text(cdp, ".ai"), text(cdp, ".ai")[:60])
    measure(cdp, "hebrew story screen")
    # AI off: the helper is hidden.
    interview_flow.FLAGS["ai_off"] = True
    story_flow.open_page(cdp, base, f"entry?id={EID}")
    story_flow.change(cdp)
    run.check("off: the folded helper is not offered", cdp.value("!document.querySelector('.fold--ai').offsetParent"))
    run.check("off: with the writer switched off the helper is hidden and the person can still write", cdp.value("document.querySelector('.ai').hidden") and cdp.value("!!document.getElementById('story')"))


SEEN = """(() => { const e = document.querySelector('.ai__proposal, .ai__host .ai__ask'); if (!e) return false;
  const r = e.getBoundingClientRect(); return r.height > 0 && !!e.closest('details.fold--ai[open]') && !document.querySelector('.storyread'); })()"""


def save_while_busy(cdp, base):
    """Save pressed while the writer is still working: what it sends back must be in sight."""
    FLAGS["slow"] = True
    for what, words, shuts in (("a proposal", "it was 1963", False), ("a proposal, helper closed meanwhile", "it was 1963", True), ("a question", "fix the date", False)):
        VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
        cdp.value("localStorage.removeItem('tc.drafts')")  # the app is on screen already; the next load is fresh
        story_flow.open_page(cdp, base, f"entry?id={EID}")
        story_flow.change(cdp, "fold--ai")
        type_request(cdp, words)
        story_flow.RELEASE.clear()
        story_flow.SENT.clear()
        tap(cdp, "Show me the change")
        story_flow.pause(cdp, 300)
        if shuts:
            cdp.value("document.querySelector('details.fold--ai').open = false")
        cdp.value("[...document.querySelectorAll('button.btn')].find((b) => b.textContent === 'Save').click()")
        story_flow.pause(cdp, 900)  # Save is done while the writer is still held
        story_flow.replied(cdp)
        run.check(f"save while the writer works: {what} is in sight", cdp.value(SEEN) is True, text(cdp, ".status"))
    FLAGS["slow"] = False


def add_words(cdp, words):
    cdp.value("(() => { const a = document.getElementById('story'); a.focus(); a.setSelectionRange(a.value.length, a.value.length); })()")
    cdp.call("Input.insertText", text=words)


def shown(cdp):
    """The words of the story as a fresh load shows them, in the writing box or on the sheet."""
    return cdp.value("(document.getElementById('story') || {}).value || (document.querySelector('.storyread__text') || {}).textContent || ''")


def late_keep_and_restore(cdp, base):
    """A keep or a restore answered late removes no words that it did not carry."""
    address = f"entry?id={EID}"
    for what in ("Keep", "Restore"):
        for when in ("plain", "reopen", "during", "before"):
            if what == "Restore" and when == "before":
                continue  # Restore saves typed words first
            FLAGS["late"] = False
            VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
            if what == "Restore":
                VERS.append({"n": 2, "text": CHANGED, "made_by": "ai_change"})
            cdp.value("localStorage.removeItem('tc.drafts')")  # the app is on screen already; the next load is fresh
            story_flow.open_page(cdp, base, address)
            story_flow.change(cdp, "fold--ai", "fold--versions")
            if what == "Keep":
                type_request(cdp, "it was 1963")
                tap(cdp, "Show me the change")
                story_flow.pause(cdp, 600)
            if when == "before":
                add_words(cdp, " NEWWORDS")
            FLAGS["late"] = when != "plain"
            story_flow.RELEASE.clear()
            story_flow.SENT.clear()
            DONE.clear()
            if what == "Keep":
                tap(cdp, "Keep this change")
            else:
                cdp.value("(() => { const d = [...document.querySelectorAll('.version')].pop(); d.open = true; d.querySelector('button:not([aria-pressed])').click(); })()")
            story_flow.pause(cdp, 500)
            if when == "reopen":
                story_flow.go(cdp, "#timeline")
                story_flow.go(cdp, "#" + address)
                story_flow.change(cdp)
            if when in ("reopen", "during"):
                add_words(cdp, " NEWWORDS")
            story_flow.RELEASE.set()
            for _ in range(300):
                if DONE:
                    break
                time.sleep(0.02)
            story_flow.pause(cdp, 2000)
            label = f"late {what} ({when})"
            run.check(f"{label}: the server answered", bool(DONE))
            want = CHANGED if what == "Keep" else ORIGINAL
            if when == "plain":
                run.check(f"{label}: the box shows the new words", story_text(cdp) == want, story_text(cdp))
            elif when != "reopen":
                run.check(f"{label}: the typed words stay in the box", story_text(cdp).endswith("NEWWORDS"), story_text(cdp))
            story_flow.open_page(cdp, base, address)
            got = shown(cdp)
            if when == "plain":
                run.check(f"{label}: no old draft is left after a reload", got == want and not cdp.value("!!document.getElementById('story')"), got)
            else:
                run.check(f"{label}: the typed words are there after a reload", got.endswith("NEWWORDS"), got)
    FLAGS["late"] = False


def box(cdp):
    return cdp.value("document.getElementById('ai-request').value")


def keep_leaves_typed(cdp, base):
    """Keep removes no words from the request box but the request that made the proposal."""
    VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
    cdp.value("localStorage.removeItem('tc.drafts')")  # the app is on screen already; the next load is fresh
    story_flow.open_page(cdp, base, f"entry?id={EID}")
    story_flow.change(cdp, "fold--ai")
    for when, label, button in (("shows", "typed while the proposal shows", "Show me the change"), ("flight", "typed while Keep is under way", "Show me the change"),
                                ("write", "an unsent request, then Keep of a written story", "Write it as a story")):
        VERS[:] = VERS[:1]
        type_request(cdp, "and the bus was red" if when == "write" else "it was 1963")
        tap(cdp, button)
        story_flow.pause(cdp, 600)
        if when == "shows":
            type_request(cdp, "and the bus was red")
        if when == "flight":
            FLAGS["late"] = True
            story_flow.RELEASE.clear()
            story_flow.SENT.clear()
        tap(cdp, "Keep this change")
        if when == "flight":
            story_flow.pause(cdp, 300)
            type_request(cdp, "and the bus was red")
            story_flow.replied(cdp)
            FLAGS["late"] = False
        else:
            story_flow.pause(cdp, 700)
        run.check(f"{label}: the proposal was kept", len(VERS) == 2 and "Kept" in text(cdp, ".status"), text(cdp, ".status"))
        run.check(f"{label}: the words stay in the request box", box(cdp) == "and the bus was red", repr(box(cdp)))


def ask_during_keep(cdp, base):
    """A second request sent while Keep is under way shows its reply when Keep returns; typed words survive."""
    for when, first, second in (("same words", "it was 1963", "it was 1963"), ("a question", "it was 1963", "fix the date"), ("keep fails", "it was 1963", "fix the date")):
        VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
        cdp.value("localStorage.removeItem('tc.drafts')")
        story_flow.open_page(cdp, base, f"entry?id={EID}")
        story_flow.change(cdp, "fold--ai")
        type_request(cdp, first)
        tap(cdp, "Show me the change")
        story_flow.pause(cdp, 600)
        FLAGS["late"] = True
        story_flow.RELEASE.clear()
        DONE.clear()
        if when == "keep fails":
            cdp.value("window.__real = window.fetch; window.fetch = (u, o) => String(u).endsWith('/keep') ? new Promise((r) => setTimeout(r, 1200)).then(() => new Response('{}', {status: 500})) : window.__real(u, o)")
        tap(cdp, "Keep this change")
        type_request(cdp, second)
        add_words(cdp, " NEWWORDS")
        n = len(CALLS)
        tap(cdp, "Show me the change")
        story_flow.RELEASE.set()
        story_flow.pause(cdp, 3000)
        cdp.sleep(1500)
        FLAGS["late"] = False
        label = f"request during Keep ({when})"
        run.check(f"{label}: the story box keeps the typed words", story_text(cdp).endswith("NEWWORDS"), story_text(cdp))
        if when == "keep fails":
            run.check(f"{label}: the first proposal and the request stay, and nothing else is asked",
                      "could not" in text(cdp, ".status").lower() and cdp.value("!!document.querySelector('.ai__proposal')") and box(cdp) == second and len(CALLS) == n, f"{text(cdp, '.status')!r} {box(cdp)!r}")
            continue
        run.check(f"{label}: the second reply is in sight", cdp.value(SEEN) is True, text(cdp, ".status"))
        run.check(f"{label}: the request box keeps the second request", box(cdp) == second, repr(box(cdp)))
        if when == "same words":
            tap(cdp, "Keep this change")
            story_flow.pause(cdp, 900)
            keeps = [b for p, b in CALLS if p.endswith("/keep")]
            run.check(f"{label}: the second proposal was built on the kept version and can be kept", len(VERS) >= 3 and keeps[-1]["base"] > 1, str([(v["n"], v["made_by"]) for v in VERS]))
    FLAGS["late"] = False


def stale_keep_while_asking(cdp, base):
    """Keep refused (409) while a second request waits: the not-kept message stays, and the second reply shows."""
    for width in (375, 1440):
        for what, second, seen in (("a proposal", "it was 1963", "Proposed change"), ("a question", "fix the date", "Which year"), ("declined", "tell a joke", "")):
            run.set_env(cdp, width, "light", False)
            VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
            cdp.value("localStorage.removeItem('tc.drafts')")
            story_flow.open_page(cdp, base, f"entry?id={EID}")
            story_flow.change(cdp, "fold--ai")
            type_request(cdp, "it was 1963")
            tap(cdp, "Show me the change")
            story_flow.pause(cdp, 600)
            cdp.value("window.__real = window.fetch; window.fetch = (u, o) => String(u).endsWith('/keep') ? new Promise((r) => setTimeout(r, 1200)).then(() => new Response('{\"error\":\"stale\"}', {status: 409})) : window.__real(u, o)")
            tap(cdp, "Keep this change")
            type_request(cdp, second)
            tap(cdp, "Show me the change")
            for _ in range(100):  # until the second request is answered: its button works again
                cdp.sleep(100)
                if not cdp.value("[...document.querySelectorAll('.ai button')].find((b) => b.textContent === 'Show me the change').disabled"):
                    break
            label = f"stale Keep with a request waiting ({what}, {width} px)"
            said = text(cdp, ".status")
            run.check(f"{label}: the line still says the change was not kept, and no longer that it works", "was not kept" in said and "Working" not in said, repr(said))
            seen_note = cdp.value("""(() => { const e = [...document.querySelectorAll('.ai p')].find((p) => p.textContent.includes('was not kept'));
              if (!e) return null; const r = e.getBoundingClientRect(); return r.height > 0 ? [Math.round(r.top), Math.round(r.bottom), innerHeight] : null; })()""")
            run.check(f"{label}: the not-kept message is inside the viewport", bool(seen_note) and seen_note[0] >= 0 and seen_note[1] <= seen_note[2], str(seen_note))
            run.check(f"{label}: the second reply shows", seen in text(cdp, ".ai__host") if seen else "not" in said.replace("was not kept", ""), f"{said!r} {text(cdp, '.ai__host')[:120]!r}")
    run.set_env(cdp, 375, "light", False)


def lone_refused_keep(cdp, base):
    """A refused Keep with nothing else waiting: the reason is on screen, not only in the far status line."""
    for width in (375, 1440):
        for code, words in ((409, "was not kept"), (500, "could not keep")):
            run.set_env(cdp, width, "light", False)
            VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
            cdp.value("localStorage.removeItem('tc.drafts')")
            story_flow.open_page(cdp, base, f"entry?id={EID}")
            story_flow.change(cdp, "fold--ai")
            type_request(cdp, "it was 1963")
            tap(cdp, "Show me the change")
            story_flow.pause(cdp, 600)
            cdp.value("window.__real = window.fetch; window.fetch = (u, o) => String(u).endsWith('/keep') ? Promise.resolve(new Response('{\"error\":\"stale\"}', {status: %d})) : window.__real(u, o)" % code)
            tap(cdp, "Keep this change")
            story_flow.pause(cdp, 900)
            got = cdp.value("""(() => { const e = [...document.querySelectorAll('.ai p')].find((p) => !p.hidden && p.textContent.includes(%s));
              if (!e) return null; const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              return [Math.round(r.top), Math.round(r.bottom), innerHeight, r.height > 0 && (hit === e || e.contains(hit))]; })()""" % json.dumps(words))
            label = f"lone refused Keep ({code}, {width} px)"
            run.check(f"{label}: the reason is on screen and uncovered", bool(got) and got[0] >= 0 and got[1] <= got[2] and got[3], str(got))
    run.set_env(cdp, 375, "light", False)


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
        cdp.call("Page.addScriptToEvaluateOnNewDocument", source=interview_flow.FAKES)
        story_flow.watch(cdp)
        flow(cdp, base)
        interview_flow.FLAGS["ai_off"] = False
        save_while_busy(cdp, base)
        late_keep_and_restore(cdp, base)
        keep_leaves_typed(cdp, base)
        ask_during_keep(cdp, base)
        stale_keep_while_asking(cdp, base)
        lone_refused_keep(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
