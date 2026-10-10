"""docs: the documentation stays in small parts, and its map lists every part.

Why: one 35 KB plan file was read in full by every session, although each task needed one part of it.
Every Markdown file under docs/ stays at or under LIMIT bytes, CLAUDE.md stays at or under 150 lines, and
docs/README.md lists every file under docs/ (a folder written as `folder/*` covers the files in it) and
names no file that does not exist.
"""
import re

from .common import ROOT, rel

NAME = "docs"
LIMIT = 12000                              # bytes per Markdown file, about 3,000 tokens
CLAUDE_LINES = 150
DOCS = ROOT / "docs"
MAP = DOCS / "README.md"


def run():
    if not DOCS.exists():
        return []
    errs = []
    found = sorted(p for p in DOCS.rglob("*") if p.is_file() and not p.name.startswith("."))
    for p in found:
        size = p.stat().st_size
        if p.suffix == ".md" and size > LIMIT:
            errs.append(f"{rel(p)}: {size:,} bytes > {LIMIT:,}; split it into two parts and list both in docs/README.md")
    claude = ROOT / "CLAUDE.md"
    if claude.exists():
        n = len(claude.read_text(encoding="utf-8").splitlines())
        if n > CLAUDE_LINES:
            errs.append(f"CLAUDE.md: {n} lines > {CLAUDE_LINES}; move the detail into a docs part")
    if not MAP.exists():
        return errs + ["docs/README.md is missing; it is the map of docs/"]
    names = set(re.findall(r"`([^`\s]+)`", MAP.read_text(encoding="utf-8")))
    folders = {n[:-1] for n in names if n.endswith("/*")}
    for p in found:
        r = p.relative_to(DOCS).as_posix()
        if p != MAP and r not in names and not any(r.startswith(f) for f in folders):
            errs.append(f"docs/{r}: not in docs/README.md; add one line saying what it holds")
    for n in sorted(names):
        if n.endswith(".md") and not (DOCS / n).exists() and not (ROOT / n).exists():
            errs.append(f"docs/README.md names {n}, which does not exist")
    return errs
