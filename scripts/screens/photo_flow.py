#!/usr/bin/env python3
"""Photo flow test (slice 9b): add photos to a saved story at 375 px in headless Chrome, signed in, English, day.

Against a stateful local stub (invented data, 127.0.0.1 only) it proves, in a real browser:
  - before the first save the photos part only says to save first, and has no Add button;
  - after Save the Add button and an unticked "keep the place" box appear;
  - a picture made in the page, with a real EXIF block (date and GPS) inserted, is uploaded as a clean JPEG:
    the stub receives no EXIF, no other metadata segment, the date from the original, and no place while the box is off;
  - with the box ticked the place from the original is sent (5 decimals);
  - the stored copy displays (the image decodes) with its date and an alt text, and Remove erases it;
  - for a child's profile the place box is absent;
  - the timeline shows each story's photos, lazy loaded, from the media route, with a text alternative, and a
    story without photos shows none; at 375 and 1440 px there is no sideways scroll;
  - 0 px sideways scroll and no tap target under 64 px with photos showing.
Python 3.9, standard library only. Usage: python3 -I scripts/screens/photo_flow.py   (CHROME=/path to pick a browser)
"""
import base64
import http.server
import json
import mimetypes
import re
import struct
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
import story_flow  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

OFFLINE = {"on": False, "status": 503}  # while on, the media upload answers this status
PHOTOS = {}      # id -> {"fields": {...}, "bytes": b"..."}
STORIES = story_flow.STORIES


def exif_app1():
    """A little-endian EXIF APP1 segment: DateTimeOriginal 2019:07:04 and GPS 10 N, 20 E."""
    def ent(tag, typ, count, val):
        return struct.pack("<HHI", tag, typ, count) + val
    date = b"2019:07:04 10:11:12\x00"
    ifd0_len = 2 + 2 * 12 + 4
    exif_at, gps_at = 8 + ifd0_len, 8 + ifd0_len + 2 + 12 + 4
    data_at = gps_at + 2 + 4 * 12 + 4
    ifd0 = struct.pack("<H", 2) + ent(0x8769, 4, 1, struct.pack("<I", exif_at)) + ent(0x8825, 4, 1, struct.pack("<I", gps_at)) + struct.pack("<I", 0)
    exif = struct.pack("<H", 1) + ent(0x9003, 2, len(date), struct.pack("<I", data_at)) + struct.pack("<I", 0)
    lat_at, lng_at = data_at + len(date), data_at + len(date) + 24
    rat = lambda d: struct.pack("<IIIIII", d, 1, 0, 1, 0, 1)  # noqa: E731
    gps = struct.pack("<H", 4) + ent(1, 2, 2, b"N\x00\x00\x00") + ent(2, 5, 3, struct.pack("<I", lat_at)) + ent(3, 2, 2, b"E\x00\x00\x00") + ent(4, 5, 3, struct.pack("<I", lng_at)) + struct.pack("<I", 0)
    tiff = b"II" + struct.pack("<HI", 42, 8) + ifd0 + exif + gps + date + rat(10) + rat(20)
    body = b"Exif\x00\x00" + tiff
    return b"\xff\xe1" + struct.pack(">H", len(body) + 2) + body


def parse_multipart(body, ctype):
    """Fields and the file bytes of a multipart/form-data body (enough for the stub)."""
    boundary = re.search(r"boundary=(.+)$", ctype).group(1).encode()
    fields, blob = {}, b""
    for part in body.split(b"--" + boundary):
        if b"\r\n\r\n" not in part:
            continue
        head, _, value = part.partition(b"\r\n\r\n")
        value = value[:-2] if value.endswith(b"\r\n") else value
        name = re.search(rb'name="([^"]+)"', head).group(1).decode()
        if b"filename=" in head:
            blob = value
        else:
            fields[name] = value.decode()
    return fields, blob


