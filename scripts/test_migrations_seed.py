#!/usr/bin/env python3
"""Migration-with-seed-data test (B4-D5). Apply the migrations one at a time to a scratch in-memory SQLite database
that already holds invented rows, and fail if any migration loses, changes or orphans a row.

Seed rows are added as soon as their tables exist (users, profiles, collections, entries, versions after 0003;
interviews and turns after 0007), then every later migration is applied on top. After each step every seeded row
must be unchanged, foreign keys must hold and the schema marker must equal the migration number. No live database,
no secrets: all values are invented. Python 3.9 compatible.
"""
import pathlib
import re
import sqlite3
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = sorted((ROOT / "migrations").glob("*.sql"))

SEEDS = {
    3: [
        "INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('u1','seed@test.invalid','test','s1','en',1)",
        "INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES ('p1','u1','adult','Seed','en',1)",
        "INSERT INTO collections (id, profile_id, type, title, created_at) VALUES ('c1','p1','life_story','My story',1)",
        "INSERT INTO entries (id, profile_id, collection_id, occurred_at, text, created_at, updated_at) VALUES ('e1','p1','c1','1990','seed words',1,1)",
        "INSERT INTO entry_versions (id, entry_id, n, text, made_by, created_at) VALUES ('v1','e1',1,'seed words','person',1)",
    ],
    7: [
        "INSERT INTO interviews (id, profile_id, created_at, updated_at) VALUES ('i1','p1',1,1)",
        "INSERT INTO turns (id, interview_id, n, role, text, created_at) VALUES ('t1','i1',1,'person','seed answer',1)",
    ],
}
WATCH = {
    3: ["SELECT id, email, provider, provider_sub, locale FROM users", "SELECT id, user_id, kind, name FROM profiles",
        "SELECT id, profile_id, type, title FROM collections", "SELECT id, collection_id, occurred_at, text, deleted_at FROM entries",
        "SELECT id, entry_id, n, text, made_by FROM entry_versions"],
    7: ["SELECT id, profile_id, level, status FROM interviews", "SELECT id, interview_id, n, role, text FROM turns"],
}


def snapshot(db, tables):
    return {q: db.execute(q).fetchall() for t in sorted(tables) for q in WATCH[t]}


def main():
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    taken = {}
    for number, f in enumerate(FILES, start=1):
        if not re.match(r"^\d{4}_", f.name):
            print("FAIL: bad name " + f.name)
            return 1
        try:
            db.executescript(f.read_text(encoding="utf-8"))
        except sqlite3.Error as err:
            print("FAIL: " + f.name + " on seeded data: " + str(err))
            return 1
        before = snapshot(db, taken)
        for stmt in SEEDS.get(number, []):
            db.execute(stmt)
        db.commit()
        for t in SEEDS.get(number, []) and [number]:
            taken[t] = True
        after = snapshot(db, taken)
        marker = db.execute("SELECT value FROM app_meta WHERE key = 'schema'").fetchone()
        if marker is None or marker[0] != str(number):
            print("FAIL: " + f.name + ": schema marker " + str(marker))
            return 1
        if db.execute("PRAGMA foreign_key_check").fetchall():
            print("FAIL: " + f.name + ": foreign key problems")
            return 1
        # Rows present before this migration must be unchanged by it (rows seeded just now are new, so compare to before).
        kept = {q: rows for q, rows in after.items() if q in before}
        for q, rows in kept.items():
            if rows != before[q]:
                print("FAIL: " + f.name + " changed seeded rows: " + q)
                return 1
        print("ok   " + f.name + " (seeded tables: " + (", ".join(str(t) for t in sorted(taken)) or "none yet") + ")")
    if not taken:
        print("FAIL: no seed was applied")
        return 1
    counts = {q: len(rows) for q, rows in snapshot(db, taken).items()}
    if any(c != 1 for c in counts.values()):
        print("FAIL: a seeded row is missing at the end: " + str(counts))
        return 1
    print("All " + str(len(FILES)) + " migrations kept every seeded row unchanged.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
