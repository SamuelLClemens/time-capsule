"""theme: the browser bar colour is the ground of the page under it, as written in tokens.css: the seaside sky for
index.html and the manifest, the paper (--bg) for 404.html and, in index.html's data-paper, for the old screens.

Why: the screens moved to the seaside look and the theme-color values stayed cream, set by hand in three files; then
the old screens and the 404 page sat under a sky bar.
"""
import json
import re

from .common import SITE

NAME = "theme"


def run():
    tokens = SITE / "css" / "tokens.css"
    if not tokens.exists():
        return []
    text = tokens.read_text(encoding="utf-8")
    sky = re.findall(r"--seaside-sky:\s*(#[0-9A-Fa-f]{6})", text)
    paper = re.findall(r"--bg:\s*(#[0-9A-Fa-f]{6})", text)
    if len(sky) != 2 or len(paper) != 2:
        return ["site/css/tokens.css: expected --seaside-sky and --bg twice each (day, night)"]
    errs = []
    for name, want in (("index.html", sky), ("404.html", paper)):
        page = (SITE / name).read_text(encoding="utf-8")
        metas = re.findall(r'<meta name="theme-color" content="(#[0-9A-Fa-f]{6})" media="\(prefers-color-scheme: (light|dark)\)"'
                           r'(?: data-paper="(#[0-9A-Fa-f]{6})")?>', page)
        found = {scheme: colour for colour, scheme, _ in metas}
        if found != {"light": want[0], "dark": want[1]}:
            errs.append(f"site/{name}: theme-color is {found}, the page is day {want[0]} and night {want[1]}")
        if name == "index.html" and {scheme: old for _, scheme, old in metas} != {"light": paper[0], "dark": paper[1]}:
            errs.append(f"site/{name}: data-paper must be day {paper[0]} and night {paper[1]}")
    # The manifest holds one value only: the day sky. background_color stays the icon's navy.
    got = json.loads((SITE / "manifest.webmanifest").read_text(encoding="utf-8")).get("theme_color")
    if got != sky[0]:
        errs.append(f"site/manifest.webmanifest: theme_color is {got}, the day sky is {sky[0]}")
    return errs
