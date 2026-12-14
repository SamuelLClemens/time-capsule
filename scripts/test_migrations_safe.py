#!/usr/bin/env python3
"""Tests for the migrations-safe guard: a clean file passes, each destructive statement fails, a marked one passes,
and the real migrations pass. Scratch directories only. Python 3.9, standard library only."""
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from guards import migrations_safe as g  # noqa: E402

FAILS = []


def expect(label, ok):
    print(("ok   " if ok else "FAIL ") + label)
    if not ok:
        FAILS.append(label)


def problems(sql):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "0001_x.sql").write_text(sql, encoding="utf-8")
        return g.run(Path(d))


expect("clean file passes", problems("CREATE TABLE a (id TEXT, b TEXT REFERENCES c (id) ON DELETE CASCADE);\nALTER TABLE a ADD COLUMN n INTEGER;\n") == [])
expect("a comment naming DROP TABLE passes", problems("-- we never DROP TABLE here\nCREATE TABLE a (id TEXT);\n") == [])
for sql in ("DROP TABLE a;", "ALTER TABLE a DROP COLUMN n;", "DELETE FROM a WHERE 1;", "TRUNCATE a;", "ALTER TABLE a RENAME TO b;",
            "ALTER TABLE a RENAME COLUMN n TO m;",
            "CREATE TABLE a2 (id TEXT);\nINSERT INTO a2 SELECT id FROM a;\ndrop\n  table a;\nALTER TABLE a2 RENAME TO a;"):
    expect("fails: " + sql.splitlines()[-1], len(problems(sql)) >= 1)
expect("marker with a reason passes", problems("-- destructive-ok: the column was never used\nALTER TABLE a DROP COLUMN n;") == [])
expect("marker on the same line passes", problems("DROP TABLE a; -- destructive-ok: scratch table") == [])
expect("marker without a reason fails", len(problems("-- destructive-ok:\nDROP TABLE a;")) == 1)
expect("a marker for one statement does not cover the next", len(problems("-- destructive-ok: first\nDROP TABLE a;\nDROP TABLE b;")) == 1)
expect("the real migrations pass", g.run() == [])
sys.exit(1 if FAILS else 0)
