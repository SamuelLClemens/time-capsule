"""types: `tsc --noEmit` passes for site/js (browser types) and functions/ (Workers types).

Why: wrong value types, misspelt fields and missing null checks are caught before they ship, above all in the
sign-in and ownership code. Types are JSDoc comments in plain .js files (docs/plan/architecture.md).
"""
import os, shutil, subprocess, sys
from pathlib import Path

from .common import ROOT

NAME = "types"
PROJECTS = ["tsconfig.json", "functions/tsconfig.json"]
OWNER_NODE = Path.home() / "Library" / "Caches" / "be4now-node" / "node" / "bin"   # portable Node on the owner's Mac


def run():
    tsc = ROOT / "node_modules" / ".bin" / "tsc"
    if not tsc.exists():
        if os.environ.get("CI"):
            return ["node_modules is missing; run npm ci before the guards"]
        print("      types: skipped (run npm ci to enable the type check locally)", file=sys.stderr)
        return []
    env = dict(os.environ)
    if not shutil.which("node") and OWNER_NODE.exists():
        env["PATH"] = f"{OWNER_NODE}{os.pathsep}{env.get('PATH', '')}"
    if not shutil.which("node", path=env.get("PATH")):
        return ["node is not on PATH; the type check cannot run"]
    errs = []
    for project in PROJECTS:
        out = subprocess.run([str(tsc), "-p", project], cwd=ROOT, env=env, capture_output=True, text=True)
        if out.returncode != 0:
            lines = (out.stdout + out.stderr).strip().splitlines()
            errs += [f"{project}: {line}" for line in lines[:15]]
    return errs
