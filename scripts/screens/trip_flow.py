#!/usr/bin/env python3
"""Trip flow test (slice 12 part 1): start a trip, add notes with Now, see the plot, at 375 and 1280 px in headless Chrome.

Against a stateful local stub (invented data, 127.0.0.1 only) it proves, in a real browser, signed in, English, day:
  - Start a trip needs a name, then opens the trip screen;
  - with "Keep my place" off (the default) the page never asks the device for a place and the note reaches the server
    with no lat and no lng;
  - with it on (a faked device place, CDP geolocation override) each Now sends the place, and five points are drawn
    as an SVG plot (five numbered circles), also in Hebrew (mirrored page, same plot);
  - the notes are listed with their day and time and whether a place was kept;
  - words are never lost: they come back after a reload while typing and while the device looks for the place, they do
    not turn up in a new story, and a note the server cannot take yet stays listed and is marked saved once it goes;
  - the time of a note is the moment of the tap, not the moment the place was found;
  - a trip of more than 100 notes shows them all; numbers on the plot have 7:1 contrast, day and night;
  - 0 px sideways scroll and no tap target under 64 px at 375 and at 1280 px.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/trip_flow.py [shot-prefix]   (CHROME=/path to pick a browser)
"""
import base64
import http.server
import json
import mimetypes
import sys
import threading
import time
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

COLLECTIONS = {}   # id -> collection
NOTES = {}         # id -> the body the page sent, as the server would store it
POSTS = []         # every POST /api/entries body, as received
DOWN = {"on": False}  # True: the server answers 503 to a new note
# Counts the readings; with window.__hold set, a reading waits until window.__release() is called.
COUNT_CALLS = "window.__geoCalls = 0; const g = navigator.geolocation; if (g) { const o = g.getCurrentPosition.bind(g); g.getCurrentPosition = (...a) => { window.__geoCalls += 1; if (window.__hold) { window.__release = () => o(...a); return; } o(...a); }; }"
CONTRAST = r"""(() => {
  const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((n) => { const s = n / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const dots = [...document.querySelectorAll('.tripmap__dot')]; const nums = [...document.querySelectorAll('.tripmap__num')];
  return Math.min(...dots.map((d, i) => { const a = lum(getComputedStyle(d).fill), b = lum(getComputedStyle(nums[i]).fill); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }));
})()"""


class Flow(run.Handler):
    """The shared stub, with trips and notes that are really stored."""

    def api(self, path):
        post = self.command == "POST"
        body = {}
        if post:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n) or b"{}")
        if path == "/api/collections" and post:
            COLLECTIONS[body["id"]] = {"id": body["id"], "type": body["type"], "title": body["title"]}
            return self.send(201, COLLECTIONS[body["id"]])
        if path == "/api/collections":
            return self.send(200, {"collections": [{"id": "c1", "type": "life_story", "title": "My story"}, *COLLECTIONS.values()]})
        if path == "/api/entries" and post and DOWN["on"]:
            return self.send(503, {"error": "down"})
        if path == "/api/entries" and post:
            POSTS.append(body)
            NOTES[body["id"]] = {"id": body["id"], "collection_id": body.get("collection_id", "c1"), "occurred_at": body["occurred_at"], "excerpt": body["text"],
                                 "lat": body.get("lat"), "lng": body.get("lng"), "place": None, "created_at": body.get("noted_at", 1)}
            return self.send(201, {**NOTES[body["id"]], "text": body["text"]})
        if path == "/api/entries":
            want = self.path.split("collection=")[1].split("&")[0] if "collection=" in self.path else None
            query = parse_qs(urlsplit(self.path).query)
            offset, limit = int(query.get("offset", ["0"])[0]), int(query.get("limit", ["50"])[0])
            mine = sorted((e for e in NOTES.values() if want is None or e["collection_id"] == want), key=lambda e: -e["created_at"])
            return self.send(200, {"entries": mine[offset:offset + limit]})
        return super().api(path)


