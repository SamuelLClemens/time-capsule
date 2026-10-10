"""rtl: CSS uses logical directions only.

Why: Hebrew and Arabic ship at launch, and physical CSS directions (margin-left, text-align: right) break
right-to-left layouts.
"""
import re

from .common import CSS_DIRS, files, rel

NAME = "rtl"
PHYSICAL = re.compile(
    r"(?<![\w-])(?:margin|padding|border)-(?:left|right)\b"
    r"|(?<![\w-])(?:left|right)\s*:"
    r"|\b(?:text-align|float|clear)\s*:\s*(?:left|right)\b"
    r"|\bborder-(?:top|bottom)-(?:left|right)-radius\b")
RTL_OK = "rtl-ok"                          # e.g. print page geometry, where physical sides are meant


def run():
    errs = []
    for f in files(CSS_DIRS, ".css"):
        text = f.read_text(encoding="utf-8", errors="replace")
        raw = text.splitlines()
        # Blank out comments but keep line numbers, so commented-out rules do not count.
        code = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S).splitlines()
        for n, line in enumerate(code, 1):
            if RTL_OK in raw[n - 1]:
                continue
            m = PHYSICAL.search(line)
            if m:
                errs.append(f"{rel(f)}:{n}: '{m.group(0).strip()}' is a physical direction; "
                            "use a logical property (margin-inline-start, inset-inline-end, text-align: start)")
    return errs
