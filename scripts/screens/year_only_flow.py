#!/usr/bin/env python3
"""Year only test (B4-YEAR-ONLY): a new story dated only "1974" is saved as "1974", at 375 px in headless Chrome.

A new story starts with today's date. Against the local stub (invented data, 127.0.0.1 only), with the page's clock
fixed, it proves:
  - changing only the year turns month and day into "Not sure", says so once, and saves "1974";
  - a month or day the person chose stays; nothing changed still saves today; typing the year back restores today;
  - a saved story, a draft without the mark, a saved draft that still carries it and a trip draft keep their date;
  - the mark survives a reload, is dropped by Save, and never reaches the server.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/year_only_flow.py   (CHROME=/path to pick a browser;
SHOTS=/folder to keep the two 375 px pictures)
"""
import base64
import http.server
import json
import mimetypes
import os
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

# The page's clock: a fixed day that still moves, so midnight and New Year cannot make the test flicker.
CLOCK = """(() => { const R = Date, T = new R(%d, %d, %d, 10, 0, 0).getTime();
  window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(T + performance.now()); }
    static now() { return T + performance.now(); } }; })()"""
# What the page really sends, taken before the network.
SPY = """(() => { window.__sent = []; const real = window.fetch;
  window.fetch = function (...a) { if (a[1] && typeof a[1].body === 'string') window.__sent.push(a[1].body); return real.apply(this, a); }; })()"""
REFUSE = "Storage.prototype.setItem = function () { throw new DOMException('refused', 'QuotaExceededError'); };"
NOW = "2026-05-17"
ID = "YEARONLYDRAFT0000001"
SAID_BLANK = "Month: Not sure. Day: Not sure."


def script(cdp, source):
    """Run this before every page from now on."""
    return cdp.call("Page.addScriptToEvaluateOnNewDocument", source=source)["identifier"]


def unscript(cdp, ident):
    """Stop running it."""
    cdp.call("Page.removeScriptToEvaluateOnNewDocument", identifier=ident)


def fresh(cdp, base, lang="en"):
    """An empty device, an empty server and a new story page."""
    run.STATE["signed_in"], story_flow.NET["down"] = True, False
    story_flow.open_page(cdp, base, "home", lang)
    cdp.value("localStorage.clear()")
    story_flow.STORIES.clear()
    story_flow.open_page(cdp, base, "home", lang)
    story_flow.open_page(cdp, base, "entry", lang)


def keys(cdp, text):
    """Replace the year by typing, one key at a time; return [year, month, day] after each key."""
    cdp.value("(() => { const y = document.getElementById('year'); y.focus(); y.select(); })()")
    seen = []
    for ch in text:
        cdp.call("Input.insertText", text=ch)
        cdp.sleep(40)
        seen.append(boxes(cdp))
    return seen


def paste(cdp, text):
    """Replace the year in one step, as a paste does."""
    cdp.value("(() => { const y = document.getElementById('year'); y.focus(); y.select(); })()")
    cdp.call("Input.insertText", text=text)
    cdp.sleep(80)


def undo(cdp):
    """Undo with the keyboard in the box that has the focus."""
    for kind in ("rawKeyDown", "keyUp"):
        cdp.call("Input.dispatchKeyEvent", type=kind, key="z", code="KeyZ", windowsVirtualKeyCode=90, modifiers=4,
                 **({"commands": ["undo"]} if kind == "rawKeyDown" else {}))
    cdp.sleep(80)


def choose(cdp, field, value):
    """Choose a month or day."""
    cdp.value(f"(() => {{ const e = document.getElementById('{field}'); e.value = '{value}'; e.dispatchEvent(new Event('input', {{bubbles: true}})); }})()")
    cdp.sleep(40)


def boxes(cdp):
    """[year, month, day] as shown."""
    return cdp.value("['year', 'month', 'day'].map((i) => document.getElementById(i).value)")


def note(cdp):
    """The line under the date boxes."""
    return cdp.value("document.querySelector('#date-note').textContent") or ""


def status(cdp):
    """The status line."""
    return cdp.value("document.querySelector('.status').textContent") or ""


def drafts(cdp):
    """The drafts on this device."""
    return list(json.loads(cdp.value("localStorage.getItem('tc.drafts')") or '{"drafts":{}}')["drafts"].values())


