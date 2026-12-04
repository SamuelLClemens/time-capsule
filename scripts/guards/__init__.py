"""One module per guard. Each has NAME, run() (a list of problems; empty means ok) and a docstring saying why
it exists. scripts/check.py runs ALL in this order. Python 3.9 compatible (the macOS system python3)."""
from . import contrast, docs, i18n, manifest, parse, rtl, secrets, size, types

ALL = [parse, size, secrets, rtl, i18n, manifest, contrast, docs, types]
