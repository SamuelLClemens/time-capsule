"""api_access: a static security scan of functions/ (slice 6).

Why: every read and write must go through `canAccess` (docs/plan/security.md), and one forgotten check is a data
leak. This guard fails when an endpoint skips sign-in or the access check, builds SQL from strings, runs SQL
outside functions/_lib/, writes without the Origin check, logs, or uses a weak random source. It is plain Python
so it adds no dependency and no CI action (only GitHub-owned actions are allowed). It checks itself first.
"""
import re

from .common import ROOT, rel

NAME = "api_access"
FUNCTIONS = ROOT / "functions"
PUBLIC = {"api/health.js", "api/auth/[[path]].js"}              # no sign-in needed: health data, and the sign-in itself
MIDDLEWARE = "_middleware.js"                                   # adds response headers only; may not read env or the body
LIB_PLUMBING = {"_lib/db.js", "_lib/session.js", "_lib/auth.js", "_lib/crypto.js", "_lib/access.js", "_lib/ratelimit.js", "_lib/purge.js", "_lib/media_erase.js", "_lib/quota.js"}  # may run SQL without canAccess (quota.js only counts model calls and is called after the interview endpoint proved access; purge.js is a scheduled system job: no person, no request; media_erase.js is called only after access is proved or by that job)
ACCESS_IMPORT = re.compile(r"from\s+'[^']*_lib/(?:access|profiles)\.js'")
WRITE_EXPORT = re.compile(r"export\s+(?:async\s+)?function\s+onRequest(?:Post|Put|Patch|Delete)?\b")
GET_EXPORT = re.compile(r"export\s+(?:async\s+)?function\s+onRequestGet\b")
PREPARE = re.compile(r"\.prepare\(\s*(`[^`]*`|'[^']*'|\"[^\"]*\"|[^\s`'\"])", re.S)


def strip_comments(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return re.sub(r"(^|\s)//.*$", r"\1", text, flags=re.M)


def scan(sources):
    """sources: {path relative to functions/: text}. Returns a list of problems."""
    errs = []
    for path, raw in sorted(sources.items()):
        src = strip_comments(raw)
        where = f"functions/{path}"
        if re.search(r"\bconsole\s*\.", src):
            errs.append(f"{where}: console output is banned in functions (no personal data in logs)")
        if re.search(r"\bMath\.random\s*\(|\beval\s*\(|new\s+Function\s*\(", src):
            errs.append(f"{where}: Math.random, eval and new Function are banned (use crypto.getRandomValues)")
        if "AUTH_CLIENT_SECRET" in src and path != "_lib/auth.js":
            errs.append(f"{where}: the client secret may be read only in _lib/auth.js")
        if "ANTHROPIC_API_KEY" in src and path not in ("_lib/ai.js", "_lib/db.js"):
            errs.append(f"{where}: the model key may be read only in _lib/ai.js (and named in the Env type in _lib/db.js)")
        for m in PREPARE.finditer(src):
            arg = m.group(1)
            if not arg or arg[0] not in "`'\"" or "${" in arg:
                errs.append(f"{where}: SQL must be a fixed string with ? placeholders, never built from variables")
        has_sql = ".prepare(" in src or ".batch(" in src
        if path.rsplit("/", 1)[-1] == MIDDLEWARE:
            if re.search(r"\benv\b|\brequest\b|\bfetch\s*\(", src):
                errs.append(f"{where}: a middleware only sets response headers; it may not use env, the request or fetch")
        elif path.startswith("api/"):
            if has_sql or "env.MEDIA" in src or ".exec(" in src:
                errs.append(f"{where}: endpoints never run SQL or touch storage directly; call a function in _lib/ that asks canAccess")
            if WRITE_EXPORT.search(src) and "checkOrigin(" not in src:
                errs.append(f"{where}: a write handler must call checkOrigin()")
            if path not in PUBLIC:
                if "requireUser(" not in src and "requireAnswerLink(" not in src:
                    errs.append(f"{where}: not public, so it must call requireUser() or requireAnswerLink()")
                if not ACCESS_IMPORT.search(src):
                    errs.append(f"{where}: must go through canAccess (import from _lib/access.js or _lib/profiles.js)")
        elif path.startswith("_lib/") and has_sql and path not in LIB_PLUMBING and "canAccess" not in src:
            errs.append(f"{where}: runs SQL but never calls canAccess; add the check or list it as plumbing with a reason")
    return errs


def selftest():
    bad = {
        "api/leak.js": "export async function onRequestGet({env}) { return env.DB.prepare(`SELECT * FROM x WHERE id=${id}`).all(); }",
        "api/write.js": "import { canAccess } from '../_lib/access.js';\nexport async function onRequestPost() { requireUser(); console.log(1); }",
        "_lib/data.js": "export function f(env){ return env.DB.prepare('SELECT 1').all(); }",
        "api/x/_middleware.js": "export async function onRequest({ env, next }) { return next(); }",
    }
    ok = {"api/fine.js": "import { getProfile } from '../_lib/profiles.js';\nexport async function onRequestGet(){ requireUser(); }",
          "_lib/profiles.js": "import { canAccess } from './access.js';\nexport function f(env){ return env.DB.prepare('SELECT 1').all(); }",
          "api/_middleware.js": "export async function onRequest({ next }) { const r = await next(); r.headers.set('X-A', 'b'); return r; }"}
    problems = scan(bad)
    needed = ["SQL must be a fixed string", "endpoints never run SQL", "must call checkOrigin", "console output", "never calls canAccess",
              "a middleware only sets response headers"]
    missing = [n for n in needed if not any(n in p for p in problems)]
    return missing, scan(ok)


def run():
    missing, false_alarms = selftest()
    if missing or false_alarms:
        return [f"scan self-test failed (missed: {missing}; false alarms: {false_alarms}); results cannot be trusted"]
    sources = {p.relative_to(FUNCTIONS).as_posix(): p.read_text(encoding="utf-8")
               for p in sorted(FUNCTIONS.rglob("*.js")) if p.is_file()}
    return scan(sources)
