# Guards (`scripts/check.py`, pre-commit hook and CI)

`scripts/check.py` runs every module in `scripts/guards/`: one guard per module, each with `NAME`, `run()` and
a docstring that says why it exists. It prints `ok` or `FAIL` per guard and exits 1 if any failed.

- **parse:** `site/js` and `functions`. The parser self-tests on a known-good and a known-bad module
  first. Node parses a temporary `.mjs` copy; macOS uses `jsc -m`.
- **size:** a 1,500-line ceiling for JS and CSS; `site/js/app.js` 300 lines max.
- **secrets:** key patterns in tracked and untracked-but-not-ignored files; `.dev.vars`, `.env*`, `*.pem`
  and `*.key` are refused. A reviewed false positive carries `check:allow-secret` and a reason on its line.
- **rtl:** physical CSS directions fail; `/* rtl-ok */` only for print page geometry.
- **i18n:** every language file has exactly the keys of `en.json`.
- **manifest:** `site/asset-manifest.json` matches the file hashes (from slice 18).
- **docs:** every Markdown file under `docs/` is at most 12,000 bytes (about 3,000 tokens); `CLAUDE.md` is at
  most 150 lines; `docs/README.md` lists every file under `docs/` and names no missing file.
- **devflag:** `DEV_TEST_SIGNIN` (the test-only sign-in switch) fails the run when it appears, even in a comment,
  in a `wrangler*` config, `site/_headers`, `_redirects`, `_routes.json`, `package.json` or any file in
  `.github/workflows/`. Docs, `.dev.vars.example`, `functions/` and tests are not watched.
  `python3 scripts/test_devflag.py` plants the flag in each watched place in a scratch copy and expects a failure.
- **theme:** the `theme-color` values in `site/index.html`, `site/404.html` and the manifest match `--seaside-sky`
  in `site/css/tokens.css` (day and night; the manifest holds the day sky only).
- **Later:** a contrast guard in slice 4 (ported from Mekong's `scripts/check-contrast.py`); a static
  security scan of `functions/` from slice 6 (tool chosen then).
- **types (slice 5):** `tsc --noEmit` for each config. It fails when a config exists but `tsc` is missing, so
  CI runs `npm ci` first and each clone runs it once.
- **Proven at kickoff:** clean pass on the empty project; five planted faults (syntax error, 1,501-line
  file, 301-line router, fake key, `margin-left`, missing translation key) each failed, while a
  commented-out rule and an `rtl-ok` print rule did not.
- **Proven at the split into modules (2026-10-10):** every moved function and constant is identical to the old
  `check.py` in AST form. The kickoff faults failed again, and so did a 12,001-byte doc, a doc missing from the
  map and a map entry for a missing file; the clean run passed.
