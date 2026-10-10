# Slice 14: Keepsake engine

Issue: [#21](https://github.com/SamuelLClemens/time-capsule/issues/21).

Read also: `docs/plan/keepsakes.md`, `docs/plan/design.md`, `docs/plan/accessibility.md`.

- **Goal:** the first keepsakes: Photobook and Autobiography.
- **Files:** `site/data/formats/photobook.json`, `autobiography.json`, `site/js/screens/keepsake.js`,
  `reader.js`, `site/js/lib/pages.js`, `site/css/print.css`, `functions/api/keepsakes/`,
  `migrations/0007_keepsakes.sql`.
- **Decision:** the PDF method (browser print or Cloudflare Browser Rendering).
- **Done when:** both formats render from the example collection with poster-style covers; the reader
  reads aloud; a PDF downloads and looks right at A5 and Letter.
- **Verify:** PDF page images; CDP screenshots; axe on the reader.
