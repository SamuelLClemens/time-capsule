#!/usr/bin/env python3
"""Clear errors test (B4-CLEAR-ERRORS): the four findings of the audit of 2026-12-17, at 375 px in headless Chrome.

Against the local stub (invented data, 127.0.0.1 only) it proves:
  1. a wrong year, month or day each has its own message, written next to its own box, with the keyboard moved there;
  2. every screen has its own tab title and takes the keyboard focus when it opens;
  3. while sign-in is off, the sign-in page offers no sign-in link and promises nothing;
  4. when the browser refuses to keep anything, the page never says "saved" and never offers the next story.
Each check fails on the code before this slice. Python 3.9, standard library only.
Usage: python3 -I scripts/screens/clear_errors_flow.py   (CHROME=/path to pick a browser)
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

SIGNIN = {"available": False}
REFUSE = "Storage.prototype.setItem = function () { throw new DOMException('refused', 'QuotaExceededError'); };"
ROUTES = ["home", "signin", "entry", "entry?id=ENTRY1", "timeline", "collections", "trip?id=TRIP1AAAAAAAAAAAAAAAA", "account", "account-delete", "interview"]


class Flow(story_flow.Flow):
    """The story stub, plus the sign-in status answer."""

    def api(self, path):
        if path == "/api/auth/status":
            return self.send(200, SIGNIN)
        return super().api(path)


def put(cdp, field, value):
    """Set a date box the way a person does, so the page sees an input event."""
    cdp.value(f"(() => {{ const e = document.getElementById('{field}'); e.value = '{value}'; e.dispatchEvent(new Event('input', {{bubbles: true}})); }})()")


def press_save(cdp):
    """Press Save."""
    cdp.value("[...document.querySelectorAll('button.btn')].find((b) => b.textContent === 'Save').click()")
    cdp.sleep(500)


def problem(cdp, field):
    """What the page shows for one date box: [message, shown, aria-invalid, described by its own line, has the focus]."""
    return cdp.value(f"""(() => {{
      const box = document.getElementById('{field}'), line = document.getElementById('{field}-error');
      if (!line) return null;
      return [line.textContent, !line.hidden && line.offsetHeight > 0, box.getAttribute('aria-invalid'),
              box.getAttribute('aria-describedby') === '{field}-error', document.activeElement === box];
    }})()""")


def dates(cdp, base):
    """Point 1: each wrong date has its own message tied to its own field."""
    run.STATE["signed_in"] = False
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    story_flow.open_page(cdp, base, "entry")
    story_flow.typed(cdp, "Made-up story for the date test.")
    put(cdp, "year", "19")
    press_save(cdp)
    year = problem(cdp, "year")
    run.check("year: a wrong year has a message beside the year box, marked wrong, and the focus is there", bool(year) and year[0] and year[1] and year[2] == "true" and year[3] and year[4], json.dumps(year))
    put(cdp, "year", "1963")
    cdp.value("(() => { const m = document.getElementById('month'); m.value = '2'; m.dispatchEvent(new Event('input', {bubbles: true})); const d = document.getElementById('day'); d.value = '31'; d.dispatchEvent(new Event('input', {bubbles: true})); })()")
    run.check("typing in the date takes the old message away", (problem(cdp, "year") or [None, True])[1] is False)
    press_save(cdp)
    day, year2 = problem(cdp, "day"), problem(cdp, "year")
    run.check("day: a day that does not exist has its own message beside the day box, and the focus is there", bool(day) and day[0] and day[1] and day[2] == "true" and day[3] and day[4], json.dumps(day))
    run.check("day: the year message is not shown for a wrong day", bool(year2) and year2[1] is False, json.dumps(year2))
    run.check("year and day messages are different words", bool(year) and bool(day) and year[0] != day[0])
    month = cdp.value("""(async () => { const d = await import('/js/lib/dates.js'); return typeof d.dateProblem === 'function' ? [d.dateProblem({y: '1963', m: '13', d: ''}), d.dateProblem({y: '1963', m: '2', d: '30'}), d.dateProblem({y: '19', m: '', d: ''}), d.dateProblem({y: '1963', m: '2', d: '28'})] : null; })()""", wait=True)
    run.check("month: a month outside 1 to 12 is named as the month; the others name year and day", month == ["month", "day", "year", None], json.dumps(month))
    texts = cdp.value("(async () => { const r = await fetch('/data/i18n/en.json'); const e = (await r.json()).entry; return [e.badYear, e.badMonth, e.badDay]; })()", wait=True)
    run.check("month: the month message exists and differs from the year and day messages", bool(texts) and all(texts) and len(set(texts)) == 3, json.dumps(texts))
    put(cdp, "year", "1963")
    cdp.value("(() => { const d = document.getElementById('day'); d.value = '28'; d.dispatchEvent(new Event('input', {bubbles: true})); })()")
    press_save(cdp)
    run.check("a good date saves", "Saved" in (cdp.value("document.querySelector('.status').textContent") or ""))


def titles(cdp, base):
    """Point 2: every screen has its own title and takes the focus."""
    run.STATE["signed_in"] = True
    seen = {}
    for name in ROUTES:
        story_flow.open_page(cdp, base, name)
        got = cdp.value("""(() => { const a = document.activeElement, h = document.querySelector('h1');
          return [document.title, h ? h.textContent : '', !!a && (a === h || a.id === 'story') ? (a === h ? 'heading' : 'writing area') : (a ? a.tagName + '#' + a.id : 'none')]; })()""")
        seen[name] = got[0]
        run.check(f"{name}: the tab title names the screen ({got[0]!r})", bool(got[1]) and got[1] in got[0], json.dumps(got))
        run.check(f"{name}: the focus is on the heading or the writing area ({got[2]})", got[2] in ("heading", "writing area"), json.dumps(got))
    run.check("every screen has a different tab title", len(set(seen.values())) == len(ROUTES), json.dumps(seen))


def signin_off(cdp, base):
    """Point 3: while sign-in is off the sign-in page offers and promises nothing."""
    run.STATE["signed_in"] = False
    SIGNIN["available"] = False
    story_flow.open_page(cdp, base, "signin")
    got = cdp.value("""({ link: !!document.querySelector('a[href="/api/auth/login"]'), why: !!document.querySelector('.signin__why'),
      text: document.querySelector('main').textContent })""")
    run.check("sign-in off: no sign-in link", got["link"] is False, json.dumps(got))
    run.check("sign-in off: no promise to keep stories safe", got["why"] is False and "safe" not in got["text"], json.dumps(got))
    run.check("sign-in off: the page says it is not switched on", "not switched on" in got["text"], json.dumps(got))
    run.check("sign-in off: the way back is still there", cdp.value("!!document.querySelector('a[href=\"#home\"]')") is True)
    SIGNIN["available"] = True
    story_flow.open_page(cdp, base, "signin")
    run.check("sign-in on: the link is there again", cdp.value("!!document.querySelector('a[href=\"/api/auth/login\"]')") is True)


def refused_storage(cdp, base):
    """Point 4: a browser that keeps nothing never hears "saved" for what it did not keep."""
    run.STATE["signed_in"] = False
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    ident = cdp.call("Page.addScriptToEvaluateOnNewDocument", source=REFUSE)["identifier"]
    try:
        story_flow.open_page(cdp, base, "entry")
        story_flow.typed(cdp, "Made-up story that cannot be kept.")
        hint = cdp.value("document.getElementById('story-hint').textContent")
        run.check("refused storage: the hint no longer says the words are kept here", "will not keep" in hint and "kept on this device" not in hint, hint)
        said = story_flow.save(cdp)
        run.check("refused storage, signed out: the page does not say saved", not said.startswith("Saved") and "Saved on" not in said and "not safe yet" in said, said)
        run.check("refused storage: no Tell another story button (it would drop the words)", cdp.value(f"!document.querySelector({json.dumps(story_flow.ANOTHER)})") is True)
        run.check("refused storage: the words are still on the page", cdp.value("document.getElementById('story').value") == "Made-up story that cannot be kept.")
        run.STATE["signed_in"] = True
        story_flow.NET["down"] = True
        story_flow.open_page(cdp, base, "entry")
        story_flow.typed(cdp, "Made-up story offline.")
        said = story_flow.save(cdp)
        run.check("refused storage, offline: the page does not say saved", not said.startswith("Saved") and "Saved on" not in said and "not safe yet" in said, said)
        story_flow.NET["down"] = False
        story_flow.STORIES.clear()
        story_flow.open_page(cdp, base, "entry")
        story_flow.typed(cdp, "Made-up story that goes online.")
        said = story_flow.save(cdp)
        run.check("refused storage, online: a story that reached the server may say saved", said.startswith("Saved.") and len(story_flow.STORIES) == 1, said)
    finally:
        cdp.call("Page.removeScriptToEvaluateOnNewDocument", identifier=ident)
        story_flow.NET["down"] = False


def main():
    """Run every part; return the exit code."""
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Flow)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        run.set_env(cdp, 375, "light", False)
        dates(cdp, base)
        titles(cdp, base)
        signin_off(cdp, base)
        refused_storage(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