class Flow(story_flow.Flow):
    """The story stub plus a stateful /api/media."""

    def api(self, path):
        if path == "/api/media" and self.command == "POST":
            n = int(self.headers.get("Content-Length") or 0)
            if OFFLINE["on"]:
                self.rfile.read(n)
                return self.send(OFFLINE["status"], {"error": "unavailable"})
            fields, blob = parse_multipart(self.rfile.read(n), self.headers.get("Content-Type", ""))
            PHOTOS[fields["id"]] = {"fields": fields, "bytes": blob}
            return self.send(200, {"photo": self.row(fields["id"])})
        if path == "/api/entries" and self.command == "GET":  # like the real one: each story names its photo ids
            rows = [{"id": e["id"], "occurred_at": e["occurred_at"], "excerpt": e["text"], "created_at": 1,
                     "photos": [i for i, p in PHOTOS.items() if p["fields"].get("entry_id") == e["id"]]} for e in STORIES.values()]
            return self.send(200, {"entries": rows + [{"id": "NOPHOTOSSTORY000", "occurred_at": "2001", "excerpt": "A made-up story without pictures.", "created_at": 1, "photos": []}]})
        if path == "/api/media":
            return self.send(200, {"photos": [self.row(i) for i in PHOTOS]})
        if path.startswith("/api/media/"):
            pid = path.split("/")[-1]
            if pid not in PHOTOS:
                return self.send(404, {"error": "not found"})
            if self.command == "DELETE":
                del PHOTOS[pid]
                return self.send(200, {"ok": True})
            return self.send(200, PHOTOS[pid]["bytes"], "image/jpeg")
        return super().api(path)

    def row(self, pid):
        f = PHOTOS[pid]["fields"]
        return {"id": pid, "entry_id": f.get("entry_id"), "bytes": len(PHOTOS[pid]["bytes"]), "width": 64, "height": 48,
                "taken_at": f.get("taken_at"), "lat": float(f["lat"]) if "lat" in f else None, "lng": float(f["lng"]) if "lng" in f else None}


def metadata_segments(blob):
    """Marker bytes of every metadata segment (APP1 to APP15, comment) in a JPEG."""
    found, p = [], 2
    while p + 4 <= len(blob) and blob[p] == 0xFF and blob[p + 1] != 0xDA:
        m, n = blob[p + 1], struct.unpack(">H", blob[p + 2:p + 4])[0]
        if 0xE1 <= m <= 0xEF or m == 0xFE:
            found.append(m)
        p += 2 + n
    return found


ADD = r"""(async (exifB64) => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 48;
  const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 64, 48);
  const raw = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
  const exif = Uint8Array.from(atob(exifB64), (ch) => ch.charCodeAt(0));
  const out = new Uint8Array(raw.length + exif.length);
  out.set(raw.subarray(0, 2)); out.set(exif, 2); out.set(raw.subarray(2), 2 + exif.length);
  const dt = new DataTransfer(); dt.items.add(new File([out], 'IMG_0001.jpg', { type: 'image/jpeg' }));
  const input = document.getElementById('photo-file'); input.files = dt.files;
  input.dispatchEvent(new Event('change'));
})"""


def add_photo(cdp):
    """Choose one picture that carries EXIF, as a phone would."""
    cdp.value(f"{ADD}({json.dumps(base64.b64encode(exif_app1()).decode())})")
    for _ in range(40):
        cdp.sleep(250)
        if cdp.value("document.querySelector('.status').textContent").startswith(("Photos added", "One photo", "This file")):
            break


