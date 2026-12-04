#!/usr/bin/env python3
"""Write site/asset-manifest.json (file hashes and a derived version) and stamp the version into site/sw.js.

Run after any change under site/, before committing. scripts/check.py (guard "manifest") fails when it is stale.
Python 3.9, standard library only.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from guards import manifest as m  # noqa: E402


def main():
    files = {p: m.file_hash(p) for p in m.shell_files()}
    version = m.derive_version(files)
    m.MANIFEST.write_text(json.dumps({"version": version, "files": files}, indent=1, sort_keys=True) + "\n")
    text = m.SW.read_text()
    new = re.sub(r'^const VERSION = "[0-9a-f]*";', f'const VERSION = "{version}";', text, flags=re.M)
    if new != text:
        m.SW.write_text(new)
    print(f"version {version}, {len(files)} files")


if __name__ == "__main__":
    main()
