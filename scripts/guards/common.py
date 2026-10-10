"""Paths and file listings shared by the guards."""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "site"                       # the only folder Cloudflare publishes
JS_DIRS = ["site/js", "functions"]         # browser modules and Pages Functions (ES modules)
CSS_DIRS = ["site/css"]


def rel(p):
    return p.relative_to(ROOT).as_posix()


def files(dirs, suffix):
    for d in dirs:
        p = ROOT / d
        if p.exists():
            yield from sorted(f for f in p.rglob("*" + suffix) if f.is_file())


def repo_files():
    """Tracked plus untracked-but-not-ignored files, so a problem is caught before it is even staged."""
    try:
        out = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                             cwd=ROOT, capture_output=True, check=True).stdout.decode()
        return [ROOT / p for p in out.split("\0") if p]
    except (OSError, subprocess.CalledProcessError):
        return [p for p in ROOT.rglob("*") if p.is_file() and ".git" not in p.parts]