def kept(cdp):
    """[date, mark] of the only draft."""
    all_ = drafts(cdp)
    return [all_[0]["date"], all_[0].get("dateGuess")] if len(all_) == 1 else all_


def server():
    """The dates the server holds."""
    return [e["occurred_at"] for e in story_flow.STORIES.values()]


def eq(name, got, want):
    """One check of one value."""
    run.check(name, got == want, f"got {json.dumps(got)}, want {json.dumps(want)}")


def only_year(cdp, base):
    """Done 1: only the year changed."""
    fresh(cdp, base)
    eq("new: starts with today", boxes(cdp), ["2026", "5", "17"])
    story_flow.typed(cdp, "Made-up story from long ago.")
    eq("new: the draft carries the mark", kept(cdp), [NOW, NOW])
    seen = keys(cdp, "1974")
    eq("part of a year changes nothing", [s[1:] for s in seen[:3]], [["5", "17"]] * 3)
    eq("year only: month and day are Not sure", boxes(cdp), ["1974", "", ""])
    eq("year only: the day box is closed", cdp.value("document.getElementById('day').disabled"), True)
    eq("year only: the change is said, in a live region", [note(cdp), cdp.value("document.querySelector('#date-note').getAttribute('role')")], [SAID_BLANK, "status"])
    eq("year only: the draft says 1974 and keeps the mark", kept(cdp), ["1974", NOW])
    cdp.value("document.querySelector('#date-note').textContent = ''")
    story_flow.typed(cdp, " More words.")
    eq("year only: not said again for other typing", note(cdp), "")
    story_flow.save(cdp)
    eq("year only: saved as 1974", server(), ["1974"])
    sent = cdp.value("window.__sent")
    run.check("the mark is never sent to the server", bool(sent) and not any("dateGuess" in b or NOW in b for b in sent), json.dumps(sent))

    fresh(cdp, base)
    paste(cdp, "1974")
    eq("pasted year, no words yet: month and day are Not sure", boxes(cdp), ["1974", "", ""])
    eq("no words yet: nothing is kept", drafts(cdp), [])
    story_flow.typed(cdp, "Words written after the year.")
    eq("year before words: the draft says 1974 with the mark", kept(cdp), ["1974", NOW])
    story_flow.save(cdp)
    eq("year before words: saved as 1974", server(), ["1974"])

    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story, next year.")
    keys(cdp, "2027")
    eq("next year (allowed): month and day are Not sure", boxes(cdp), ["2027", "", ""])


def chosen(cdp, base):
    """Done 2: a chosen month or day stays."""
    for name, picks, want in (("month and day chosen first", (("month", "7"), ("day", "3")), "1974-07-03"),
                              ("only the month chosen first", (("month", "3"),), "1974-03-17"),
                              ("only the day chosen first", (("day", "3"),), "1974-05-03"),
                              ("month set to Not sure first", (("month", ""),), "1974")):
        fresh(cdp, base)
        story_flow.typed(cdp, "Made-up story with a chosen date.")
        for field, value in picks:
            choose(cdp, field, value)
        keys(cdp, "1974")
        story_flow.save(cdp)
        eq(f"{name}: saved as chosen", server(), [want])

    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story, month after year.")
    keys(cdp, "1974")
    choose(cdp, "month", "8")
    eq("month chosen after the year: the old message is gone", note(cdp), "")
    keys(cdp, "2026")
    eq("month chosen after the year: typing the year back keeps it", boxes(cdp), ["2026", "8", ""])


def unchanged(cdp, base):
    """Done 3 and 4: nothing changed, and the year typed back."""
    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story from today.")
    story_flow.save(cdp)
    eq("nothing changed: saved with today's full date", server(), [NOW])

    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story, year typed back.")
    keys(cdp, "1974")
    keys(cdp, "2026")
    eq("year typed back: today's month and day are back", boxes(cdp), ["2026", "5", "17"])
    eq("year typed back: the day box is open", cdp.value("document.getElementById('day').disabled"), False)
    eq("year typed back: the change is said", note(cdp), "Month: May. Day: 17.")
    eq("year typed back: the draft holds today", kept(cdp), [NOW, NOW])
    story_flow.save(cdp)
    eq("year typed back: saved with today's full date", server(), [NOW])

    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story, year undone.")
    paste(cdp, "1974")
    undo(cdp)
    eq("undo with the keyboard: today is back", boxes(cdp), ["2026", "5", "17"])


