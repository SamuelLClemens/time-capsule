# Slice 13: Family and kid mode

Issue: [#20](https://github.com/SamuelLClemens/time-capsule/issues/20).

**Build order:** built after slice 22. It also completes the child criteria deferred from slices 20 and 21.

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/legal.md`.

- **Goal:** a child keeps a picture journal under a parent's account.
- **Files:** `migrations/0007_profiles_kids.sql`, `site/js/screens/family.js`, `kid.js`,
  `functions/api/profiles/`.
- **Done when:** a parent adds a child profile; the child journals three entries with photos and spoken
  prompts; the child cannot reach settings, sharing or location; another parent cannot see the child.
- **Verify:** `test_api.py`; CDP screenshots of kid mode; axe.
