#!/usr/bin/env python3
"""First-view test (B4-DESKTOP-FIX): the top of Home, as a person first sees it.

On 2026-12-16 a change squeezed the Home title to one letter per line from 768 px up, and every other check
passed: nothing looked at the height of the header or at what is above the fold. This test does, at phone, tablet
and desktop widths, in English and Hebrew, signed out and in:
  - the title is one line and not clipped;
  - no two parts of the header overlap, and nothing leaves the window sideways;
  - at the normal text size, "Tell a story" is wholly inside the first screen (900 px tall, 812 px on a phone).
The largest text size is measured too, without the first-screen rule (bigger text needs more room).

The self-test puts the old fault back and must see it. Server and data: the stub in run.py (invented data).
Python 3.9, standard library only. Exit 1 on any failure. Usage: python3 -I scripts/screens/first_view_test.py
"""
import http.server
import json
import mimetypes
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run  # noqa: E402
from cdp import start_chrome, stop_chrome  # noqa: E402

WIDTHS = (375, 768, 1024, 1280, 1440, 1920)
# A planted style sheet with the effect of the old fault (no room left for the title), whatever the layout is today.
OLD_FAULT = """(() => { const s = new CSSStyleSheet();
  s.replaceSync('.masthead{inline-size:0 !important;padding-inline:0 !important;overflow-wrap:anywhere !important}');
  document.adoptedStyleSheets = [s]; return true; })()"""
MEASURE = """(() => {
  const box = (q) => { const r = document.querySelector(q).getBoundingClientRect();
    return {l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY}; };
  const title = document.querySelector('.masthead__title');
  const range = document.createRange(); range.selectNodeContents(title.lastChild); // the name only: the logo beside it sits at its own height
  const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  const parts = ['.masthead__title', '.masthead__tagline', ...[...document.querySelectorAll('.foot > *')]
    .map((n, i) => { n.dataset.part = i; return `.foot > [data-part="${i}"]`; })]
    .filter((q) => document.querySelector(q).getClientRects().length);
  const overlaps = [];
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { const x = box(a), y = box(b);
    if (Math.min(x.r, y.r) - Math.max(x.l, y.l) > 1 && Math.min(x.b, y.b) - Math.max(x.t, y.t) > 1) overlaps.push(a + ' and ' + b); }));
  const start = box('#main .emblem');
  const q = box('#main .ask a.btn'), acct = document.querySelector('.account__state').getBoundingClientRect();
  return {askEnd: Math.round(q.b), acctVisible: acct.height > 0 && acct.top < innerHeight, lines, clipped: title.scrollWidth > title.clientWidth + 1, overlaps, start: Math.round(start.t), end: Math.round(start.b),
    sideways: document.documentElement.scrollWidth - innerWidth, height: innerHeight, width: Math.round(title.getBoundingClientRect().width)};
})()"""


def open_home(cdp, base, width, lang, size):
    """Open Home fresh at one width, language and text size."""
    run.set_env(cdp, width, "light", False)
    if 700 < width < 800:  # run.py gives a tablet the height of a phone; the rule here is a 900 px screen
        cdp.call("Emulation.setDeviceMetricsOverride", width=width, height=900, deviceScaleFactor=2, mobile=True)
    cdp.call("Page.navigate", url="about:blank")
    cdp.sleep(100)
    cdp.call("Page.navigate", url=f"{base}/?lang={lang}#home")
    run.wait_ready(cdp, base)
    cdp.value(f"document.querySelectorAll('.foot .textsize button')[{size}].click()")  # remembered, so set it every time
    cdp.sleep(300)


def flow(cdp, base):
    """Measure every combination."""
    for signed in (False, True):
        run.STATE["signed_in"] = signed
        for width in WIDTHS:
            for lang in ("en", "he"):
                for size in (0, 2):
                    open_home(cdp, base, width, lang, size)
                    m = cdp.value(MEASURE)
                    tag = f"Home {'in' if signed else 'out'} {width}px {lang}{' largest text' if size else ''}"
                    seen = json.dumps(m)[:400]
                    run.check(f"{tag}: title is one whole line", m["lines"] == 1 and not m["clipped"], seen)
                    run.check(f"{tag}: header parts do not overlap", not m["overlaps"] and m["sideways"] <= 0, seen)
                    if not size:
                        run.check(f"{tag}: account state is in the first screen", m["acctVisible"], seen)
                        if width == 375:  # today's question, with its button, on the first phone screen
                            run.check(f"{tag}: today's question is in the first screen", m["askEnd"] <= m["height"], seen)
                        run.check(f"{tag}: Tell a story is in the first screen", m["end"] <= m["height"], seen)


ROOF = """(() => { const b = document.querySelector('.seaside .ask').getBoundingClientRect(), r = document.querySelector('.scene .scene-roof').getBoundingClientRect();
  return Math.round(Math.max(0, Math.min(Math.min(b.right, r.right) - Math.max(b.left, r.left), Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top))) * 10) / 10; })()"""


LONG_QUESTION = "(() => { document.querySelector('.seaside .ask__text').textContent = 'What is a song that belongs to a certain year of your life, and why?'; return true; })()"

