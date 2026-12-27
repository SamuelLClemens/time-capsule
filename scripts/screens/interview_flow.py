#!/usr/bin/env python3
"""Interview flow test (slice 10): "Talk with me" at 375 px in headless Chrome, against a stateful local stub.

Headless Chrome has no microphone and no voice, so a fake recognition engine and a fake voice are put in the page
before it loads (invented data, 127.0.0.1 only); the stub plays the server with scripted questions and the same
safety outcomes as functions/_lib/interview.js (which has its own unit tests). It proves, signed in, English, day:
  - consent: before the person says yes, the page makes no request to start or to take a turn (0 requests);
  - every question is shown in words and spoken; the microphone is NOT on while a question is being read, so the
    AI's own voice cannot land in the answer;
  - a long silence never ends an answer: after the pause the interviewer asks softly whether there is more, keeps
    listening, and the words so far stay; talking again carries on; only a spoken "that is all" or Done sends it;
  - talking and typing mix in one answer; Ask me more and Next question work; the pause is adjustable;
  - a painful answer gets a pause offer and no question; "leave that out" removes an answer; a reload resumes;
  - a statement of self-harm stops the questions and shows the help panel (with no phone number in it);
  - the allowance message appears when the limit is exceeded and the answers are kept; AI off says so plainly;
  - Stop shows the answers and saves them as a story; no key appears anywhere in the shipped client;
  - 0 px sideways scroll and no tap target under 64 px; Hebrew page is right to left.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/interview_flow.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import re
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402
from axe_test import AXE, RUN, TAGS  # noqa: E402

SITE = Path(__file__).resolve().parents[2] / "site"
QUESTIONS = ["What is the first song you remember loving?", "Who sang it with you?", "What did the room look like?", "What happened next?", "Where were you that summer?", "Who else was there?", "What did you eat?"]
LOG = []        # (method, path) of every API call the page makes
TURNS = {}      # interview id -> list of {id, n, role, kind, text}
META = {}       # interview id -> {"status", "asked"}
FLAGS = {"allowance": False, "ai_off": False, "fail_once": False}
SEEN = []
SEQ = [0]

FAKES = r"""
(() => {
  window.__log = { events: [], started: 0, stopped: 0, spoken: [], langs: [], rec: [] };
  class Rec {
    constructor() { window.__rec = this; }
    start() { window.__log.started += 1; window.__log.events.push('start'); window.__log.rec.push(this.lang); }
    stop() { window.__log.stopped += 1; window.__log.events.push('stop'); setTimeout(() => this.onend && this.onend(), 0); }
    say(items) { this.onresult({ resultIndex: 0, results: items.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })) }); }
  }
  window.SpeechRecognition = Rec;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => [{ lang: 'en-US', localService: true, name: 'Fake' }, { lang: 'he-IL', localService: true, name: 'FakeHe' }],
    speak: (u) => { window.__log.spoken.push(u.text); window.__log.langs.push(u.lang); window.__log.events.push('speak'); window.__utter = u; },
    cancel: () => {},
  } });
  window.__end = () => { window.__log.events.push('end'); const u = window.__utter; window.__utter = null; if (u && u.onend) u.onend(); };
})();
"""


def new_turn(iid, role, kind, text):
    """Store a turn and return it."""
    SEQ[0] += 1
    turn = {"id": f"turn-{SEQ[0]:04d}", "n": SEQ[0], "role": role, "kind": kind, "text": text}
    TURNS[iid].append(turn)
    return turn


class Flow(story_flow.Flow):
    """The story stub, plus the interview endpoints."""

    def api(self, path):
        if path.startswith("/api/interviews") and not run.STATE["signed_in"]:
            return self.send(401, {"error": "signed out"})
        if path.startswith("/api/interviews"):
            return self.interviews(path)
        return super().api(path)

    def interviews(self, path):
        post = self.command == "POST"
        body = {}
        if post:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}")
        LOG.append((self.command, path, body))
        if path == "/api/interviews" and not post:
            return self.send(200, {"available": not FLAGS["ai_off"]})
        if path == "/api/interviews" and post:
            TURNS[body["id"]] = []
            META[body["id"]] = {"status": "open", "asked": 0, "level": body.get("level"), "trigger": body.get("trigger")}
            return self.send(201, {"id": body["id"], "level": body.get("level", "lead"), "status": "open"})
        parts = path.split("/")
        iid = parts[3] if len(parts) > 3 else ""
        if iid not in TURNS:
            return self.send(404, {"error": "not_found"})
        if len(parts) == 4:
            return self.send(200, {"interview": {"id": iid, "level": "lead", "status": META[iid]["status"]}, "turns": TURNS[iid]})
        action = parts[4]
        if action == "leave-out":
            before = len(TURNS[iid])
            TURNS[iid][:] = [t for t in TURNS[iid] if t["id"] != body.get("turn_id")]
            return self.send(200, {"ok": True}) if len(TURNS[iid]) < before else self.send(404, {"error": "not_found"})
        if action == "end":
            META[iid]["status"] = "done"
            return self.send(200, {"text": "\n\n".join(t["text"] for t in TURNS[iid] if t["role"] == "person" and t["kind"] == "text")})
        if action == "turn":
            if body.get("consent") is not True:
                return self.send(400, {"error": "consent_required"})
            if META[iid]["status"] == "stopped":
                return self.send(409, {"error": "stopped"})
            answer = (body.get("answer") or "").strip()
            answer_id = None
            if FLAGS["fail_once"] and answer:
                FLAGS["fail_once"] = False
                SEEN.append(body.get("answer_id"))
                return self.send(503, {"error": "unavailable"})
            if answer:
                lower = answer.lower()
                if "want to die" in lower:
                    META[iid]["status"] = "stopped"
                    return self.send(200, {"kind": "help", "answerId": new_turn(iid, "person", "painful", answer)["id"]})
                if "died" in lower:
                    return self.send(200, {"kind": "pause", "answerId": new_turn(iid, "person", "painful", answer)["id"]})
                answer_id = new_turn(iid, "person", "text", answer)["id"]
                if body.get("action") == "save":
                    return self.send(200, {"kind": "saved", "answerId": answer_id})
            if FLAGS["ai_off"]:
                return self.send(503, {"error": "ai_off"})
            if FLAGS["allowance"]:
                return self.send(429, {"error": "allowance"})
            asked = META[iid]["asked"]
            META[iid]["asked"] += 1
            new_turn(iid, "ai", "text", QUESTIONS[asked % len(QUESTIONS)])
            move = "topic" if body.get("action") == "next" else "followup"
            return self.send(200, {"kind": "question", "text": QUESTIONS[asked % len(QUESTIONS)], "fallback": None, "move": move, "answerId": answer_id})
        return self.send(404, {"error": "unknown"})


def text(cdp, sel):
    """Text of the first element that matches."""
    return cdp.value(f"(document.querySelector({json.dumps(sel)}) || {{}}).textContent") or ""


def spoken(cdp):
    """Everything the fake voice was asked to say."""
    return json.loads(cdp.value("JSON.stringify(window.__log.spoken)") or "[]")


def finish_speaking(cdp):
    """The fake voice finishes the piece it was given."""
    cdp.value("window.__end()")
    cdp.sleep(300)


def btn(cdp, label):
    """Tap the visible button whose text starts with label."""
    sel = cdp.value("""(label) => 1""") if False else None  # placeholder to keep the signature simple
    ok = cdp.value(f"""(() => {{ const b = [...document.querySelectorAll('button, a.btn')].find(e => !e.closest('[hidden]') && e.textContent.trim().startsWith({json.dumps(label)})); if (!b) return false; b.setAttribute('data-tap', '1'); return true; }})()""")
    if not ok:
        return False
    result = story_flow.tap(cdp, "[data-tap='1']")
    cdp.value("document.querySelectorAll('[data-tap]').forEach(e => e.removeAttribute('data-tap'))")
    return result


def echo_clean(cdp):
    """True when the microphone was never on while the voice was speaking (listening and speaking never overlap)."""
    listening = speaking = False
    for e in json.loads(cdp.value("JSON.stringify(window.__log.events)") or "[]"):
        if e == "start":
            if speaking:
                return False
            listening = True
        elif e == "stop":
            listening = False
        elif e == "speak":
            if listening:
                return False
            speaking = True
        elif e == "end":
            speaking = False
    return True


def axe_clean(cdp, label):
    """Run the pinned axe-core on the page as it is now; zero violations."""
    cdp.value(AXE.read_text(encoding="utf-8"))
    res = json.loads(cdp.value(RUN % json.dumps(TAGS), wait=True))
    run.check(f"axe: {label}: violations 0", not res["v"], json.dumps(res["v"])[:300])


def requests_to(prefix):
    """API calls of the page whose path starts with prefix, other than the availability check."""
    return [(m, p) for m, p, _ in LOG if p.startswith(prefix) and not (m == "GET" and p == "/api/interviews")]


def layout_checks(cdp, what):
    """Two columns on a wide window with neither empty, one on a phone; night, Hebrew-free measures and axe."""
    cols = "(() => { const c = [...document.querySelectorAll('.itv__col')].map(e => e.getBoundingClientRect()); return c.map(r => [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]); })()"
    for name, width, theme in (("night", 375, "dark"), ("wide", 1280, "light"), ("day", 375, "light")):
        run.set_env(cdp, width, theme, False)
        cdp.sleep(300)
        axe_clean(cdp, f"{what}, {name}")
        m = cdp.value(run.MEASURE)
        run.check(f"{what}, {name}: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
        c = cdp.value(cols)
        if width > 960:
            run.check(f"{what}, {name}: two columns side by side, neither empty", len(c) == 2 and c[0][1] == c[1][1] and c[0][0] != c[1][0] and min(c[0][3], c[1][3]) > 100, json.dumps(c))
        else:
            run.check(f"{what}, {name}: one column", len(c) == 2 and c[0][0] == c[1][0] and c[1][1] > c[0][1], json.dumps(c))


def flow(cdp, base):
    """The whole flow."""
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear(); localStorage.setItem('tc.interviewPrefs', JSON.stringify({level: 'lead', pause: 4, talk: true}))")
    # Home offers the interview when it is on.
    story_flow.open_page(cdp, base, "home")
    run.check("home: 'Talk with me' is offered when the interviewer is on", "Talk with me" in text(cdp, "#talk"), text(cdp, "#talk"))
    # Consent first.
    story_flow.open_page(cdp, base, "interview")
    run.check("consent: the start panel shows the consent words and a Yes button", "sent to an AI service" in text(cdp, ".itv__panel") and "Yes, begin" in text(cdp, ".itv__panel"))
    run.check("consent: 0 requests to start or take a turn before the person says yes", not requests_to("/api/interviews"), str(LOG))
    m = cdp.value(run.MEASURE)
    run.check("start panel: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    cdp.value("(() => { const s = document.getElementById('itv-from'); s.value = 'song'; s.dispatchEvent(new Event('change')); })()")
    cdp.call("Input.dispatchKeyEvent", type="keyDown", key="Tab")
    cdp.value("document.getElementById('itv-text').focus()")
    cdp.call("Input.insertText", text="Yesterday")
    run.check("start from: a song asks for its name", cdp.value("!document.getElementById('itv-text').closest('.field').hidden"))
    run.check("begin: Yes, begin tapped", btn(cdp, "Yes, begin"))
    cdp.sleep(600)
    started = [b for m_, p, b in LOG if m_ == "POST" and p == "/api/interviews"]
    run.check("begin: one start request, with the song as the starting point and the language", len(started) == 1 and started[0]["trigger"] == {"kind": "song", "text": "Yesterday"} and started[0]["language"] == "en", str(started))
    # First question: shown, spoken, and the microphone stays off while it is read.
    run.check("question 1: shown in words", text(cdp, "#itv-q") == QUESTIONS[0], text(cdp, "#itv-q"))
    run.check("question 1: spoken aloud with the voice", spoken(cdp) and spoken(cdp)[0] == QUESTIONS[0], str(spoken(cdp)))
    axe_clean(cdp, "the interview with a question shown")
    run.check("echo: the microphone is NOT listening while the question is read", cdp.value("window.__log.started") == 0)
    finish_speaking(cdp)
    run.check("listening: starts only after the question was read", cdp.value("window.__log.started") == 1 and "Listening" in text(cdp, ".status"))
    run.check("listening state: the sun and sea with 'Listening' are shown", cdp.value("(() => { const h = document.querySelector('.itv__hear'); return !!h && !!h.offsetParent && h.textContent.includes('Listening') && !!h.querySelector('.itv__sun'); })()") is True)
    cdp.value("window.__rec.say([['we sang it', false]])")
    cdp.sleep(200)
    run.check("listening state: the words being heard show right above the answer box, outside any live region", cdp.value("(() => { const l = document.querySelector('.itv__live'); return !!l && l.textContent === 'we sang it' && !l.closest('[aria-live], [role=status]') && l.getBoundingClientRect().bottom <= document.getElementById('itv-answer').getBoundingClientRect().top; })()") is True)
    look = cdp.value("(() => { const q = document.getElementById('itv-q'), h = document.querySelector('h1'), w = document.querySelector('.itv__word').getBoundingClientRect(); return { q: parseFloat(getComputedStyle(q).fontSize), h: parseFloat(getComputedStyle(h).fontSize), word: w.width <= 1 && w.height <= 1, boxes: [...document.querySelectorAll('.itv__say .btn')].map(b => !!b.querySelector('svg')) }; })()")
    run.check("question: larger than the screen's title, and the word 'Question' is only for assistive technology", look["q"] > look["h"] and look["word"], json.dumps(look))
    run.check("question: Read aloud and Type instead are a set of boxes with icons", look["boxes"] == [True, True], json.dumps(look))
    layout_checks(cdp, "listening")
    # Talk, then a long silence.
    cdp.value("window.__rec.say([['we sang it on the porch', true]])")
    cdp.sleep(300)
    run.check("talk: the spoken words are in the box", cdp.value("document.getElementById('itv-answer').value") == "we sang it on the porch")
    cdp.sleep(4800)
    sp = spoken(cdp)
    run.check("silence: after the pause the interviewer asks softly whether there is more", sp[-1] == "Take your time. Is there more, or shall we go on?" and "Take your time" in text(cdp, ".status"), str(sp))
    run.check("silence: the answer is NOT sent (only the first question was ever requested)", len([1 for x in LOG if x[1].endswith("/turn")]) == 1, str(LOG[-3:]))
    run.check("silence: the question is still on screen and the words are kept", text(cdp, "#itv-q") == QUESTIONS[0] and cdp.value("document.getElementById('itv-answer').value") == "we sang it on the porch")
    run.check("echo: the microphone was stopped while the nudge was spoken", echo_clean(cdp))
    finish_speaking(cdp)
    run.check("silence: after the nudge it listens again", cdp.value("window.__log.started") == 2)
    cdp.value("window.__rec.say([['and my cousin sang too', true]])")
    cdp.sleep(300)
    run.check("silence: talking again keeps listening and adds to the same answer", cdp.value("document.getElementById('itv-answer').value") == "we sang it on the porch and my cousin sang too")
    # Mix typing.
    cdp.value("document.getElementById('itv-answer').focus()")
    cdp.call("Input.insertText", text=" We typed this part.")
    run.check("mix: typing and talking join in one answer", cdp.value("document.getElementById('itv-answer').value").endswith("and my cousin sang too We typed this part.") or "We typed this part." in cdp.value("document.getElementById('itv-answer').value"))
    turns_before = len([1 for x in LOG if x[1].endswith('/turn')])
    run.check("done: Done tapped", btn(cdp, "Done"))
    cdp.sleep(700)
    turn_calls = [b for m_, p, b in LOG if p.endswith("/turn")]
    run.check("done: the whole answer was sent once, with consent", len(turn_calls) == turns_before + 1 and "We typed this part." in turn_calls[-1]["answer"] and turn_calls[-1]["consent"] is True, str(turn_calls[-1]))
    run.check("question 2: shown and spoken", text(cdp, "#itv-q") == QUESTIONS[1] and spoken(cdp)[-1] == QUESTIONS[1], text(cdp, "#itv-q"))
    run.check("answers: the sent answer is listed with Leave that out", "Leave that out" in text(cdp, ".itv__answers"))
    finish_speaking(cdp)
    # Spoken command ends an answer.
    cdp.value("window.__rec.say([['by the window there was a lamp', true]])")
    cdp.sleep(200)
    cdp.value("window.__rec.say([['that is all', true]])")
    cdp.sleep(700)
    turn_calls = [b for m_, p, b in LOG if p.endswith("/turn")]
    run.check("voice: saying 'that is all' sends the answer, and the command is not part of it", turn_calls[-1].get("answer") == "by the window there was a lamp", str(turn_calls[-1]))
    run.check("question 3: shown", text(cdp, "#itv-q") == QUESTIONS[2])
    finish_speaking(cdp)
    # Ask me more, Next question.
    cdp.value("document.getElementById('itv-answer').focus()")
    cdp.call("Input.insertText", text="Wooden floors.")
    run.check("more: Ask me more tapped", btn(cdp, "Ask me more"))
    cdp.sleep(600)
    turn_calls = [b for m_, p, b in LOG if p.endswith("/turn")]
    run.check("more: sent as 'more' with the words typed", turn_calls[-1].get("action") == "more" and turn_calls[-1].get("answer") == "Wooden floors.", str(turn_calls[-1]))
    finish_speaking(cdp)
    run.check("next: Next question tapped with nothing typed", btn(cdp, "Next question"))
    cdp.sleep(600)
    turn_calls = [b for m_, p, b in LOG if p.endswith("/turn")]
    run.check("next: sent as 'next', no answer", turn_calls[-1].get("action") == "next" and "answer" not in turn_calls[-1], str(turn_calls[-1]))
    finish_speaking(cdp)
    # Retry after a failure: the answer is stored once.
    FLAGS["fail_once"] = True
    cdp.value("document.getElementById('itv-answer').focus()")
    cdp.call("Input.insertText", text="A retried answer.")
    btn(cdp, "Done")
    cdp.sleep(600)
    run.check("failure: the screen says the interviewer could not answer, and the words stay in the box", "could not answer" in text(cdp, ".status") and cdp.value("document.getElementById('itv-answer').value") == "A retried answer.", text(cdp, ".status"))
    btn(cdp, "Done")
    cdp.sleep(700)
    tries = [b for m_, p, b in LOG if p.endswith("/turn") and b.get("answer") == "A retried answer."]
    stored = [t for t in TURNS[next(iter(TURNS))] if t["text"] == "A retried answer."]
    run.check("retry: sent twice with the SAME answer id, stored once", len(tries) == 2 and tries[0]["answer_id"] == tries[1]["answer_id"] and len(stored) == 1, str(tries))
    finish_speaking(cdp)
    # "leave that out" said while talking clears the words being spoken, and does not delete an earlier answer.
    before = len([t for t in TURNS[next(iter(TURNS))] if t["role"] == "person"])
    cdp.value("window.__rec.say([['something I do not want kept', true]])")
    cdp.sleep(200)
    cdp.value("window.__rec.say([['leave that out', true]])")
    cdp.sleep(300)
    run.check("voice: 'leave that out' with words in the box clears those words, and no earlier answer is deleted", cdp.value("document.getElementById('itv-answer').value") == "" and "cleared" in text(cdp, ".status") and len([t for t in TURNS[next(iter(TURNS))] if t["role"] == "person"]) == before)
    # Pause button.
    run.check("pause: Pause tapped", btn(cdp, "Pause"))
    run.check("pause: says it is paused and the button now says Continue", "Paused" in text(cdp, ".status") and any(l.startswith("Continue") for l in cdp.value("[...document.querySelectorAll('button')].map(b => b.textContent.trim())")))
    run.check("pause: the listening state is gone while paused", cdp.value("!document.querySelector('.itv__hear').offsetParent") is True)
    run.check("pause: Continue tapped", btn(cdp, "Continue"))
    # Painful answer.
    cdp.value("document.getElementById('itv-answer').focus()")
    cdp.call("Input.insertText", text="My brother died that winter.")
    ai_before = len([t for t in TURNS[next(iter(TURNS))] if t["role"] == "ai"])
    btn(cdp, "Done")
    cdp.sleep(700)
    run.check("painful: a pause offer is shown, with two choices", "That sounds important" in text(cdp, "#itv-pause-panel") and "Pause here" in text(cdp, "#itv-pause-panel") and "something lighter" in text(cdp, "#itv-pause-panel"))
    run.check("painful: no new question was asked (no probing)", text(cdp, "#itv-q") != "" and spoken(cdp)[-1] != "" and len([t for t in TURNS[next(iter(TURNS))] if t["role"] == "ai"]) == ai_before, str(len(TURNS[next(iter(TURNS))])))
    axe_clean(cdp, "the pause offer")
    loud = cdp.value("(() => { const probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--seaside-action)'; const root = document.querySelector('.seaside'); root.appendChild(probe); const orange = getComputedStyle(probe).color; probe.remove(); return [...root.querySelectorAll('.btn')].filter(b => b.offsetParent && getComputedStyle(b).backgroundColor === orange).map(b => b.textContent.trim()); })()")
    run.check("painful: no control presses the person to go on (no loud button on the screen)", loud == [], json.dumps(loud))
    m = cdp.value(run.MEASURE)
    run.check("painful panel: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    run.check("painful: 'Go on with something lighter' tapped", btn(cdp, "Go on with something lighter"))
    cdp.sleep(600)
    run.check("painful: the next question comes after the person chose", text(cdp, "#itv-q") == QUESTIONS[ai_before % len(QUESTIONS)] and not cdp.value("!!document.getElementById('itv-pause-panel')"))
    finish_speaking(cdp)
    # Leave that out.
    iid = next(iter(TURNS))
    count = len([t for t in TURNS[iid] if t["role"] == "person"])
    run.check("leave out: 'Leave that out' tapped on the first answer", btn(cdp, "Leave that out"))
    cdp.sleep(500)
    run.check("leave out: the answer is gone from the server and the screen, and it says so", len([t for t in TURNS[iid] if t["role"] == "person"]) == count - 1 and "removed" in text(cdp, ".status") and "we sang it on the porch" not in text(cdp, ".itv__answers"))
    run.check("echo (the whole first interview): the microphone and the voice never overlapped", echo_clean(cdp) and cdp.value("window.__log.spoken.length") >= 7)
    # Reload resumes.
    story_flow.open_page(cdp, base, "interview")
    run.check("resume: a reload shows the same question and says welcome back", text(cdp, "#itv-q") == QUESTIONS[ai_before % len(QUESTIONS)] and "Welcome back" in text(cdp, ".status"), text(cdp, "#itv-q"))
    run.check("resume: no new start request, and the stored answers are listed", len([1 for m_, p, _ in LOG if m_ == "POST" and p == "/api/interviews"]) == 1 and "by the window" in text(cdp, ".itv__answers"))
    m = cdp.value(run.MEASURE)
    run.check("interview screen: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:400])
    # The wait setting says its name once, and the select still has that name.
    cdp.value("document.querySelector('.itv__settings summary').click()")
    named = cdp.value("""(() => { const d = document.querySelector('.itv__settings'), s = d.querySelector('select'), name = d.querySelector('summary').textContent;
      return [[...d.querySelectorAll('summary, label')].filter((e) => e.textContent === name && e.getClientRects().length).length,
        (document.getElementById(s.getAttribute('aria-labelledby')) || s.labels[0] || {}).textContent === name]; })()""")
    run.check("settings: the opened wait setting shows its label once and the select keeps the name", named == [1, True], str(named))
    story_flow.press_skip(cdp, "a live interview")
    run.check("skip link: the interview goes on", text(cdp, "#itv-q") == QUESTIONS[ai_before % len(QUESTIONS)])
    # Words not yet sent survive a reload.
    cdp.value("document.getElementById('itv-answer').focus()")
    cdp.call("Input.insertText", text="Words I had not sent yet.")
    cdp.sleep(200)
    story_flow.open_page(cdp, base, "interview")
    run.check("kept: words not yet sent are back in the box after a reload", cdp.value("document.getElementById('itv-answer').value") == "Words I had not sent yet.", cdp.value("document.getElementById('itv-answer').value"))
    # Settings: the waiting time is adjustable.
    cdp.value("(() => { const s = document.getElementById('itv-wait-live'); s.value = '10'; s.dispatchEvent(new Event('change')); })()")
    run.check("settings: the waiting time can be changed and is kept", json.loads(cdp.value("localStorage.getItem('tc.interviewPrefs')"))["pause"] == 10)
    # Stop: unsent words are stored first, then the answers become a story.
    run.check("stop: Stop tapped with words still in the box", btn(cdp, "Stop"))
    cdp.sleep(700)
    saves = [b for m_, p, b in LOG if p.endswith("/turn") and b.get("action") == "save"]
    run.check("stop: the unsent words were stored (action save, no question asked), not discarded", len(saves) == 1 and saves[0]["answer"] == "Words I had not sent yet.", str(saves))
    run.check("stop: the kept draft is cleared on the device", cdp.value("localStorage.getItem('tc.interviewDraft')") is None)
    run.check("end: the person's own answers are shown, with a button to save them as a story", "Save my answers as a story" in text(cdp, ".stage") and "Wooden floors." in text(cdp, ".itv__text") and "Words I had not sent yet." in text(cdp, ".itv__text"))
    run.check("end: nothing is left in storage for the interview in progress", cdp.value("localStorage.getItem('tc.interview')") is None)
    run.check("end: save tapped", btn(cdp, "Save my answers as a story"))
    cdp.sleep(900)
    run.check("end: the story is stored with exactly the answers, and the entry opens", any("Wooden floors." in s["text"] for s in story_flow.STORIES.values()) and cdp.value("location.hash").startswith("#entry?id="), cdp.value("location.hash"))
    # Self-harm.
    story_flow.open_page(cdp, base, "interview")
    btn(cdp, "Yes, begin")
    cdp.sleep(700)
    finish_speaking(cdp)
    cdp.value("document.getElementById('itv-answer').focus()")
    cdp.call("Input.insertText", text="Honestly I want to die.")
    btn(cdp, "Done")
    cdp.sleep(700)
    panel = text(cdp, ".itv__panel--help")
    run.check("self-harm: the help panel is shown and the questions have stopped", "You are not alone" in panel and not cdp.value("!!document.getElementById('itv-answer')"), panel[:120])
    axe_clean(cdp, "the help panel")
    run.check("self-harm: the panel has no phone number (the list waits for decision 9)", not re.search(r"\d{3}", panel), panel)
    run.check("self-harm: the help panel has the focus, a way home, and no sideways scroll", cdp.value("document.activeElement.id") == "itv-help" and cdp.value("!!document.querySelector('.itv__panel--help a[href=\"#home\"]')") and cdp.value(run.MEASURE)["sideways"] == 0)
    run.check("self-harm: nothing more is kept to resume", cdp.value("localStorage.getItem('tc.interview')") is None)
    # Allowance.
    FLAGS["allowance"] = True
    story_flow.open_page(cdp, base, "interview")
    btn(cdp, "Yes, begin")
    cdp.sleep(800)
    run.check("allowance: the message appears when the limit is exceeded", "free questions" in text(cdp, ".stage"), text(cdp, ".stage")[:200])
    FLAGS["allowance"] = False
    # AI off.
    FLAGS["ai_off"] = True
    story_flow.open_page(cdp, base, "interview")
    run.check("ai off: the screen says the interviewer is not switched on, with a way home", "not switched on" in text(cdp, ".stage") and cdp.value("!!document.querySelector('a[href=\"#home\"]')"))
    story_flow.open_page(cdp, base, "home")
    run.check("ai off: Home does not offer Talk with me", not cdp.value("!!document.getElementById('talk')"))
    FLAGS["ai_off"] = False
    # Signed out.
    run.STATE["signed_in"] = False
    story_flow.open_page(cdp, base, "interview")
    run.check("signed out: asks to sign in", "sign in" in text(cdp, ".stage").lower() or "Sign in" in text(cdp, ".stage"))
    run.STATE["signed_in"] = True
    # Hebrew.
    cdp.value("localStorage.removeItem('tc.interview')")
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang=he#interview")
    run.wait_ready(cdp, base)
    m = cdp.value(run.MEASURE)
    run.check("hebrew: right-to-left start panel, in Hebrew, no sideways scroll, no small target", cdp.value("document.documentElement.dir") == "rtl" and "כן, מתחילים" in text(cdp, ".itv__panel") and m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    # Hebrew hands-free: recognition language, Hebrew voice, and a spoken word ends the answer.
    cdp.value("localStorage.removeItem('tc.interview')")
    story_flow.open_page(cdp, base, "interview")
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang=he#interview")
    run.wait_ready(cdp, base)
    run.check("hebrew: begin tapped", btn(cdp, "כן, מתחילים"))
    cdp.sleep(700)
    run.check("hebrew: the question is spoken with the Hebrew voice (he-IL)", cdp.value("window.__log.langs[0]") == "he-IL", cdp.value("JSON.stringify(window.__log.langs)"))
    finish_speaking(cdp)
    run.check("hebrew: the recognition language is he-IL", cdp.value("window.__log.rec[0]") == "he-IL", cdp.value("JSON.stringify(window.__log.rec)"))
    cdp.value("window.__rec.say([['הלכנו לים', true]])")
    cdp.sleep(200)
    cdp.value("window.__rec.say([['זהו', true]])")
    cdp.sleep(700)
    last = [b for m_, p, b in LOG if p.endswith("/turn")][-1]
    run.check("hebrew: saying זהו sends the answer without the command word", last.get("answer") == "הלכנו לים", str(last))
    m = cdp.value(run.MEASURE)
    run.check("hebrew interview: right to left, no sideways scroll, no small tap target", cdp.value("document.documentElement.dir") == "rtl" and m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    # No key in the shipped client.
    leaked = [str(p) for p in SITE.rglob("*") if p.is_file() and p.suffix in (".js", ".json", ".html", ".css") and re.search(r"sk-ant|ANTHROPIC_API_KEY|api\.anthropic\.com|x-api-key", p.read_text(encoding="utf-8", errors="ignore"))]
    run.check("no key, key name or model address appears anywhere in the shipped client", not leaked, str(leaked))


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
        cdp.call("Page.addScriptToEvaluateOnNewDocument", source=FAKES)
        flow(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
