#!/usr/bin/env python3
"""Test for the devflag guard: clean scratch tree passes; the flag planted in each watched place fails.

Works only on scratch directories in the system temp folder, never on committed files. Python 3.9 compatible.
"""
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from guards import devflag  # noqa: E402

PLANTS = {
    "wrangler.toml": 'name = "x"\n[vars]\nDEV_TEST_SIGNIN = "1"\n',
    "wrangler.production.toml": 'DEV_TEST_SIGNIN = "1"\n',
    "wrangler.jsonc": '{"vars": {"DEV_TEST_SIGNIN": "1"}}\n',
    "site/_headers": "# dev_test_signin\n",
    "package.json": '{"scripts": {"deploy": "wrangler pages deploy --binding DEV_TEST_SIGNIN=1"}}\n',
    ".github/workflows/deploy.yml": "env:\n  DEV_TEST_SIGNIN: 1\n",
}
CLEAN = {"wrangler.toml": 'name = "x"\n', ".github/workflows/guards.yml": "name: guards\n",
         "docs/note.md": "DEV_TEST_SIGNIN is described here, which is allowed.\n"}


def write(root, files):
    for name, body in files.items():
        p = root / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(body)


def main():
    bad = 0
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        write(root, CLEAN)
        errs = devflag.run(root)
        print(f"{'ok  ' if not errs else 'FAIL'}  clean tree passes")
        bad += bool(errs)
    for name, body in PLANTS.items():
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            write(root, CLEAN)
            write(root, {name: body})
            errs = devflag.run(root)
            hit = any(e.startswith(name + ":") for e in errs)
            print(f"{'ok  ' if hit else 'FAIL'}  planted in {name} fails")
            bad += not hit
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
