# Slice 24: Launch readiness

Issue: [#31](https://github.com/SamuelLClemens/time-capsule/issues/31).

Read also: `docs/plan/security.md`, `docs/plan/data.md`, `docs/plan/legal.md`, `docs/plan/accessibility.md`.

- **Goal:** everything a person puts in can come out and can be deleted, the limits are fair, and the
  app passes a full accessibility audit.
- **Files:** `functions/api/export.js`, `functions/api/account.js`, `functions/_lib/quota.js`,
  `scripts/test_api.py`, `docs/LAUNCH.md`.
- **Done when:**
  - the export is a zip with all text, photos and clips;
  - every language says, in settings and on the privacy page, that people can download everything at any
    time;
  - a continuity statement says what happens to people's stories if the service ever stops (notice and
    export), cleared with the organization's legal contacts;
  - deletion removes the D1 rows and R2 objects (checked by query);
  - the allowances and the budget cap trip gracefully;
  - sampled logs hold no personal data;
  - a full VoiceOver walkthrough passes, and axe shows zero serious or critical issues on every screen.
- **Verify:** zip listing; counts before and after; log sample; audit notes.

**Note (2026-12-04):** the data region is automatic (decisions row 1). The privacy page carries a visible disclaimer saying so. Its wording is a legal text: the owner signs it off, and the legal contacts Omer Hanegbi or Omri Siri are asked first unless the owner confirms their permission in writing.
