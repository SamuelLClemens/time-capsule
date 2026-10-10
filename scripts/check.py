#!/usr/bin/env python3
"""Project guard runner. Runs every guard, reports all failures, exits non-zero if any failed.

Runs locally (`python3 scripts/check.py`), as the git pre-commit hook, and in CI. Each guard is one module in
scripts/guards/ with NAME, run() and a docstring that says why it exists, so changing one guard means
reading one small file. Add a guard only when a real failure ships, or when policy requires it.
Python 3.9 compatible (the macOS system python3).
"""
import sys

import guards


def main():
    failed = 0
    for guard in guards.ALL:
        errs = guard.run()
        print(f"{'FAIL' if errs else 'ok  '}  {guard.NAME}")
        for e in errs:
            print(f"      {e}")
        failed += bool(errs)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
