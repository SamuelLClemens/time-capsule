"""migrations_safe: a migration may not destroy data unless the statement says why, in a marker comment.

Why: a person's stories live in D1 and are applied to production by hand (docs/plan/architecture.md). A DROP TABLE,
DROP COLUMN, DELETE FROM, TRUNCATE or RENAME in a migration loses or hides saved data, and a table rebuild that drops
a column does it through DROP TABLE. Each such statement needs `-- destructive-ok: <reason>` on a line of its own
just above it or on the same line. An old migration is never edited: if one ever fails, list it in ALLOWED below
with the reason that can be proved from the file. `python3 scripts/test_migrations_safe.py` tests this guard.
Python 3.9 compatible.
"""
import re

from .common import ROOT, rel

NAME = "migrations-safe"
MIGRATIONS = ROOT / "migrations"
# File name -> reason proved from the file, for an old migration that holds a destructive statement. Empty: none do.
ALLOWED = {}
DESTRUCTIVE = re.compile(
    r"\b(DROP\s+(?:TABLE|COLUMN)|DELETE\s+FROM|TRUNCATE|RENAME)\b", re.IGNORECASE)
MARKER = re.compile(r"--\s*destructive-ok:\s*(\S.*)$", re.IGNORECASE)


def statements(text):
    """Yield (first line number, code, comments) per statement; comments hold the `--` comments seen since the
    previous statement ended, including a trailing one on the statement's own last line."""
    code, comments, start = [], [], None
    for number, line in enumerate(text.splitlines(), 1):
        body, _, comment = line.partition("--")
        if comment or "--" in line:
            comments.append("--" + comment)
        pieces = body.split(";")
        for i, piece in enumerate(pieces):
            if piece.strip() and start is None:
                start = number
            code.append(piece)
            if i < len(pieces) - 1:                 # a semicolon ended the statement
                if "".join(code).strip():
                    yield start, " ".join("".join(code).split()), comments
                code, comments, start = [], [], None
        code.append(" ")
    if "".join(code).strip():
        yield start, " ".join("".join(code).split()), comments


def check_text(name, text):
    """Problems in one migration's text."""
    errs = []
    for line, code, comments in statements(text):
        m = DESTRUCTIVE.search(code)
        if not m:
            continue
        reasons = [MARKER.search(c) for c in comments]
        if not any(reasons):
            errs.append(f"{name}:{line}: {m.group(1).upper()} without a '-- destructive-ok: <reason>' comment")
    return errs


def run(directory=None):
    folder = directory or MIGRATIONS
    errs = []
    for f in sorted(folder.glob("*.sql")):
        if f.name in ALLOWED:
            continue
        name = rel(f) if folder == MIGRATIONS else f.name
        errs += check_text(name, f.read_text(encoding="utf-8"))
    return errs
