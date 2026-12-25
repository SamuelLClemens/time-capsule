"""contrast: the colour tokens meet the accessibility floor, day and night.

Why: the floor in CLAUDE.md (7:1 text, 4.5:1 large bold text, 3:1 graphics) is easy to break with one edited
hex value, and nobody notices by eye. This reads site/css/tokens.css and measures every pair that matters.
"""
import re

from .common import SITE

NAME = "contrast"

TEXT, LARGE, GRAPHIC = 7.0, 4.5, 3.0

# (foreground token, background token, required ratio)
PAIRS = [
    ("ink", "bg", TEXT), ("ink", "surface", TEXT), ("ink", "surface-2", TEXT),
    ("ink-soft", "bg", TEXT), ("ink-soft", "surface", TEXT), ("ink-soft", "surface-2", TEXT),
    ("accent-text", "bg", TEXT), ("accent-text", "surface", TEXT),
    ("teal-text", "bg", TEXT), ("teal-text", "surface", TEXT),
    ("danger-text", "bg", TEXT), ("danger-text", "surface", TEXT),
    ("action-label", "action-fill", LARGE),       # button labels are 24px bold
    ("danger-label", "danger-fill", LARGE),
    # Filled buttons always carry an ink border, so their edge is ink on the ground (checked above).
    ("border-strong", "bg", GRAPHIC), ("border-strong", "surface", GRAPHIC),
    ("sun", "surface", GRAPHIC), ("star", "surface", GRAPHIC),
    ("stripe-rust", "surface", GRAPHIC), ("stripe-teal", "surface", GRAPHIC),
    ("stripe-mustard", "surface", GRAPHIC), ("stripe-sage", "surface", GRAPHIC),
    # Seaside look (rebuilt screens).
    ("seaside-ink", "seaside-sky", TEXT), ("seaside-ink", "seaside-sheet", TEXT),
    ("seaside-soft", "seaside-sky", TEXT), ("seaside-soft", "seaside-sheet", TEXT),
    ("seaside-on-action", "seaside-action", LARGE),
    ("seaside-halo", "seaside-land", GRAPHIC),     # the ring round the main button
    ("seaside-window", "seaside-land", GRAPHIC),   # focus ring on the green land
    ("seaside-box-line", "seaside-sheet", GRAPHIC),
    ("seaside-accent-text", "seaside-sky", TEXT), ("seaside-accent-text", "seaside-sheet", TEXT),
    ("seaside-teal-text", "seaside-sky", TEXT), ("seaside-teal-text", "seaside-sheet", TEXT),
    ("seaside-danger-text", "seaside-sky", TEXT), ("seaside-danger-text", "seaside-sheet", TEXT),
    ("seaside-danger-label", "seaside-danger-fill", TEXT),
    ("seaside-hairline", "seaside-sky", GRAPHIC), ("seaside-hairline", "seaside-sheet", GRAPHIC),
]


def _parse(css):
    """Return {token: hex} for each :root block, in order (day first, then the dark media block)."""
    blocks = re.findall(r":root\s*\{(.*?)\}", css, re.S)
    out = []
    for b in blocks:
        out.append(dict(re.findall(r"--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})", b)))
    return out


def _lum(h):
    ch = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in ch]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def ratio(a, b):
    la, lb = sorted((_lum(a), _lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def run():
    path = SITE / "css" / "tokens.css"
    if not path.exists():
        return ["site/css/tokens.css is missing"]
    blocks = _parse(path.read_text(encoding="utf-8"))
    if len(blocks) < 2:
        return ["tokens.css needs a day :root block and a dark :root block"]
    day = blocks[0]
    night = dict(day)
    night.update(blocks[1])
    errs = []
    for label, theme in (("day", day), ("night", night)):
        for fg, bg, need in PAIRS:
            if fg not in theme or bg not in theme:
                errs.append(f"{label}: token missing for {fg} on {bg}")
                continue
            got = ratio(theme[fg], theme[bg])
            if got < need:
                errs.append(f"{label}: {fg} on {bg} is {got:.2f}:1, needs {need}:1")
    return errs
