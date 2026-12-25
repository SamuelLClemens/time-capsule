#!/usr/bin/env python3
"""Voice flow test (slice 8): the microphone and the speaker on the entry screen at 375 px in headless Chrome.

Headless Chrome has no speech engine, so a fake recognition engine and a fake voice are put in the page before it
loads (invented data, 127.0.0.1 only). It proves, in a real browser, signed in, English, day:
  - the writing box has a Speak button and a Read aloud button, each with words, at least 64 px high;
  - Speak then Done: the spoken words land in the box (kept on the device like typed ones), the button says Done
    while listening, interim words show in the status line, and the box is not changed by interim words;
  - silence never ends an answer: the engine ending a round by itself starts the next; only Done stops it;
  - Read aloud speaks the story in the page language through the voice, and a second tap stops it;
  - with no speech in the browser both buttons say so plainly, and typing still works;
  - a denied microphone says so and keeps the words; Hebrew page: right-to-left layout, same two buttons;
  - 0 px sideways scroll and no tap target under 64 px.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/voice_flow.py   (CHROME=/path to pick a browser)
"""
import http.server
import json
import mimetypes
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

FAKES = r"""
(() => {
  window.__log = { started: 0, stopped: 0, lang: '', spoken: [], cancelled: 0 };
  class Rec {
    constructor() { window.__rec = this; }
    start() { window.__log.started += 1; window.__log.lang = this.lang; }
    stop() { window.__log.stopped += 1; setTimeout(() => this.onend && this.onend(), 0); }
    abort() { window.__log.aborted = (window.__log.aborted || 0) + 1; setTimeout(() => this.onend && this.onend(), 0); }
    say(items) { this.onresult({ resultIndex: 0, results: items.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })) }); }
  }
  window.SpeechRecognition = Rec;
  window.__lock = { asked: 0, released: 0, refuse: false };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
    window.__lock.asked += 1;
    if (window.__lock.refuse) throw new Error('refused');
    return { released: false, addEventListener() {}, async release() { this.released = true; window.__lock.released += 1; } };
  } } });
  window.__show = (state) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => [{ lang: 'en-US', localService: true, name: 'Fake' }],
    speak: (u) => { window.__log.spoken.push([u.text, u.lang]); window.__utter = u; },
    cancel: () => { window.__log.cancelled += 1; },
  } });
})();
"""
NONE = "delete window.SpeechRecognition; delete window.webkitSpeechRecognition; delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; window.speechSynthesis"


WARN = ".voice__note[role=status]"
WARN_HIDDEN = f"document.querySelector({json.dumps(WARN)}).hidden"


def text(cdp, sel):
    """Text of the first element that matches."""
    return cdp.value(f"(document.querySelector({json.dumps(sel)}) || {{}}).textContent") or ""


def buttons(cdp):
    """Labels of the voice buttons."""
    return cdp.value("[...document.querySelectorAll('.voice .btn, .stage--wide > .field > .btn')].map(b => b.textContent.trim()).join('|')")


