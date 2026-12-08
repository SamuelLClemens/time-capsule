#!/usr/bin/env python3
"""Apply every file in migrations/ in order to a throwaway SQLite database and fail on any error.

D1 is SQLite, so this catches syntax errors, bad references and a wrong order before anyone applies a
migration by hand. It touches no live database: the database lives in memory and is gone at exit.
Python 3.9 compatible (no newer syntax).
"""
import pathlib
import re
import sqlite3
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIGRATIONS = ROOT / "migrations"


def main():
    files = sorted(MIGRATIONS.glob("*.sql"))
    if not files:
        print("FAIL: no migration files found in migrations/")
        return 1
    numbers = []
    for f in files:
        m = re.match(r"^(\d{4})_[a-z0-9_]+\.sql$", f.name)
        if not m:
            print("FAIL: bad migration file name: " + f.name)
            return 1
        numbers.append(int(m.group(1)))
    if numbers != list(range(1, len(files) + 1)):
        print("FAIL: migration numbers are not 0001, 0002, ... without gaps: " + str(numbers))
        return 1
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    for f in files:
        try:
            db.executescript(f.read_text(encoding="utf-8"))
        except sqlite3.Error as err:
            print("FAIL: " + f.name + ": " + str(err))
            return 1
        print("ok   " + f.name)
    marker = db.execute("SELECT value FROM app_meta WHERE key = 'schema'").fetchone()
    if marker is None or marker[0] != str(len(files)):
        print("FAIL: app_meta.schema is " + str(marker) + ", expected " + str(len(files)))
        return 1
    problems = db.execute("PRAGMA foreign_key_check").fetchall()
    if problems:
        print("FAIL: foreign key problems: " + str(problems))
        return 1
    print("All " + str(len(files)) + " migrations applied to a scratch database; schema marker " + marker[0] + ".")
    return 0


if __name__ == "__main__":
    sys.exit(main())