# The browser bar (the theme-color that applies to this scheme) and the ground the page is drawn on, both as rgb().
BAR = """(() => { const meta = [...document.querySelectorAll('meta[name=theme-color]')].find((m) => matchMedia(m.media).matches);
  const probe = document.createElement('i'); probe.style.color = meta.content; document.body.append(probe);
  const bar = getComputedStyle(probe).color; probe.remove();
  return {bar, page: getComputedStyle(document.querySelector('.seaside') || document.body).backgroundColor}; })()"""

# The focused skip link with its ring: does it leave the window, and does it cross the stripe band?
RING = """(() => { const a = document.querySelector('.skip'); a.focus({focusVisible: true});
  const cs = getComputedStyle(a), r = a.getBoundingClientRect(), o = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
  const s = document.querySelector('.stripes')?.getBoundingClientRect();
  return {focused: document.activeElement === a && a.matches(':focus-visible'), ring: o, top: r.top - o, bottom: r.bottom + o,
    left: r.left - o, right: r.right + o, width: document.documentElement.clientWidth,
    stripesTop: s ? s.top : null, stripesBottom: s ? s.bottom : null}; })()"""


def bar(cdp, base):
    """The browser bar is the colour of the page under it, day and night, also after moving between screens."""
    run.STATE["signed_in"] = False
    for scheme in ("light", "dark"):
        run.set_env(cdp, 375, scheme, False)
        cdp.call("Page.navigate", url="about:blank")
        cdp.sleep(100)
        cdp.call("Page.navigate", url=f"{base}/?lang=en#home")
        run.wait_ready(cdp, base)
        for screen in ("home", "about", "home", "timeline", "signin", "entry", "collections", "account", "privacy"):
            cdp.value(f"location.hash = '#{screen}'")
            cdp.sleep(600)
            m = cdp.value(BAR)
            run.check(f"browser bar matches the page: {screen} {scheme}", m["bar"] == m["page"], json.dumps(m))
        cdp.call("Page.navigate", url=f"{base}/404.html")
        cdp.sleep(600)
        m = cdp.value(BAR)
        run.check(f"browser bar matches the page: 404 {scheme}", m["bar"] == m["page"], json.dumps(m))


def skip_ring(cdp, base):
    """The focus ring of the skip link on About is whole and stays clear of the stripe band."""
    run.STATE["signed_in"] = False
    for width in (320, 375, 1440):
        for lang in ("en", "he"):
            for size in (0, 2):
                open_home(cdp, base, width, lang, size)
                cdp.value("location.hash = '#about'")
                cdp.sleep(600)
                cdp.value("scrollTo(0, 0)")
                m = cdp.value(RING)
                tag = f"About {width}px {lang}{' 200% text' if size else ''}: skip link ring"
                run.check(f"{tag} is shown whole", m["focused"] and m["top"] >= 0 and m["left"] >= 0 and m["right"] <= m["width"], json.dumps(m))
                run.check(f"{tag} is clear of the stripes", m["bottom"] <= m["stripesTop"] or m["top"] >= m["stripesBottom"], json.dumps(m))
    open_home(cdp, base, 375, "en", 0)


def narrow(cdp, base):
    """Narrow phones: the question bubble stays off the roof, and the name stays on one line at 200% text."""
    run.STATE["signed_in"] = False
    for width in (320, 375, 390, 430, 600, 768, 1024, 1280, 1440):
        for lang in ("en", "he"):
            for size in (0, 2):
                open_home(cdp, base, width, lang, size)
                m = cdp.value(MEASURE)
                tag = f"Home {width}px {lang}{' 200% text' if size else ''}"
                cdp.value(LONG_QUESTION)  # the day's question changes; the widest bubble must not depend on the date
                roof = cdp.value(ROOF)
                run.check(f"{tag}: the question bubble does not overlap the roof", roof == 0, f"{roof} px")
                run.check(f"{tag}: the name is one whole line", m["lines"] == 1 and not m["clipped"] and m["sideways"] <= 0, json.dumps(m)[:300])
    open_home(cdp, base, 375, "en", 0)


def self_test(cdp, base):
    """The old fault, planted, must be seen."""
    run.STATE["signed_in"] = False
    open_home(cdp, base, 1440, "en", 0)
    cdp.value(OLD_FAULT)
    m = cdp.value(MEASURE)
    run.check("self-test: the one-letter title of PR 132 is seen", m["lines"] > 1 and m["end"] > m["height"], json.dumps(m)[:400])


def main():
    """Run the test; return the exit code."""
    mimetypes.add_type("application/javascript", ".js")
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), run.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    proc, profile, cdp = start_chrome()
    try:
        for d in ("Page", "Runtime"):
            cdp.call(d + ".enable")
        self_test(cdp, base)
        flow(cdp, base)
        narrow(cdp, base)
        bar(cdp, base)
        skip_ring(cdp, base)
    finally:
        stop_chrome(proc, profile)
        srv.shutdown()
    print(f"\n{sum(1 for _, ok in run.ROWS if ok)} of {len(run.ROWS)} checks passed")
    return 1 if run.FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
