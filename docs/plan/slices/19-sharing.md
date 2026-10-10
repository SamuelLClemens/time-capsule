# Slice 19: Sharing

Issue: [#26](https://github.com/SamuelLClemens/time-capsule/issues/26).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`.

- **Goal:** a person shares a keepsake through a private link that they can revoke.
- **Files:** `migrations/0008_shares.sql`, `functions/api/shares/`, `functions/s/[token].js`,
  `site/js/screens/share.js`.
- **Done when:** a link opens a keepsake signed out on another device; location is absent unless added;
  revoking returns 404.
- **Verify:** curl; CDP; database.
