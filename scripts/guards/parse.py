"""parse: every ES module in site/js and functions/ parses.

Why: a 13k-line main.js that would not parse passed twelve other guards (Mekong). The parser self-tests
first, so a parser that cannot see syntax errors fails loudly.
"""
import os, shutil, subprocess, tempfile
from pathlib import Path

from .common import JS_DIRS, files, rel

NAME = "parse"
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"


def parse_error(path):
    """First syntax-error line for one ES module; '' if it parses; None if no parser exists."""
    node = shutil.which("node")
    if node:
        # A .mjs copy is always parsed as a module, whatever the Node version or package.json says.
        with tempfile.TemporaryDirectory() as tmp:
            copy = Path(tmp) / "check.mjs"
            copy.write_bytes(Path(path).read_bytes())
            r = subprocess.run([node, "--check", str(copy)], capture_output=True, text=True)
        if r.returncode == 0:
            return ""
        lines = [l.strip() for l in r.stderr.splitlines() if "Error" in l]
        return (lines[:1] or ["syntax error"])[0]
    if os.path.exists(JSC):
        # jsc compiles before it runs: only a SyntaxError means the file did not parse. Runtime
        # errors (ReferenceError: document) mean it parsed. The timeout guards top-level loops.
        try:
            r = subprocess.run([JSC, "-m", str(path)], capture_output=True, text=True, timeout=8)
        except subprocess.TimeoutExpired:
            return ""
        lines = [l.strip() for l in (r.stdout + r.stderr).splitlines() if "SyntaxError" in l]
        return lines[0] if lines else ""
    return None


def run():
    with tempfile.TemporaryDirectory() as tmp:
        good, bad = Path(tmp) / "good.js", Path(tmp) / "bad.js"
        good.write_text("export const ok = 1;\n")
        bad.write_text("export const = ;\n")
        g, b = parse_error(good), parse_error(bad)
    if g is None:
        return ["no JS parser available (install node, or run on macOS for jsc)"]
    if g or not b:
        return [f"parser self-test failed (good file: {g!r}, bad file: {b!r}); parse results cannot be trusted"]
    errs = []
    for f in files(JS_DIRS, ".js"):
        e = parse_error(f)
        if e:
            errs.append(f"{rel(f)}: {e}")
    return errs
