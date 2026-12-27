"""One module per guard. Each has NAME, run() (a list of problems; empty means ok) and a docstring saying why
it exists. scripts/check.py runs ALL in this order. Python 3.9 compatible (the macOS system python3)."""
from . import api_access, contrast, devflag, docs, i18n, manifest, migrations_safe, parse, rtl, secrets, size, theme, types

ALL = [parse, size, secrets, api_access, rtl, i18n, manifest, contrast, docs, types, devflag, migrations_safe, theme]
