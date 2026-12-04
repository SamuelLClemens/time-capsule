# Design: style gate results (slice 3)

Status: closed. The owner picked intensity B with a geometric sans (O4, 2026-12-04). The face is Jost, self-hosted
(see "Owner decision (O4)"). Changing the pick later changes tokens and components only.

## How to view the gallery
- Serve `tools/style-gate/` and open `gallery.html`, or run
  `python3 tools/style-gate/capture.py OUTDIR "Georgia, serif"` to write three contact sheets:
  `home-story-375.png`, `home-story-1280.png`, `titles-375.png`.
- Each sheet shows day and night. Day and night are forced from the tokens in `site/css/tokens.css`, so a tile
  shows both whatever the device is set to.
- The gallery is a private tool. It is not under `site/` and is never published.

## The three intensities
- A: stripes only. Quietest; no emblem, frame or stars.
- B: stripes, the round emblem, a thin frame and four-point stars.
- C: the full poster: B plus paper grain and a heavier frame, with the 1970s display face.
- Seen on the sheets: A, B and C are clearly distinct at 375px in day and night, with the sun-orange action
  button unchanged in all three. Titles in all 11 launch scripts fit the C poster at 375px without clipping.
  The test strings are not product translations.

## Display face candidates (measured)
Method: browser canvas, 20px, system faces as stand-ins. Coverage counts a glyph as present when the face changes
its width against the bare fallback. These are approximations, not exact. Chinese, Japanese and Hindi are drawn
by the system fallback face for every candidate, so a coverage of 0 means "needs a script-specific font", not a
defect of the Latin face. Hebrew and Arabic figures are unreliable for the same reason.

Title width in px at 20px (the same sentence in each language, so compare within a column only):

| Face | en | es | de | fr | pt | ru | he | ar |
|---|---|---|---|---|---|---|---|---|
| Futura | 261 | 238 | 393 | 363 | 304 | 296 | 218 | 173 |
| Avenir Next | 260 | 234 | 394 | 359 | 300 | 282 | 213 | 168 |
| Optima | 245 | 225 | 371 | 341 | 282 | 293 | 216 | 171 |
| Didot | 257 | 235 | 394 | 361 | 292 | 293 | 216 | 171 |
| Georgia | 250 | 228 | 383 | 353 | 286 | 278 | 213 | 168 |

Cyrillic coverage: Avenir Next and Georgia 100%; Futura, Optima and Didot 6% (they fall back).
Latin coverage (en, es, de, fr, pt): 100% for all five.

## What this means
- Futura and Optima carry the 1970s feel but have no Cyrillic: Russian would silently use a different face.
- Avenir Next and Georgia cover Cyrillic. Georgia is a serif, close to what the sheets use now.
- Shipping needs a self-hosted open font (CSP is `'self'`, no CDN). System faces are not available on every
  device, so none of these five can ship as is. Candidate open faces to evaluate after the pick: a geometric sans
  with Latin and Cyrillic for headings, plus Noto families for Hebrew, Arabic, Devanagari, Chinese and Japanese.
- Legibility at 20px was checked by eye on `titles-375.png`: all 11 scripts read clearly at day and night.

## Owner decision (O4)
Picked 2026-12-04: intensity B (stripes, emblem, frame, stars) and a geometric sans.
- Face: Jost 3.710, variable weight 100 to 900, SIL Open Font License 1.1 (`site/fonts/jost-OFL.txt`), one file
  `site/fonts/jost-variable.woff2` (50,396 bytes, SHA-256 22f00b05...065fa7). A Futura-style face, so it keeps the 1970s feel.
- Coverage measured from the font's cmap: Cyrillic 64 of 64 basic letters, 10 of 10 Latin-extended test letters
  (Spanish, German, Polish, Hungarian, Portuguese). No Hebrew, Arabic, Devanagari, Chinese or Japanese: those
  fall back to the system and Noto faces in `--font-ui`. Self-hosted Noto subsets for them are a later step.
- Applied in `site/css/tokens.css` (`--font-display`, `--font-ui`); stories keep the serif.

## Slice 4 components (built)
- `site/css/components.css`, `site/js/lib/ui.js`: button (primary, quiet, danger, disabled), card, field with a
  mic, read-aloud button, record states (shape plus words), emblem, stripe arc, stars, text size control.
- `site/js/lib/textsize.js`: 100, 150 or 200 percent, kept on the device. Open `/#gallery` on a local address.
- Guard `contrast`: measures every token pair against the floor, day and night.
- Measured at 375px: no horizontal overflow and no tap target under 64px at 100, 150 and 200 percent text.
- Not done: vendored axe-core and `tools/a11y.py` (need Node or a pinned download), VoiceOver pass.
