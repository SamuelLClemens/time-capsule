#!/usr/bin/env python3
"""Points-to-confirm and interview-notes flow test (slice 11, part 2) at 375 px in headless Chrome.

Against a stateful local stub (invented data, 127.0.0.1 only) that plays the server with scripted points and notes (the
real checks have their own unit tests in scripts/test_suggestions.mjs), signed in, English, day, it proves:
  - consent: before a tap the page asks for no points; the tap sends the story id with consent;
  - the points come ONE at a time with answers to tap and a Skip; the other story a point mentions is a plain link
    named by its date; each question can be read aloud;
  - nothing changes until a tap: showing a point leaves the story and the versions alone; Skip and "as written" change
    nothing; a tapped change makes a NEW version and the story box shows it; the first version stays;
  - a stale answer, "nothing to check", the help panel, and the allowance each show plain words;
  - after an interview ends, a short note is made, shown with a speaker and a Delete; Delete shows Undo (no confirm
    dialog, no time limit); Undo puts the note back; with the note kept the interview start panel lists it;
  - the consent text says a short note is kept; with no note the end panel still saves the story;
  - axe finds no violation; 0 px sideways scroll and no tap target under 64 px; Hebrew is right to left.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/points_flow.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import interview_flow  # noqa: E402
import run  # noqa: E402
import story_ai_flow  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

EID = story_ai_flow.EID
OTHER = "story-other-0123456789abcd"
POINTS = []      # {"id", "kind", "question", "choices", "cites", "status", "changes"}
NOTES = {}       # interview id -> {"created_at", "summary", "deleted"}
SEEN = []        # (method, path, body)
FLAGS = {"stale": False, "reply": "points", "note": "saved"}
NOTE = "You talked about the bakery, your brother and the early bus."


class Flow(story_ai_flow.Flow):
    """The story stub, plus points and notes."""

    def api(self, path):
        base = path.split("?")[0]
        if run.STATE["signed_in"] and (base.startswith("/api/suggestions") or base == "/api/summaries" or base.endswith("/summary")):
            body = {}
            if self.command in ("POST", "PUT"):
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}")
            SEEN.append((self.command, base, body))
            return self.points(base, body)
        return super().api(path)

    def points(self, path, body):
        if path == "/api/suggestions" and self.command == "GET":
            left = [p for p in POINTS if p["status"] == "open"]
            if not left:
                return self.send(200, {"point": None})
            p = left[0]
            return self.send(200, {"point": {"id": p["id"], "kind": p["kind"], "question": p["question"], "choices": p["choices"], "cites": p["cites"], "remaining": len(left)}})
        if path == "/api/suggestions" and self.command == "POST":
            if body.get("consent") is not True:
                return self.send(400, {"error": "consent_required"})
            if FLAGS["reply"] == "allowance":
                return self.send(429, {"error": "allowance"})
            if FLAGS["reply"] in ("none", "help"):
                return self.send(200, {"kind": FLAGS["reply"]})
            return self.send(200, {"kind": "points", "count": len([p for p in POINTS if p["status"] == "open"])})
        if path.startswith("/api/suggestions/"):
            pid = path.rsplit("/", 1)[1]
            p = next((q for q in POINTS if q["id"] == pid), None)
            if not p or p["status"] != "open":
                return self.send(409, {"error": "stale"})
            if FLAGS["stale"]:
                p["status"] = "skipped"
                return self.send(409, {"error": "stale"})
            choice = body.get("choice")
            if choice == "skip":
                p["status"] = "skipped"
                return self.send(200, {"changed": False, "text": story_ai_flow.VERS[-1]["text"]})
            p["status"] = "yes"
            change = p["changes"].get(str(choice))
            if change:
                text = story_ai_flow.VERS[-1]["text"].replace(change[0], change[1])
                story_ai_flow.VERS.append({"n": story_ai_flow.VERS[-1]["n"] + 1, "text": text, "made_by": "suggestion"})
                return self.send(200, {"changed": True, "text": text})
            return self.send(200, {"changed": False, "text": story_ai_flow.VERS[-1]["text"]})
        if path == "/api/summaries":
            return self.send(200, {"summaries": [{"id": k, "created_at": v["created_at"], "summary": v["summary"]} for k, v in NOTES.items() if not v["deleted"]]})
        iid = path.split("/")[3]
        if self.command == "POST":
            if body.get("consent") is not True:
                return self.send(400, {"error": "consent_required"})
            if FLAGS["note"] != "saved":
                return self.send(503, {"error": "ai_off"})
            NOTES[iid] = {"created_at": 1_800_000_000, "summary": NOTE, "deleted": False}
            return self.send(200, {"kind": "saved", "summary": NOTE})
        if self.command == "DELETE":
            NOTES[iid]["deleted"] = True
            return self.send(200, {"ok": True})
        if self.command == "PUT":
            NOTES[iid].update(deleted=False, summary=body["summary"])
            return self.send(200, {"ok": True})
        return self.send(404, {"error": "unknown"})

    do_PUT = story_ai_flow.Flow.do_POST


def point(pid, kind, question, labels, cites, changes=None):
    return {"id": pid, "kind": kind, "question": question, "choices": [{"label": l, "changes": str(i) in (changes or {})} for i, l in enumerate(labels)], "cites": cites, "status": "open", "changes": changes or {}}


def text(cdp, sel):
    return interview_flow.text(cdp, sel)


def tap(cdp, label):
    return interview_flow.btn(cdp, label)


def measure(cdp, label):
    m = cdp.value(run.MEASURE)
    run.check(f"{label}: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])


def story_box(cdp):
    return cdp.value("document.getElementById('story').value")


def posts(path_start):
    return [(m, p, b) for m, p, b in SEEN if m == "POST" and p.startswith(path_start)]


def flow(cdp, base):
    """The whole flow."""
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    ORIGINAL = story_ai_flow.ORIGINAL
    story_ai_flow.VERS[:] = [{"n": 1, "text": ORIGINAL, "made_by": "person"}]
    POINTS[:] = [
        point("pt1", "date", "Your other story says 1963. Was it 1962 or 1963?", ["1962, as written", "1963"], [{"id": OTHER, "occurred_at": "1963"}], {"1": ("1962", "1963")}),
        point("pt2", "detail", "Where was the sea?", [], []),
        point("pt3", "name", "Is the neighbour Marta in both stories?", ["Yes, as written"], [{"id": OTHER, "occurred_at": "1963"}]),
    ]
    for p in POINTS:
        p["status"] = "hold"   # hidden until the person asks
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    story_flow.open_page(cdp, base, f"entry?id={EID}")
    story_flow.change(cdp, "fold--ai", "fold--versions")
    run.check("points: the button is offered for a saved story", "Check a few points" in text(cdp, ".ai") and "Nothing changes unless you say yes" in text(cdp, ".ai"))
    run.check("consent: before a tap the page asks for no points", not posts("/api/suggestions"), str(SEEN))
    interview_flow.axe_clean(cdp, "the story screen with the points button")
    measure(cdp, "story screen with the points button")
    # Ask: the first point, one at a time.
    for p in POINTS:
        p["status"] = "open"
    run.check("points: tapped", tap(cdp, "Check a few points"))
    cdp.sleep(700)
    ask = posts("/api/suggestions")
    run.check("points: the request went with consent and the story id", ask and ask[-1][2] == {"entry_id": EID, "consent": True}, str(ask))
    run.check("points: one question is shown, with the number left, and no other", "Your other story says 1963" in text(cdp, ".ai__proposal") and "(3)" in text(cdp, ".ai__proposal h3") and "Where was the sea" not in text(cdp, ".ai__host"))
    buttons = cdp.value("[...document.querySelectorAll('.ai__host .ai__proposal button')].map(b => b.textContent.trim()).filter(Boolean).join('|')")
    run.check("points: the answers to tap and a Skip are buttons", "1962, as written" in buttons and "1963" in buttons and "Skip this point" in buttons, buttons)
    run.check("points: the other story is a plain link named by its date", cdp.value("(() => { const a = document.querySelector('.ai__proposal a'); return !!a && a.textContent === '1963' && a.getAttribute('href') === '#entry?id=' + " + json.dumps(OTHER) + "; })()"))
    run.check("points: the question can be read aloud", cdp.value("!!document.querySelector('.ai__proposal .btn[aria-pressed]')"))
    run.check("points: showing a point changes nothing (story box, versions, server)", story_box(cdp) == ORIGINAL and len(story_ai_flow.VERS) == 1 and not posts("/api/suggestions/"))
    interview_flow.axe_clean(cdp, "a point to confirm")
    measure(cdp, "a point to confirm")
    # A change: 1963.
    run.check("answer: 1963 tapped", tap(cdp, "1963"))
    cdp.sleep(800)
    given = posts("/api/suggestions/pt1")
    run.check("answer: sent as the tapped choice, nothing else", given and given[-1][2] == {"choice": 1}, str(given))
    run.check("answer: the story box shows the new year and version 2 is listed (made by a suggestion)", story_box(cdp) == ORIGINAL.replace("1962", "1963") and len(story_ai_flow.VERS) == 2 and story_ai_flow.VERS[1]["made_by"] == "suggestion" and "Version 2" in text(cdp, ".versions"))
    run.check("answer: it says it is a new version and the earlier one is still there", "new version" in text(cdp, ".status") and story_ai_flow.VERS[0]["text"] == ORIGINAL)
    run.check("answer: the next point is shown (a detail: I will add it myself, and Skip)", "Where was the sea" in text(cdp, ".ai__proposal") and "(2)" in text(cdp, ".ai__proposal h3") and "I will add it myself" in text(cdp, ".ai__proposal"))
    # Skip changes nothing.
    run.check("skip: tapped", tap(cdp, "Skip this point"))
    cdp.sleep(700)
    run.check("skip: nothing changed, it says so, and the last point is next", "Skipped" in text(cdp, ".status") and len(story_ai_flow.VERS) == 2 and "Is the neighbour Marta" in text(cdp, ".ai__proposal"))
    # "As written" records a yes and changes nothing; then the end.
    run.check("as written: tapped", tap(cdp, "Yes, as written"))
    cdp.sleep(700)
    run.check("as written: nothing changed, and the last point ends with plain words", len(story_ai_flow.VERS) == 2 and "last point" in text(cdp, ".status") and not cdp.value("!!document.querySelector('.ai__proposal')"))
    # Stale.
    POINTS[:] = [point("pt4", "date", "Was it 1962 or 1963?", ["1963"], [{"id": OTHER, "occurred_at": "1963"}], {"0": ("1962", "1963")}), point("pt5", "detail", "Where was the sea?", [], [])]
    FLAGS["stale"] = True
    story_flow.open_page(cdp, base, f"entry?id={EID}")
    cdp.sleep(600)
    run.check("resume: the story with an open point opens at the writing screen, its helper unfolded", cdp.value("!!document.getElementById('story') && document.querySelector('.fold--ai').open && !document.querySelector('.storyread')"))
    run.check("resume: a point left open from an earlier visit is shown again, with no new request for points", "Was it 1962 or 1963" in text(cdp, ".ai__proposal") and not [1 for m, p, b in SEEN if m == "POST" and p == "/api/suggestions" and b.get("entry_id") == EID][1:])
    tap(cdp, "1963")
    cdp.sleep(700)
    FLAGS["stale"] = False
    run.check("stale: an answer after the story moved on says so, changes nothing and shows the next point", "changed in the meantime" in text(cdp, ".status") and len(story_ai_flow.VERS) == 2 and "Where was the sea" in text(cdp, ".ai__proposal"))
    tap(cdp, "I will add it myself")
    cdp.sleep(600)
    run.check("add myself: the focus goes to the story box and nothing was changed", cdp.value("document.activeElement.id") == "story" and len(story_ai_flow.VERS) == 2)
    # Nothing to check, help, allowance.
    FLAGS["reply"] = "none"
    tap(cdp, "Check a few points")
    cdp.sleep(600)
    run.check("none: 'Nothing to check' in plain words", "Nothing to check" in text(cdp, ".status"))
    FLAGS["reply"] = "help"
    tap(cdp, "Check a few points")
    cdp.sleep(600)
    run.check("help: the help panel is shown, with no phone number in it", cdp.value("!!document.querySelector('.ai__host [role=alert]')") and not cdp.value("/\\d{3}[ -]?\\d{3,4}/.test(document.querySelector('.ai__host').textContent)"))
    interview_flow.axe_clean(cdp, "the help panel after asking for points")
    FLAGS["reply"] = "allowance"
    tap(cdp, "Check a few points")
    cdp.sleep(600)
    run.check("allowance: plain words, nothing changed", "allowance" in text(cdp, ".status") and len(story_ai_flow.VERS) == 2)
    FLAGS["reply"] = "points"

    # ---- Interview notes ----
    NOTES.clear()
    NOTES["earlier-0123456789abcdef"] = {"created_at": 1_800_000_000, "summary": "You talked about the farm and the goats.", "deleted": False}
    cdp.value("localStorage.removeItem('tc.interview')")
    story_flow.open_page(cdp, base, "interview")
    cdp.sleep(700)
    run.check("start: the consent says a short note is kept, and that every note can be read and deleted", "keeps a short note" in text(cdp, ".itv__panel") and "read and delete every note" in cdp.value("document.body.textContent"))
    run.check("start: earlier notes are listed with a speaker and a Delete", "What I remember from earlier talks" in cdp.value("document.body.textContent") and "You talked about the farm" in cdp.value("document.body.textContent") and cdp.value("!!document.querySelector('.itv__answer .btn[aria-pressed]')") and "Delete this note" in cdp.value("document.body.textContent"))
    interview_flow.axe_clean(cdp, "the start panel with notes")
    measure(cdp, "the start panel with notes")
    SEEN.clear()
    run.check("delete: tapped", tap(cdp, "Delete this note"))
    cdp.sleep(500)
    run.check("delete: asked once for this interview, no confirm dialog, and Undo is offered", [m for m, p, b in SEEN] == ["DELETE"] and "Undo" in text(cdp, ".itv__answer") and NOTES["earlier-0123456789abcdef"]["deleted"] is True)
    run.check("delete: it says the note will not be used again", "will not be used again" in text(cdp, ".itv__answer"))
    run.check("undo: tapped", tap(cdp, "Undo"))
    cdp.sleep(500)
    put = [b for m, p, b in SEEN if m == "PUT"]
    run.check("undo: the note comes back, with its own words", put and put[0] == {"summary": "You talked about the farm and the goats."} and "You talked about the farm" in text(cdp, ".itv__answer") and NOTES["earlier-0123456789abcdef"]["deleted"] is False, str(put))
    # The end of an interview makes a note.
    iid = "interview-note-0123456789"
    interview_flow.TURNS[iid] = []
    interview_flow.META[iid] = {"status": "open", "asked": 0}
    for i, w in enumerate(["We lived above a bakery.", "My brother came with me.", "We took the early bus."]):
        interview_flow.new_turn(iid, "ai", "text", interview_flow.QUESTIONS[i])
        interview_flow.new_turn(iid, "person", "text", w)
    cdp.value(f"localStorage.setItem('tc.interview', {json.dumps(iid)})")
    cdp.value("localStorage.setItem('tc.interviewPrefs', JSON.stringify({level: 'lead', pause: 4, talk: false}))")
    story_flow.open_page(cdp, base, "interview")
    cdp.sleep(500)
    SEEN.clear()
    run.check("end: Stop tapped", tap(cdp, "Stop"))
    cdp.sleep(1200)
    made = posts(f"/api/interviews/{iid}/summary")
    run.check("end: after the end one request made the note, with consent", len(made) == 1 and made[0][2] == {"consent": True}, str(SEEN))
    run.check("end: the answers and the save button are there, and the short note is shown below them", "Save my answers as a story" in text(cdp, ".itv__area") and "A short note for next time" in text(cdp, "#itv-note") and NOTE in text(cdp, "#itv-note"))
    run.check("end: the note can be read aloud and deleted", cdp.value("!!document.querySelector('#itv-note .btn[aria-pressed]')") and "Delete this note" in text(cdp, "#itv-note"))
    interview_flow.axe_clean(cdp, "the end panel with the note")
    measure(cdp, "the end panel with the note")
    run.check("end: Delete then Undo on this note", tap(cdp, "Delete this note") and (cdp.sleep(400) or True) and NOTES[iid]["deleted"] and tap(cdp, "Undo") and (cdp.sleep(400) or True) and not NOTES[iid]["deleted"])
    # AI off: no note, the story can still be saved.
    FLAGS["note"] = "off"
    iid2 = "interview-nonote-0123456789"
    interview_flow.TURNS[iid2] = []
    interview_flow.META[iid2] = {"status": "open", "asked": 0}
    interview_flow.new_turn(iid2, "ai", "text", interview_flow.QUESTIONS[0])
    interview_flow.new_turn(iid2, "person", "text", "We lived above a bakery.")
    cdp.value(f"localStorage.setItem('tc.interview', {json.dumps(iid2)})")
    story_flow.open_page(cdp, base, "interview")
    cdp.sleep(500)
    tap(cdp, "Stop")
    cdp.sleep(1000)
    run.check("no note: when it cannot be made the end panel shows no note and the story can still be saved", "Save my answers as a story" in text(cdp, ".itv__area") and not text(cdp, "#itv-note"))
    # Hebrew.
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    NOTES["earlier-0123456789abcdef"]["deleted"] = False
    cdp.value("localStorage.removeItem('tc.interview')")
    cdp.call("Page.navigate", url=f"{base}/?lang=he#interview")
    run.wait_ready(cdp, base)
    cdp.sleep(700)
    run.check("hebrew: right to left, the notes list is in Hebrew", cdp.value("document.documentElement.dir") == "rtl" and "מה שאני זוכר משיחות קודמות" in cdp.value("document.body.textContent"))
    measure(cdp, "hebrew start panel with notes")
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang=he#entry?id={EID}")
    run.wait_ready(cdp, base)
    cdp.sleep(700)
    story_flow.change(cdp, "fold--ai")
    run.check("hebrew: the points button is in Hebrew", "בדוק כמה נקודות" in text(cdp, ".ai"), text(cdp, ".ai")[:80])
    measure(cdp, "hebrew story screen with points")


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
        flow(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
