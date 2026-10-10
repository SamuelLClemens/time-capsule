"""secrets: no keys, tokens or credentials in the repository (organization security policy).

Scans tracked and untracked-but-not-ignored files, so a key is caught before it is even staged, and refuses
secret-bearing file types by name. This module holds the patterns, so it skips itself.
"""
import re
from pathlib import Path

from .common import rel, repo_files

NAME = "secrets"
SECRET_PATTERNS = [
    ("an Anthropic key", r"sk-ant-[A-Za-z0-9_\-]{20,}"),
    ("an OpenAI-style key", r"\bsk-(?:proj-)?[A-Za-z0-9]{32,}"),
    ("an AWS access key", r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b"),
    ("a GitHub token", r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}"),
    ("a Slack token", r"\bxox[abprs]-[A-Za-z0-9-]{10,}"),
    ("a Google API key", r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    ("a Stripe live key", r"\b(?:sk|rk)_live_[0-9A-Za-z]{20,}"),
    ("a private key block", r"-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP |ENCRYPTED )?PRIVATE KEY"),
    ("a JSON web token", r"\beyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}"),
    ("a hard-coded credential",
     r"(?i)\b(?:api[_-]?key|secret|token|password|passwd|client[_-]?secret)\b['\"]?\s*[:=]\s*['\"][^'\"\s<>{}]{16,}['\"]"),
]
SECRET_RES = [(name, re.compile(rx)) for name, rx in SECRET_PATTERNS]
FORBIDDEN_NAME = re.compile(r"^(?:\.dev\.vars.*|\.env(?:\..*)?|.*\.pem|.*\.key|id_rsa.*|id_ed25519.*)$")
ALLOW_MARK = "check:allow-secret"          # a reviewed false positive: keep the reason on the same line
SELF = Path(__file__).resolve()            # this module holds the patterns themselves


def run():
    errs = []
    for f in repo_files():
        if not f.is_file() or f.resolve() == SELF:
            continue
        name = f.name
        if FORBIDDEN_NAME.match(name) and not name.endswith(".example"):
            errs.append(f"{rel(f)}: secret-bearing file type must never be committed (keep it local, gitignored)")
            continue
        data = f.read_bytes()
        if b"\0" in data[:8192] or len(data) > 2_000_000:
            continue                       # binary or very large: names are checked, content is not
        for n, line in enumerate(data.decode("utf-8", errors="replace").splitlines(), 1):
            if ALLOW_MARK in line:
                continue
            for label, rx in SECRET_RES:
                if rx.search(line):
                    errs.append(f"{rel(f)}:{n}: looks like {label}; move it to a Cloudflare secret or .dev.vars")
                    break
    return errs
