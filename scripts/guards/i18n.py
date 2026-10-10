"""i18n: every language file carries exactly the keys of en.json (parity, not coverage).

Why: 11 languages ship at launch; a missing key shows a raw key or English text to the reader.
"""
import json

from .common import SITE, rel

NAME = "i18n"
I18N = SITE / "data" / "i18n"              # en.json is the reference language


def flat_keys(p):
    data = json.loads(p.read_text(encoding="utf-8"))
    out = set()

    def walk(o, prefix):
        if isinstance(o, dict):
            for k, v in o.items():
                walk(v, f"{prefix}{k}.")
        else:
            out.add(prefix[:-1])
    walk(data, "")
    return out


def run():
    if not I18N.exists():
        return []                          # no translations yet
    base = I18N / "en.json"
    if not base.exists():
        return [f"{rel(I18N)}: en.json is missing (it is the reference language)"]
    errs = []
    try:
        want = flat_keys(base)
    except ValueError as e:
        return [f"{rel(base)}: invalid JSON ({e})"]
    for p in sorted(I18N.glob("*.json")):
        if p == base:
            continue
        try:
            have = flat_keys(p)
        except ValueError as e:
            errs.append(f"{rel(p)}: invalid JSON ({e})")
            continue
        missing, extra = sorted(want - have), sorted(have - want)
        if missing:
            errs.append(f"{rel(p)}: missing {len(missing)} key(s), e.g. {', '.join(missing[:5])}")
        if extra:
            errs.append(f"{rel(p)}: {len(extra)} key(s) not in en.json, e.g. {', '.join(extra[:5])}")
    return errs
