# Slice 2: Name and domain

Issue: [#9](https://github.com/SamuelLClemens/time-capsule/issues/9).

Movable; blocks nothing before launch. Status: name chosen, be4now (2026-11-30). App name applied in site/ on 2026-11-30 (feat/apply-be4now-name). Open: the trademark check (legal
contacts), the owner's confirmation of be4now.com at the registrar, and the site on the domain.
Research: `docs/research/naming.md` and `scripts/domain-check.py` (2026-10-10 and 2026-11-30). Competitors:
`docs/research/competitors/README.md`.

Read also: `docs/research/naming.md`, `docs/plan/legal.md`.

- **Goal:** a final name with an available domain.
- **Files:** `scripts/domain-check.py` (registry RDAP lookups), `docs/research/naming.md`, app name in
  `site/data/i18n/*.json` and `site/index.html`.
- **You do:** choose the name; register the domain (for example through Cloudflare Registrar).
- **Done when:** the shortlist has dated RDAP results; the site loads on `https://<domain>`.
- **Verify:** RDAP output kept in `docs/research/naming.md`; `curl -sI https://<domain>`.
