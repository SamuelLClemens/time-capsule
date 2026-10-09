#!/usr/bin/env python3
"""Regenerate site/asset-manifest.json from the files the service worker precaches.

The service worker reads the manifest's `version` (a hash of all file hashes) as its cache name,
so any content change ships to returning users automatically. Never bump by hand.
Used from slice 18 (offline); scripts/check.py fails if the manifest goes stale.
"""
import hashlib, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
INCLUDE = ["index.html", "css", "js", "data", "fonts", "icons", "manifest.webmanifest"]
EXCLUDE_SUFFIX = {".map"}


def files():
    for item in INCLUDE:
        p = SITE / item
        if p.is_file():
            yield p
        elif p.is_dir():
            # Hidden files (.DS_Store) have no suffix, so they are skipped by name.
            yield from (f for f in sorted(p.rglob("*"))
                        if f.is_file() and not f.name.startswith(".") and f.suffix not in EXCLUDE_SUFFIX)


if not SITE.is_dir():
    sys.exit("site/ does not exist yet")
hashes = {f.relative_to(SITE).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()[:12] for f in files()}
version = hashlib.sha256("".join(f"{k}{v}" for k, v in sorted(hashes.items())).encode()).hexdigest()[:10]
(SITE / "asset-manifest.json").write_text(json.dumps({"version": version, "files": hashes}, indent=1) + "\n")
print(f"site/asset-manifest.json: {len(hashes)} files, version {version}")
