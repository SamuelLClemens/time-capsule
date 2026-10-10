"""size: JS and CSS files stay small enough to change without reading a monolith.

Why: main.js grew to 13,753 lines and took three weeks to split (Mekong); Nomadic Almanac's style.css is
127 KB in one file.
"""
from .common import CSS_DIRS, JS_DIRS, files, rel

NAME = "size"
MAX_LINES = 1500                           # file-size ceiling for source files
LINE_LIMITS = {"site/js/app.js": 300}      # the router stays small
SIZE_EXEMPT = ("site/js/vendor/",)         # third-party code


def run():
    errs = []
    for f in list(files(JS_DIRS, ".js")) + list(files(CSS_DIRS, ".css")):
        r = rel(f)
        if r.startswith(SIZE_EXEMPT):
            continue
        n = sum(1 for _ in f.open(encoding="utf-8", errors="replace"))
        limit = LINE_LIMITS.get(r, MAX_LINES)
        if n > limit:
            errs.append(f"{r}: {n} lines > {limit}; split by feature before adding more")
    return errs