def snap(cdp, name):
    """Save a screenshot when a prefix was given on the command line."""
    if len(sys.argv) > 1:
        Path(f"{sys.argv[1]}-{name}.png").write_bytes(base64.b64decode(cdp.call("Page.captureScreenshot", format="png")["data"]))


def layout(cdp, tag):
    """No sideways scroll, no tap target under 64 px."""
    m = cdp.value(run.MEASURE)
    run.check(f"{tag}: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])


def flow(cdp, base):
    """The whole flow."""
    run.STATE["signed_in"] = True
    cdp.call("Page.addScriptToEvaluateOnNewDocument", source=COUNT_CALLS)
    cdp.call("Browser.grantPermissions", origin=base, permissions=["geolocation"])
    run.set_env(cdp, 375, "light", False)
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    story_flow.open_page(cdp, base, "collections")
    run.check("trips: the page shows the story and a form to start a trip", "My story" in (cdp.value("document.querySelector('.entry-list').textContent") or "") and cdp.value("!!document.getElementById('trip-name') && !document.getElementById('trip-name').closest('[hidden]')") is True)
    story_flow.tap(cdp, "button.btn--primary")
    run.check("trips: a trip without a name is explained and not created", "name" in (cdp.value("document.querySelector('.status').textContent") or "").lower() and not COLLECTIONS)
    story_flow.tap(cdp, "#trip-name")
    cdp.call("Input.insertText", text="Lisbon in the spring")
    story_flow.tap(cdp, "button.btn--primary")
    cdp.sleep(900)
    run.check("trips: Start the trip creates it and opens its screen", len(COLLECTIONS) == 1 and cdp.value("location.hash").startswith("#trip?id="), cdp.value("location.hash"))
    run.check("trip: the heading is the trip's name", cdp.value("document.querySelector('h1').textContent") == "Lisbon in the spring")
    run.check("trip: keep-my-place starts off", cdp.value("document.querySelector('.trip-place button').getAttribute('aria-pressed')") == "false" and "Off" in cdp.value("document.querySelector('.trip-place button').textContent"))
    run.check("trip: with no notes the plot is replaced by one line that says why", cdp.value("!document.querySelector('.tripmap')") is True)
    layout(cdp, "trip empty 375px")

    # Location off: no reading, no coordinates.
    story_flow.tap(cdp, "#trip-note")
    cdp.call("Input.insertText", text="Coffee by the river")
    story_flow.tap(cdp, ".trip-now")
    cdp.sleep(900)
    run.check("off: the note reached the server", len(POSTS) == 1 and POSTS[0]["text"] == "Coffee by the river" and POSTS[0].get("collection_id") in COLLECTIONS)
    run.check("off: no lat and no lng were sent", "lat" not in POSTS[0] and "lng" not in POSTS[0], str(POSTS[0]))
    run.check("off: the page never asked the device for a place", cdp.value("window.__geoCalls") == 0, str(cdp.value("window.__geoCalls")))
    run.check("off: the time was sent and the note is listed without a place", isinstance(POSTS[0].get("noted_at"), int) and "No place kept" in (cdp.value("document.querySelector('.trip-points').textContent") or ""))
    story_flow.tap(cdp, ".trip-now")
    cdp.sleep(800)
    run.check("off: an empty Now keeps the default text", len(POSTS) == 2 and POSTS[1]["text"] == "A moment on the trip.", str(POSTS[-1]))

    # Location on: five points.
    story_flow.tap(cdp, ".trip-place button")
    run.check("on: the button is pressed and says On", cdp.value("document.querySelector('.trip-place button').getAttribute('aria-pressed')") == "true" and "On" in cdp.value("document.querySelector('.trip-place button').textContent"))
    spots = [(38.7139, -9.1334), (38.7110, -9.1290), (38.7075, -9.1360), (38.7050, -9.1420), (38.7022, -9.1500)]
    for i, (lat, lng) in enumerate(spots, 1):
        cdp.call("Emulation.setGeolocationOverride", latitude=lat, longitude=lng, accuracy=10)
        story_flow.tap(cdp, "#trip-note")
        cdp.call("Input.insertText", text=f"Stop {i}")
        story_flow.tap(cdp, ".trip-now")
        cdp.sleep(900)
    placed = [p for p in POSTS if "lat" in p]
    run.check("on: five notes were sent with a place", len(placed) == 5 and all(abs(p["lat"] - s[0]) < 1e-4 and abs(p["lng"] - s[1]) < 1e-4 for p, s in zip(placed, spots)), str([(len(placed), p['lat'], p['lng']) for p in placed]))
    run.check("on: the notes sent earlier still have none", sum(1 for p in POSTS if "lat" not in p) == 2)
    run.check("on: the device was asked once per Now", cdp.value("window.__geoCalls") == 5, str(cdp.value("window.__geoCalls")))
    run.check("plot: an SVG with five numbered circles", cdp.value("document.querySelectorAll('.tripmap .tripmap__dot').length") == 5 and cdp.value("[...document.querySelectorAll('.tripmap__num')].map(n => n.textContent).join('')") == "12345")
    run.check("plot: it has a name for assistive technology and a route line", cdp.value("document.querySelector('.tripmap').getAttribute('role')") == "img" and bool(cdp.value("document.querySelector('.tripmap').getAttribute('aria-label')")) and cdp.value("!!document.querySelector('.tripmap__route')") is True)
    run.check("plot: every circle is inside the picture", cdp.value("[...document.querySelectorAll('.tripmap__dot')].every(c => +c.getAttribute('cx') >= 13 && +c.getAttribute('cx') <= 307 && +c.getAttribute('cy') >= 13 && +c.getAttribute('cy') <= 227)") is True)
    run.check("list: seven notes with their times; five say a place was kept", cdp.value("document.querySelectorAll('.trip-points li').length") == 7 and (cdp.value("document.querySelector('.trip-points').textContent") or "").count("Place kept") == 5)
    cdp.value("document.querySelector('.tripmap').scrollIntoView({block: 'center'})")
    cdp.sleep(300)
    snap(cdp, "375")
    layout(cdp, "trip five points 375px")
    day = cdp.value(CONTRAST)
    run.check("plot: every number on its dot has 7:1 contrast, day", day >= 7, f"{day:.2f}")
    run.set_env(cdp, 1280, "light", False)
    cdp.sleep(400)
    layout(cdp, "trip five points 1280px")
    snap(cdp, "1280")
    run.set_env(cdp, 375, "dark", False)
    cdp.sleep(300)
    layout(cdp, "trip five points 375px night")
    night = cdp.value(CONTRAST)
    run.check("plot: every number on its dot has 7:1 contrast, night", night >= 7, f"{night:.2f}")
    snap(cdp, "375-night")

    # Hebrew: the page mirrors, the plot stays the same picture.
    run.set_env(cdp, 375, "light", False)
    tid = cdp.value("location.hash")
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang=he{tid}")
    run.wait_ready(cdp, base)
    cdp.sleep(900)
    run.check("hebrew: the page is right to left with the plot and its five circles", cdp.value("document.documentElement.dir") == "rtl" and cdp.value("document.querySelectorAll('.tripmap__dot').length") == 5)
    layout(cdp, "trip five points 375px hebrew")
    snap(cdp, "375-he")
    words_kept(cdp, base, tid)
    long_trip(cdp, base)


def words_kept(cdp, base, tid):
    """Words typed on a trip survive a reload, a slow place and a server that is down."""
    box = "document.getElementById('trip-note').value"
    rows = "document.querySelector('.trip-points').textContent"
    sent = len(POSTS)
    story_flow.open_page(cdp, base, tid[1:])
    story_flow.tap(cdp, "#trip-note")
    cdp.call("Input.insertText", text="Half a thought")
    story_flow.open_page(cdp, base, "entry")
    run.check("words: a half-typed trip note does not turn up in a new story", cdp.value("document.getElementById('story').value") == "")
    story_flow.open_page(cdp, base, tid[1:])
    run.check("words: after a reload they are back in the trip's box and not yet a note", cdp.value(box) == "Half a thought" and "Half a thought" not in cdp.value(rows), cdp.value(box))
    cdp.value("window.__hold = true")
    story_flow.tap(cdp, ".trip-now")
    run.check("slow place: the page says what it is doing and the words are still in the box", cdp.value(box) == "Half a thought" and bool(cdp.value("document.querySelector('.status').textContent")))
    story_flow.open_page(cdp, base, tid[1:])
    run.check("slow place: a reload during the wait loses nothing", cdp.value(box) == "Half a thought" and len(POSTS) == sent, cdp.value(box))
    cdp.value("window.__hold = true")
    tapped = int(time.time())
    story_flow.tap(cdp, ".trip-now")
    cdp.sleep(3500)
    cdp.value("window.__hold = false; window.__release()")
    cdp.sleep(1000)
    last = POSTS[-1]
    run.check("slow place: the note is sent once, with the place and the time of the tap", len(POSTS) == sent + 1 and last["text"] == "Half a thought" and "lat" in last and last["noted_at"] - tapped <= 2, f"{last} tapped {tapped}")
    run.check("slow place: the box is empty and ready for the next note", cdp.value(box) == "" and cdp.value("!document.getElementById('trip-note').readOnly && !document.querySelector('.trip-now').disabled") is True)
    DOWN["on"] = True
    story_flow.tap(cdp, "#trip-note")
    cdp.call("Input.insertText", text="No signal here")
    story_flow.tap(cdp, ".trip-now")
    cdp.sleep(900)
    run.check("no signal: the note is listed as waiting", "No signal here" in cdp.value(rows) and "Waiting" in cdp.value(rows), cdp.value(rows)[-200:])
    DOWN["on"] = False
    for turn in ("first", "second"):  # the second upload proves the screen keeps listening
        cdp.value("import('/js/lib/store.js').then((m) => { m.syncDrafts(); return 1; })", wait=True)
        cdp.sleep(1200)
        run.check(f"no signal: the {turn} later upload updates the list by itself", "Waiting" not in cdp.value(rows) and "No signal" in cdp.value(rows), cdp.value(rows)[-200:])
        if turn == "first":
            DOWN["on"] = True
            story_flow.tap(cdp, "#trip-note")
            cdp.call("Input.insertText", text="No signal again")
            story_flow.tap(cdp, ".trip-now")
            cdp.sleep(900)
            run.check("no signal: the next note waits too", "Waiting" in cdp.value(rows))
            DOWN["on"] = False


def long_trip(cdp, base):
    """More notes than one page of the server's answer."""
    tid = "LONGTRIPAAAAAAAAAAAAAA"
    COLLECTIONS[tid] = {"id": tid, "type": "trip", "title": "A long way round"}
    for i in range(130):
        nid = f"LONGNOTE{i:03d}AAAAAAAAAAA"
        NOTES[nid] = {"id": nid, "collection_id": tid, "occurred_at": "2026-11-01", "excerpt": f"Long note {i:03d}", "lat": None, "lng": None, "place": None, "created_at": 1790000000 + i * 60}
    story_flow.open_page(cdp, base, f"trip?id={tid}")
    cdp.sleep(600)
    text = cdp.value("document.querySelector('.trip-points').textContent")
    run.check("long trip: all 130 notes are listed, the oldest first", cdp.value("document.querySelectorAll('.trip-points li').length") == 130 and text.find("Long note 000") < text.find("Long note 129") and "Long note 000" in text)
    run.check("long trip: each note says its day", "November" in text, text[:80])
    wrap = cdp.value("import('/js/lib/tripmap.js').then((m) => m.project([{ lat: -17.8, lng: 178.4 }, { lat: -17, lng: 179.9 }, { lat: -13.8, lng: -171.8 }]).map((p) => p.x))", wait=True)
    run.check("plot: a trip across the 180 degree line runs the short way, west to east", bool(wrap) and wrap[0] < wrap[1] < wrap[2], str(wrap))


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
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