def flow(cdp, base):
    """The whole flow."""
    run.USER["profiles"][0]["kind"] = "adult"
    run.STATE["signed_in"] = True
    run.set_env(cdp, 375, "light", False)
    story_flow.open_page(cdp, base, "home")
    cdp.value("localStorage.clear()")
    story_flow.open_page(cdp, base, "entry")
    run.check("before save: says to save the story first", "Save the story first" in (cdp.value("document.querySelector('.photos').textContent") or ""))
    run.check("before save: no Add button", cdp.value("[...document.querySelectorAll('.photos button')].length") == 0)
    cdp.call("Input.insertText", text="A made-up story with pictures.")
    cdp.sleep(300)
    story_flow.tap(cdp, "button.btn--primary")
    cdp.sleep(1200)
    story_flow.unfold(cdp, "fold--photos")
    run.check("after save: the Add button is there", cdp.value("[...document.querySelectorAll('.photos button')].map(b => b.textContent).join('|')") == "Add photos")
    run.check("after save: the place box is there and off", cdp.value("(() => { const t = document.getElementById('photo-place'); return !!t && t.checked === false && !t.closest('[hidden]'); })()") is True)
    add_photo(cdp)
    run.check("upload: one photo reached the server", len(PHOTOS) == 1, str(len(PHOTOS)))
    one = next(iter(PHOTOS.values()), {"fields": {}, "bytes": b""})
    run.check("upload: it is a JPEG and carries no EXIF or other metadata", one["bytes"][:2] == b"\xff\xd8" and b"Exif" not in one["bytes"] and not metadata_segments(one["bytes"]), str(metadata_segments(one["bytes"])))
    run.check("upload: the date from the original was read (2019-07-04)", one["fields"].get("taken_at") == "2019-07-04", str(one["fields"]))
    run.check("upload: no place was sent while the box is off", "lat" not in one["fields"] and "lng" not in one["fields"], str(one["fields"]))
    run.check("upload: it belongs to the saved story", one["fields"].get("entry_id") in STORIES)
    # The picture loads lazily (loading="lazy"), so a person scrolls to it first; the writing helper above it can push it far down.
    cdp.value("document.querySelector('.photo__img').scrollIntoView()")
    cdp.sleep(600)
    run.check("show: the stored copy displays", cdp.value("(() => { const i = document.querySelector('.photo__img'); return !!i && i.complete && i.naturalWidth > 0; })()") is True)
    run.check("show: it has an alt text and its date", cdp.value("document.querySelector('.photo__img').alt.startsWith('Photo 1')") is True and "2019" in (cdp.value("document.querySelector('.photo__when').textContent") or ""))
    story_flow.tap(cdp, "#photo-place")
    run.check("place: the box is ticked by a tap", cdp.value("document.getElementById('photo-place').checked") is True)
    add_photo(cdp)
    sent = [p["fields"] for p in PHOTOS.values() if "lat" in p["fields"]]
    run.check("place: with the box ticked the place from the original is sent", len(sent) == 1 and sent[0]["lat"] == "10.00000" and sent[0]["lng"] == "20.00000", str(sent))
    shot = cdp.call("Page.captureScreenshot", format="png")
    Path(sys.argv[1] if len(sys.argv) > 1 else "/dev/null").write_bytes(base64.b64decode(shot["data"])) if len(sys.argv) > 1 else None
    m = cdp.value(run.MEASURE)
    run.check("layout: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
    story_flow.tap(cdp, ".photo button")
    cdp.sleep(600)
    run.check("remove: one photo is gone and the list shows one", len(PHOTOS) == 1 and cdp.value("document.querySelectorAll('.photo').length") == 1)
    # Offline: the photo is kept in IndexedDB, said so plainly, and uploaded when the connection returns.
    before = len(PHOTOS)
    OFFLINE["on"] = True
    cdp.value("document.getElementById('photo-place').checked && document.getElementById('photo-place').click()")
    add_photo(cdp)
    cdp.sleep(600)
    idb = "new Promise((r) => { const q = indexedDB.open('be4now-outbox'); q.onsuccess = () => { const g = q.result.transaction('photos').objectStore('photos').count(); g.onsuccess = () => r(g.result); }; q.onerror = () => r(-1); })"
    run.check("offline: the photo waits in IndexedDB and the server has no new one", cdp.value(idb, wait=True) == 1 and len(PHOTOS) == before, str(len(PHOTOS)))
    run.check("offline: the person is told it is kept and will be added", "kept on this device" in (cdp.value("document.querySelector('.status').textContent") or ""))
    run.check("offline: the list shows one photo waiting", "Photos waiting to upload: 1" in (cdp.value("document.querySelector('.photos__grid').textContent") or ""))
    OFFLINE["on"] = False
    cdp.value("window.dispatchEvent(new Event('online'))")
    for _ in range(20):
        cdp.sleep(250)
        if len(PHOTOS) == before + 1:
            break
    run.check("online: the waiting photo is uploaded once and the queue is empty", len(PHOTOS) == before + 1 and cdp.value(idb, wait=True) == 0, str(len(PHOTOS)))
    cdp.sleep(500)
    run.check("online: the list now shows it and no waiting line", cdp.value("document.querySelectorAll('.photo').length") == before + 1 and "waiting" not in (cdp.value("document.querySelector('.photos__grid').textContent") or ""))
    # A rate limit keeps the photo; a final refusal is shown to the person and goes only when they say so.
    OFFLINE.update(on=True, status=429)
    add_photo(cdp)
    cdp.sleep(600)
    run.check("rate limit: the photo waits on the device", cdp.value(idb, wait=True) == 1)
    OFFLINE["status"] = 400
    cdp.value("window.dispatchEvent(new Event('online'))")
    cdp.sleep(1500)
    grid = "(document.querySelector('.photos__grid').textContent || '')"
    run.check("refused: the photo is still on the device and the screen says so", cdp.value(idb, wait=True) == 1 and "could not be added to this story: 1" in cdp.value(grid))
    run.check("refused: it can be tried again or removed", cdp.value(f"{grid}.includes('Try adding them again') && {grid}.includes('Remove them from this device')") is True)
    cdp.value("document.querySelector('.photos__grid .btn--danger').click()")
    cdp.sleep(900)
    run.check("refused: removing empties the queue and the line goes", cdp.value(idb, wait=True) == 0 and "could not be added" not in cdp.value(grid))
    # Waiting photos take places: with 20 waiting on the device, no more are accepted.
    OFFLINE["status"] = 503
    fill = ("new Promise((r) => { const q = indexedDB.open('be4now-outbox'); q.onsuccess = () => { const t = q.result.transaction('photos', 'readwrite'); const s = t.objectStore('photos');"
            f" for (let i = 0; i < 20; i++) s.put({{ id: 'waiting-photo-' + (100 + i), entryId: {json.dumps(next(iter(STORIES)))}, blob: new Blob(['x']), takenAt: null, place: null, queuedAt: i }});"
            " t.oncomplete = () => { window.dispatchEvent(new CustomEvent('tc:photos-synced')); r(true); }; }; })")
    cdp.value(fill, wait=True)
    cdp.sleep(900)
    add_photo(cdp)
    run.check("limit: waiting photos count toward the 20", "most photos" in cdp.value("document.querySelector('.status').textContent") and cdp.value(idb, wait=True) == 20)
    cdp.value("new Promise((r) => { const q = indexedDB.open('be4now-outbox'); q.onsuccess = () => { const t = q.result.transaction('photos', 'readwrite'); t.objectStore('photos').clear(); t.oncomplete = () => { window.dispatchEvent(new CustomEvent('tc:photos-synced')); r(true); }; }; })", wait=True)
    cdp.sleep(900)
    OFFLINE.update(on=False, status=503)
    for width in (375, 1440):
        run.set_env(cdp, width, "light", False)
        story_flow.open_page(cdp, base, "timeline")
        cdp.value("document.querySelector('.entry-link__photos')?.scrollIntoView()")
        cdp.sleep(700)
        imgs = cdp.value("[...document.querySelectorAll('.entry-link__photos img')].map((i) => [i.getAttribute('src'), i.alt, i.loading, i.naturalWidth > 0, i.getBoundingClientRect().width])") or []
        want = sorted(f"/api/media/{i}" for i in PHOTOS)
        run.check(f"timeline {width}px: every photo of the story is shown from the media route", sorted(i[0] for i in imgs) == want, str(imgs))
        run.check(f"timeline {width}px: lazy, decoded, small, each with its own text alternative",
                  bool(imgs) and all(i[2] == "lazy" and i[3] and 0 < i[4] <= 128 for i in imgs) and [i[1] for i in imgs] == [f"Photo {n} of {len(imgs)}" for n in range(1, len(imgs) + 1)], str(imgs))
        run.check(f"timeline {width}px: a story without photos has no photo strip", cdp.value("document.querySelectorAll('.entry-link').length") == len(STORIES) + 1 and cdp.value("document.querySelectorAll('.entry-link__photos').length") == 1)
        m = cdp.value(run.MEASURE)
        run.check(f"timeline {width}px: sideways scroll 0 px, tap targets under 64 px = 0", m["sideways"] == 0 and not m["small"], json.dumps(m)[:300])
        if len(sys.argv) > 1:
            Path(f"{sys.argv[1]}.{width}.png").write_bytes(base64.b64decode(cdp.call("Page.captureScreenshot", format="png")["data"]))
    run.set_env(cdp, 375, "light", False)
    run.USER["profiles"][0]["kind"] = "child"
    story_flow.open_page(cdp, base, f"entry?id={next(iter(STORIES))}")
    cdp.sleep(600)
    story_flow.change(cdp, "fold--photos")
    run.check("child profile: the sheet was left for the writing screen", cdp.value("!!document.querySelector('.fold--photos[open]')"))
    run.check("child profile: the Add button shows but the place box is absent", cdp.value("!!document.querySelector('.photos button') && !document.getElementById('photo-place').offsetParent") is True)
    run.USER["profiles"][0]["kind"] = "self"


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