def reload(cdp, base):
    """The mark survives a reload."""
    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story, reloaded.")
    story_flow.open_page(cdp, base, "entry")
    eq("reload, nothing changed: today is shown", boxes(cdp), ["2026", "5", "17"])
    keys(cdp, "1974")
    eq("reload, then year: month and day are Not sure", boxes(cdp), ["1974", "", ""])
    run.check("reload, then year: the kept-words notice stays", bool(status(cdp)) and "Month" not in status(cdp), status(cdp))
    gap = cdp.value("document.querySelector('#date-note').getBoundingClientRect().top - document.querySelector('#day').getBoundingClientRect().bottom")
    run.check("reload, then year: the message stands right under the date boxes", bool(note(cdp)) and 0 <= gap < 40, str(gap))
    story_flow.open_page(cdp, base, f"entry?id={drafts(cdp)[0]['id']}")
    eq("reload from Continue: still 1974", boxes(cdp), ["1974", "", ""])
    keys(cdp, "2026")
    eq("reload, year typed back: today's month and day come back", boxes(cdp), ["2026", "5", "17"])

    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story, left half way.")
    keys(cdp, "19")
    story_flow.open_page(cdp, base, "entry")
    eq("reload at half a year: the last good date", boxes(cdp), ["2026", "5", "17"])


def inject(cdp, base, extra, offline=False):
    """Put a draft on the device and open it."""
    fresh(cdp, base)
    draft = {"id": ID, "kind": "new", "text": "A made-up kept story.", "date": "1974-05-12", "language": "en",
             "state": "open", "rev": 1, "savedAt": 1, "owner": "u1", **extra}
    cdp.value(f"localStorage.setItem('tc.drafts', {json.dumps(json.dumps({'drafts': {ID: draft}}))}); localStorage.setItem('tc.schema', '2')")
    story_flow.NET["down"] = offline
    story_flow.open_page(cdp, base, f"entry?id={ID}")
    if cdp.value("!!document.querySelector('.story-change')"):  # a saved story opens to read
        story_flow.change(cdp)


def never_changed(cdp, base):
    """Done 5: what was chosen or saved stays."""
    for name, extra, offline in (("draft without the mark", {}, False),
                                 ("claimed draft that still carries the mark", {"state": "pending", "saved": True, "dateGuess": NOW}, True),
                                 ("saved draft being typed that carries the mark", {"saved": True, "dateGuess": NOW}, False),
                                 ("trip draft", {"collection": "TRIP1AAAAAAAAAAAAAAAA", "notedAt": 1790000000, "dateGuess": NOW}, False),
                                 ("draft with a broken mark", {"dateGuess": "yesterday"}, False)):
        inject(cdp, base, extra, offline)
        eq(f"{name}: opening changes no date", boxes(cdp), ["1974", "5", "12"])
        keys(cdp, "1975")
        eq(f"{name}: a corrected year keeps month and day", boxes(cdp), ["1975", "5", "12"])
    story_flow.NET["down"] = False

    fresh(cdp, base)
    story_flow.STORIES[ID] = {"id": ID, "profile_id": "p1", "collection_id": "c1", "occurred_at": "1974-05-12",
                              "text": "A made-up saved story.", "language": "en", "created_at": 1, "updated_at": 1}
    story_flow.open_page(cdp, base, f"entry?id={ID}")
    story_flow.change(cdp)
    eq("saved story: opening changes no date", boxes(cdp), ["1974", "5", "12"])
    keys(cdp, "1975")
    story_flow.save(cdp)
    eq("saved story: a corrected year keeps 12 May", server(), ["1975-05-12"])


