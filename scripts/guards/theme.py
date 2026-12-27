"""theme: the browser bar colour in the pages and the manifest is the seaside sky in tokens.css.

Why: the screens moved to the seaside look and the theme-color values stayed cream, set by hand in three files.
"""
import json
import re

from .common import SITE

NAME = "theme"


def run():
    tokens = SITE / "css" / "tokens.css"
    if not tokens.exists():
        return []
    sky = re.findall(r"--seaside-sky:\s*(#[0-9A-Fa-f]{6})", tokens.read_text(encoding="utf-8"))
    if len(sky) != 2:
        return ["site/css/tokens.css: expected --seaside-sky twice (day, night)"]
    errs = []
    for name in ("index.html", "404.html"):
        found = dict((scheme, colour) for colour, scheme in re.findall(
            r'<meta name="theme-color" content="(#[0-9A-Fa-f]{6})" media="\(prefers-color-scheme: (light|dark)\)">',
            (SITE / name).read_text(encoding="utf-8")))
        if found != {"light": sky[0], "dark": sky[1]}:
            errs.append(f"site/{name}: theme-color is {found}, the sky is day {sky[0]} and night {sky[1]}")
    # The manifest holds one value only: the day sky. background_color stays the icon's navy.
    got = json.loads((SITE / "manifest.webmanifest").read_text(encoding="utf-8")).get("theme_color")
    if got != sky[0]:
        errs.append(f"site/manifest.webmanifest: theme_color is {got}, the day sky is {sky[0]}")
    return errs
