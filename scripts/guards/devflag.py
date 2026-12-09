"""devflag: the test-only sign-in switch must never reach a deploy config.

DEV_TEST_SIGNIN lets anyone sign in without proof. It is passed only as a throwaway local binding by the test
runner. If the name appears in wrangler.toml (or any wrangler config), in the files Cloudflare Pages reads from
site/ (_headers, _redirects, _routes.json), in package.json, or in any workflow under .github/workflows/, a
production deploy could switch it on, so CI fails first. The match is case-insensitive and also catches
comments, because a commented-out line is one edit from live. Docs, .dev.vars.example, functions/ and tests are
not watched: they describe or consume the switch but do not configure a deploy.
"""
import re

from .common import ROOT, rel

NAME = "devflag"
FLAG = re.compile(r"DEV_TEST_SIGNIN", re.IGNORECASE)
WATCHED_GLOBS = [
    "wrangler*.toml", "wrangler*.json", "wrangler*.jsonc",
    "site/_headers", "site/_redirects", "site/_routes.json",
    "package.json",
    ".github/workflows/*",
]


def run(root=ROOT):
    """Return one problem per watched line that names the flag. `root` lets the test scan a scratch copy."""
    errs = []
    seen = set()
    for pattern in WATCHED_GLOBS:
        for f in sorted(root.glob(pattern)):
            if not f.is_file() or f in seen:
                continue
            seen.add(f)
            text = f.read_text(encoding="utf-8", errors="replace")
            for n, line in enumerate(text.splitlines(), 1):
                if FLAG.search(line):
                    where = f.relative_to(root).as_posix()
                    errs.append(f"{where}:{n}: DEV_TEST_SIGNIN must never be in a deploy config or workflow")
    return errs