def after_save(cdp, base):
    """Save drops the mark; a refused Save keeps it."""
    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story saved, then corrected.")
    story_flow.save(cdp)
    keys(cdp, "1974")
    eq("after Save: a corrected year keeps month and day", boxes(cdp), ["1974", "5", "17"])
    story_flow.save(cdp)
    eq("after Save: the correction is saved in full", server(), ["1974-05-17"])

    fresh(cdp, base)
    story_flow.save(cdp)  # nothing written: Save does not pass
    keys(cdp, "1974")
    eq("after a refused Save: the year rule still works", boxes(cdp), ["1974", "", ""])

    for who, down in (("offline", True), ("signed out", False)):
        fresh(cdp, base)
        run.STATE["signed_in"], story_flow.NET["down"] = down, down
        story_flow.open_page(cdp, base, "entry")
        story_flow.typed(cdp, "Made-up story kept on the device.")
        keys(cdp, "1974")
        story_flow.save(cdp)
        eq(f"{who} save: kept as 1974 without the mark", kept(cdp), ["1974", None])
        story_flow.typed(cdp, " A late word.")
        story_flow.tap(cdp, story_flow.ANOTHER)
        eq(f"{who}: Tell another story starts with today", boxes(cdp), ["2026", "5", "17"])
        eq(f"{who}: the first story is still 1974 without the mark", kept(cdp), ["1974", None])
        if down:
            story_flow.NET["down"] = False
            cdp.value("window.dispatchEvent(new Event('online'))")
            cdp.sleep(900)
            eq("offline save: reaches the server as 1974", server(), ["1974"])


def refused(cdp, base):
    """A browser that keeps nothing."""
    ident = script(cdp, REFUSE)
    try:
        fresh(cdp, base)
        story_flow.typed(cdp, "Made-up story that cannot be kept.")
        keys(cdp, "1974")
        eq("refused storage: month and day are Not sure", boxes(cdp), ["1974", "", ""])
        story_flow.save(cdp)
        eq("refused storage: saved as 1974", server(), ["1974"])
    finally:
        unscript(cdp, ident)


def pictures(cdp, base):
    """Done 6: 375 px, English and Hebrew."""
    for lang in ("en", "he"):
        fresh(cdp, base, lang)
        cdp.call("Input.insertText", text="Made-up story.")
        keys(cdp, "1974")
        eq(f"{lang} 375 px: month and day are Not sure", boxes(cdp), ["1974", "", ""])
        said = note(cdp)
        run.check(f"{lang} 375 px: the message is in the page's words", bool(said) and (lang == "en" or "Month" not in said), said)
        m = cdp.value(run.MEASURE)
        run.check(f"{lang} 375 px: no sideways scroll, no small tap targets", m["sideways"] == 0 and not m["small"], json.dumps(m)[:200])
        if os.environ.get("SHOTS"):
            cdp.value("document.querySelector('.when').scrollIntoView({block: 'start'})")
            cdp.sleep(300)
            png = cdp.call("Page.captureScreenshot", format="png")["data"]
            (Path(os.environ["SHOTS"]) / f"year-only-{lang}-375.png").write_bytes(base64.b64decode(png))


def midnight(cdp, base):
    """Midnight passes while the page is open: typing the year back gives the day the page opened with."""
    fresh(cdp, base)
    story_flow.typed(cdp, "Made-up story written late.")
    cdp.value(CLOCK % (2026, 4, 18))
    keys(cdp, "1974")
    keys(cdp, "2026")
    eq("past midnight: the day the page opened with comes back", boxes(cdp), ["2026", "5", "17"])


def leap(cdp, base):
    """Today is 29 February."""
    ident = script(cdp, CLOCK % (2028, 1, 29))
    try:
        fresh(cdp, base)
        story_flow.typed(cdp, "Made-up story on a leap day.")
        keys(cdp, "1974")
        eq("29 February: the draft takes 1974, not the old date", kept(cdp), ["1974", "2028-02-29"])
        story_flow.save(cdp)
        eq("29 February: saved as 1974", server(), ["1974"])
    finally:
        unscript(cdp, ident)


def main():
    """Run every part; return the exit code."""
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), story_flow.Flow)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        run.set_env(cdp, 375, "light", False)
        story_flow.watch(cdp)
        script(cdp, SPY)
        ident = script(cdp, CLOCK % (2026, 4, 17))
        for part in (only_year, chosen, unchanged, reload, never_changed, after_save, refused, pictures, midnight):
            part(cdp, base)
        unscript(cdp, ident)
        leap(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