def flow(cdp, base, script_id):
    """The whole flow."""
    run.USER["profiles"][0]["kind"] = "adult"
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    story_flow.open_page(cdp, base, "entry")
    run.check("buttons: Speak and Read aloud are there, with words", "Speak" in buttons(cdp) and "Read aloud" in buttons(cdp), buttons(cdp))
    run.check("privacy: the note about the browser's speech service is shown", "browser maker" in text(cdp, ".voice__note"))
    story_flow.tap(cdp, ".voice .btn")
    run.check("speak: listening starts in English (en-US) and the button says Done", cdp.value("window.__log.started") == 1 and cdp.value("window.__log.lang") == "en-US" and "Done" in text(cdp, ".voice .btn"))
    run.check("speak: the status says it is listening", "Listening" in text(cdp, ".status"))
    cdp.value("window.__rec.say([['we went to the sea', true], ['and then', false]])")
    cdp.sleep(200)
    run.check("speak: final words are in the box, interim words are not", cdp.value("document.getElementById('story').value") == "we went to the sea", cdp.value("document.getElementById('story').value"))
    run.check("speak: interim words show in the status line", "and then" in text(cdp, ".status"))
    cdp.value("window.__rec.onend()")
    cdp.sleep(200)
    run.check("silence: the engine ending a round starts the next; still listening", cdp.value("window.__log.started") == 2 and "Done" in text(cdp, ".voice .btn"))
    cdp.value("window.__rec.say([['with my brother.', true]])")
    cdp.sleep(200)
    run.check("speak: the words a round ended on are kept, and the next phrase follows with one space", cdp.value("document.getElementById('story').value") == "we went to the sea and then with my brother.", cdp.value("document.getElementById('story').value"))
    story_flow.tap(cdp, ".voice .btn")
    cdp.sleep(200)
    run.check("done: tapping Done stops, and the button says Speak again", cdp.value("window.__log.stopped") >= 1 and "Speak" in text(cdp, ".voice .btn") and cdp.value("window.__log.started") == 2)
    kept = cdp.value("JSON.stringify(Object.values(JSON.parse(localStorage.getItem('tc.drafts') || '{}')).map(d => d.text))") or ""
    run.check("kept: the spoken words are kept on the device like typed ones", "with my brother." in kept or "with my brother." in (cdp.value("JSON.stringify(Object.entries(localStorage))") or ""))
    story_flow.tap(cdp, ".stage--wide > .field > .btn:last-of-type")
    spoken = json.loads(cdp.value("JSON.stringify(window.__log.spoken)") or "[]")
    run.check("read aloud: the story is spoken with the English voice", spoken and spoken[0][0] == "we went to the sea and then with my brother." and spoken[0][1] == "en-US", json.dumps(spoken))
    run.check("read aloud: the button now says Stop reading", "Stop reading" in text(cdp, ".stage--wide > .field > .btn:last-of-type"))
    story_flow.tap(cdp, ".stage--wide > .field > .btn:last-of-type")
    run.check("read aloud: a second tap stops it", cdp.value("window.__log.cancelled") >= 1 and "Read aloud" in text(cdp, ".stage--wide > .field > .btn:last-of-type"))
    m = cdp.value(run.MEASURE)
    run.check("layout: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    # The screen stays on while listening, and an interruption keeps the words.
    cdp.value("window.__log.started = 0; window.__lock.asked = 0; window.__lock.released = 0")
    story_flow.tap(cdp, ".voice .btn")
    cdp.sleep(200)
    run.check("awake: listening asks for the screen to stay on, no warning line", cdp.value("window.__lock.asked") == 1 and cdp.value(WARN_HIDDEN) is True)
    cdp.value("window.__rec.say([['cut off by a call', false]]); window.__show('hidden')")
    cdp.sleep(200)
    run.check("interrupted: words still being worked out are kept, once", cdp.value("document.getElementById('story').value.split('cut off by a call').length") == 2)
    cdp.value("window.__show('visible')")
    cdp.sleep(200)
    run.check("interrupted: listening starts again on return, button still says Done", cdp.value("window.__log.started") == 2 and "Done" in text(cdp, ".voice .btn"))
    story_flow.tap(cdp, ".voice .btn")
    cdp.sleep(200)
    run.check("awake: Done lets the screen lock go", cdp.value("window.__lock.released") >= 1)
    cdp.value("window.__lock.refuse = true")
    story_flow.tap(cdp, ".voice .btn")
    cdp.sleep(200)
    run.check("awake: a phone that refuses is told so in plain words", cdp.value(WARN_HIDDEN) is False and "screen off" in text(cdp, WARN))
    m = cdp.value(run.MEASURE)
    run.check("awake warning layout: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    story_flow.tap(cdp, ".voice .btn")
    cdp.value("window.__lock.refuse = false")
    # Denied microphone.
    cdp.value("window.__log.started = 0")
    story_flow.tap(cdp, ".voice .btn")
    cdp.value("window.__rec.onerror({ error: 'not-allowed' })")
    cdp.sleep(200)
    run.check("denied: says so, keeps the words, button back to Speak", "not allowed" in text(cdp, ".status") and "Speak" in text(cdp, ".voice .btn") and cdp.value("document.getElementById('story').value") != "")
    # No speech in the browser.
    cdp.value(NONE)
    story_flow.tap(cdp, ".voice .btn")
    run.check("no speech: Speak says the browser cannot, and offers typing", "cannot turn speech into words" in text(cdp, ".status"))
    story_flow.tap(cdp, ".stage--wide > .field > .btn:last-of-type")
    run.check("no speech: Read aloud says the device cannot", "cannot read aloud" in text(cdp, ".status"))
    cdp.value("document.getElementById('story').focus()")
    cdp.call("Input.insertText", text=" Typing still works.")
    run.check("no speech: typing still works", cdp.value("document.getElementById('story').value").endswith("Typing still works."))
    # Hebrew, right to left.
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang=he#entry")
    run.wait_ready(cdp, base)
    cdp.sleep(600)
    run.check("hebrew: right-to-left page with Speak and Read aloud in Hebrew", cdp.value("document.documentElement.dir") == "rtl" and "דברו" in buttons(cdp) and "הקראה" in buttons(cdp), buttons(cdp))
    cdp.value("window.__rec.say([['שלום', true]])") if cdp.value("!!window.__rec") else None
    cdp.value("window.__lock.refuse = true")
    story_flow.tap(cdp, ".voice .btn")
    cdp.sleep(200)
    run.check("hebrew: the screen warning is shown in Hebrew", cdp.value(WARN_HIDDEN) is False and "המסך" in text(cdp, WARN))
    m = cdp.value(run.MEASURE)
    run.check("hebrew layout: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    run.USER["profiles"][0]["kind"] = "self"


def main():
    """Run the flow; return the exit code."""
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), story_flow.Flow)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        sid = cdp.call("Page.addScriptToEvaluateOnNewDocument", source=FAKES).get("identifier")
        flow(cdp, base, sid)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
