# Design: the retro space-age poster

**Sources:** `/Users/zim/Claude Code/Mekong/DESIGN_SYSTEM.md` and the `retro-poster` tuning in
`/Users/zim/Claude Code/Mekong/tools/style-tiles/round2.json`. The poster image is personal reference
only: never commit, publish or embed it.

**Direction**
- **Grounds:** cream poster paper by day and the navy night poster at night, following the device.
  (Replaced 2026-12-25 by the owner's pick of the seaside look, `docs/plan/design-update.md`; it applies to the live screens until they are rebuilt.)
- **Colour roles:** one sun orange is the only action colour; red means danger only.
- **Stripes:** rust, teal, mustard and sage, never orange. Mekong measured the poster's orange stripe at
  dE00 5.3 from the action colour, so it would read as a button.
- **Very nostalgic, so more of the poster than Mekong uses:**
  - the main button shows the emblem (an open book of three stripe pages with the sun rising above it,
    and four-point stars); the logo is the same book and sun, beside the name;
  - a thin inset poster frame on Home and on keepsake covers;
  - stripe bands under headers and on dividers and empty states;
  - poster-style keepsake covers;
  - optional paper grain, never behind body text;
  - a 1970s display face for titles, chosen in slice 3; scripts it lacks fall back to system fonts.
- **Exclusion:** the design never imitates NASA's logotype, insignia or artwork. The app has its own emblem.

**Tokens.** Contrast was measured with the WCAG formula and is compared unrounded. Floors: normal text
7:1, large bold text (24px and up) 4.5:1, graphics 3:1.

| Token | Day: ratio on bg / surface / surface-2 | Night: ratio on bg / surface / surface-2 |
|---|---|---|
| bg · surface · surface-2 | #F3EBDA · #FBF7EE · #EDE3CF | #131A2E · #1C2541 · #243050 |
| ink | #17203A: 13.6 / 15.1 / 12.6 | #F3E8D2: 14.2 / 12.4 / 10.7 |
| ink-soft | #404961: 7.6 / 8.4 / 7.0 | #C2BEB4: 9.3 / 8.1 / 7.0 |
| accent text | #86350B: 7.0 / 7.8 | #FF965E: 8.1 / 7.0 |
| teal text | #0C5754: 7.1 / 7.8 | #51C2BE: 8.1 / 7.1 |
| danger text | #9B0E33: 7.1 / 7.8 | #FF90A0: 8.0 / 7.0 |
| action fill / label (large bold only) | #E8632A / #17203A: 4.79 | #E8632A / #131A2E: 5.14 |
| danger fill / label | #B0103A / #FFFFFF: 7.04 | #FF6B81 / #1F0705: 7.03 |
| border-strong · hairline | #6E7488 (4.35 on surface) · #DDD1B9 | #8A93AE (4.94) · #34405E |
| sun graphic · star | #E05C24 (3.09) · #8F6400 (4.44) | #E8632A (5.14) · #F2B544 (9.44) |
| stripes rust · teal · mustard · sage | #92452B · #006E79 · #AC7C19 · #6C8C5D (3.1 to 5.7) | #D89683 · #40A8AF · #F5C26F · #95A430 (6.1 to 10.6) |

- Coloured text sits on bg or surface only.
- Four text shades were deepened or lightened from Mekong's AA values to reach 7:1; the grounds, fills
  and stripes are Mekong's own.

**Type, space and shape**
- **Type:** the UI uses the system-ui stack; stories use "Iowan Old Style", Palatino, Georgia, serif,
  with system fallbacks per script. Sizes are 1.125 / 1.25 (body) / 1.5 / 2 / 2.5 rem (18 / 20 / 24 / 32
  / 40 px). Line-height is 1.5 (headings 1.2); the story measure is 34em.
- **Space:** 4, 8, 12, 16, 24, 32, 48, 64 px, expressed in rem.
- **Shape:** radius 8 / 16 / 24 px and pill; tap targets 64px or more; the emblem 160px or more across on
  a phone.
- **Breakpoints:** 768px and 1024px.
- **Motion and focus:** 200ms, none under reduced motion; the focus ring is 4px of ink at a 3px offset.
