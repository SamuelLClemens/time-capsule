# Slice 21: Launch readiness

Read also: `docs/plan/security.md`, `docs/plan/data.md`, `docs/plan/legal.md`, `docs/plan/accessibility.md`.

- **Files:** `functions/api/export.js`, `functions/api/account.js`, `functions/_lib/quota.js`,
  `scripts/test_api.py`, `docs/LAUNCH.md`.
- **Done when:**
  - the export is a zip with all text, photos and clips;
  - deletion removes the D1 rows and R2 objects (checked by query);
  - the allowances and the budget cap trip gracefully;
  - sampled logs hold no personal data;
  - a full VoiceOver walkthrough passes, and axe shows zero serious or critical issues on every screen.
- **Verify:** zip listing; counts before and after; log sample; audit notes.
