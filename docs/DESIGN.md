# Design: style gate results (slice 3)

Status: the gallery and measurements exist; the owner has not yet chosen (open action O4).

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
Pick one intensity (A, B or C) and one display direction (geometric sans or serif). Slice 4 builds the tokens and
components from that choice.
