# Measured accessibility and languages (round 7)

Part of the competitor research; the summary is in `README.md`. Measured by a research agent on 2026-10-12; the
session re-ran the same script on Told and StoriedLife and got the same text and target figures (Told's targets
under 24 px moved from 10 to 12 between loads).

**Our baseline, same script, same day:** slice 1 Home (a skeleton with 4 text elements, so not like for like):
AA 100%, AAA 100%, smallest text 20 px, 0 of 2 targets under 44 px, in English and in Hebrew (`dir="rtl"`).

## Method and limits

- Date 2026-10-12. Headless Chrome over CDP, 375x812 mobile emulation, prefers-color-scheme light. One load per page, 2 seconds wait after load, no scrolling, no clicks, no cookie acceptance. Home page plus one inner page (pricing or how-it-works) where one exists.
- Table values are the home page. Inner page values are in the notes. Counts differ a little between loads on animated pages.
- Contrast: WCAG 2 ratio of computed text colour on the first opaque ancestor background (transparent layers blended). AA is 4.5, or 3 for large text (24 px, or 18.66 px bold). AAA is 7, or 4.5 for large. Percentages use determined elements only. Undetermined (second number in the text column) means a background image on an ancestor, or an img, video or canvas under the text centre. SVG text, symbol-only text (emoji, quotes, arrows) and consent banners are excluded.
- Targets: visible a, button, input, select, [role=button]. "Under 44" counts all; "under 24" ignores inline links inside paragraphs. Items wholly outside the 375 px width or clipped by an overflow ancestor count as not visible.
- Limits: backgrounds drawn by pseudo-elements or sibling overlay layers are not seen; lazy content below the fold may be missing; stylesheets from other origins could not be read for RTL rules; automated checks are not a full audit. Language lists were read from the DOM only.

## Summary (home page, 375 px)

Columns: text = determined/undetermined text elements; AA and AAA = % of determined; lowest = lowest ratio; <16px = % of text elements under 16 px; Img no alt = img without an alt attribute; Statement = a link containing "accessibility" on the pages measured; Landmarks = main/nav/header/footer counts.

| Site | Text det/undet | AA % | AAA % | Lowest | Min px | <16px % | Targets <44 | Targets <24 | Lang | Skip link | Img no alt | Unnamed | Landmarks | UI languages | Statement |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Told | 36/2 | 100 | 22.2 | 4.59 | 12.5 | 52.6 | 14 of 18 | 10 | en | yes (to #reserve, not main) | 0 of 6 | 0 | 1/1/1/1 | 1 (no switcher); He no, Ar no | none found |
| Storyworth | 71/28 | 98.6 | 74.6 | 1.62 | 12 | 16.2 | 23 of 31 | 18 | en-US | no | 0 of 90 | 2 | 0/0/0/1 | 1 (no switcher; /es page exists, not linked); He no, Ar no | yes (/accessibility): names no standard, no date |
| Remento | 153/16 | 95.4 | 91.5 | 3.2 | 10.08 | 50.9 | 57 of 78 | 42 | EN | no | 0 of 153 | 0 | 1/6/1/1 | 1 (no switcher); He no, Ar no | none found |
| StoriedLife | 196/0 | 75.5 | 53.6 | 2.33 | 9 | 54.6 | 65 of 72 | 8 | en-US | no (pricing: yes) | 0 of 54 | 2 | 0/2/0/0 | 1 (no switcher); He no, Ar no | none found |
| Meminto | 142/13 | 100 | 72.5 | 4.82 | 10.88 | 67.7 | 62 of 78 | 51 | en | yes | 0 of 95 | 0 | 1/6/1/1 | 5: en de es pt pt-BR (menu; hidden at 375px until opened); He no, Ar no | none found |
| Life-Story.ai | 157/5 | 100 | 98.1 | 5.12 | 12.6 | 32.1 | 25 of 54 | 2 | en | no | 0 of 23 | 4 | 1/1/1/1 | 2: en fr; He no, Ar no | none found |
| Storii | 81/4 | 88.9 | 65.4 | 2.21 | 12 | 70.6 | 38 of 51 | 10 | en-US | no | 0 of 57 | 0 | 0/12/0/1 | 1 shown; 6 published (en es fr pt-BR zh ja), no switcher found; He no, Ar no | none found |
| memoir.bot | 211/0 | 99.5 | 53.1 | 4.4 | 12 | 58.8 | 44 of 49 | 26 | en | no | 0 of 4 | 0 | 1/1/1/1 | 1 (no switcher); He no, Ar no | none found |

No site offers Hebrew or Arabic, and none supports dir="rtl" for its own UI. RTL rules found were from third-party widgets only (OneTrust on Storyworth, WordPress plugins on StoriedLife). Every page loaded with HTTP 200 and no horizontal overflow at 375 px.

## Notes per site

- **Told.** Skip link exists but jumps to the closed-beta sign-up section, not to main content. Short page (36 text elements). AAA is low because the accent colour is 4.59:1 on cream. No separate pricing or how-it-works page (anchors on the home page), so no inner page measured.
- **Storyworth.** 28 of 99 text elements sit on photos or background images and are undetermined, so the percentages cover 71 elements. The lowest ratio is a reviewer avatar initial. Only a footer landmark (no main, nav or header). Unnamed links: logo link (empty-alt image) and a Trustpilot link. The /es page sets lang=es but its H1 reads in English. The statement page is 1,125 characters with no WCAG level and no date. Consent banner covers 67 of 812 px. Inner page /storyworth-pricing: AA 100, AAA 84.5, lowest 5.32, smallest 12 px, targets under 44 28 of 31, under 24 16, no alt 0, unnamed 0, skip link no.
- **Remento.** Smallest text 10.08 px; half of all text is under 16 px. The Termly consent banner covers 359 of 812 px (44%) at load (excluded from the numbers). html lang is "EN" (upper case, valid). Lowest ratio is 12 px grey feature lines. Inner page /how-it-works: AA 100, AAA 93.3, lowest 5.18, smallest 10.08 px, targets under 44 34 of 47, under 24 21, no alt 0, unnamed 0, skip link no.
- **StoriedLife.** Weakest result. 9 px text; 48 of 196 text elements fail AA, among them photo-condition buttons (Faded, Torn and others) at 2.33:1. Home has no main, header or footer landmark and no skip link (pricing has one). Two unnamed logo links. Pricing page: newsletter text "Receive updates on new features" is white on white (1:1, invisible in a screenshot) and 13 of 53 images have no alt attribute. Inner page /pricing: AA 89, AAA 54.8, lowest 1, smallest 12 px, targets under 44 33 of 33, under 24 2, no alt 13, unnamed 2, skip link yes.
- **Meminto.** Most complete structure: skip link on both pages, no unnamed controls, no missing alt, 5 UI languages. 13 text elements sit over images (undetermined). Many links 14 to 20 px tall and 16 px checkboxes: 51 targets under 24 px. html carries dir="ltr" but no RTL language is offered. Consent banner covers 207 of 812 px (excluded). Inner page /pricing: AA 100, AAA 82.9, lowest 4.72, smallest 11.2 px, targets under 44 56 of 63, under 24 49, no alt 0, unnamed 0, skip link yes.
- **Life-Story.ai.** Best text contrast and fewest small targets, but no skip link and four unnamed social-icon links. EN/FR picker appears in header and footer. No separate pricing or how-it-works page (anchors on the home page), so no inner page measured.
- **Storii.** Six language versions are live (checked /es /fr /pt-br /zh /ja, each sets a matching html lang), but I found no switcher link in the home DOM. Carousel dots are 8x8 px. 12 nav landmarks, no main. Lowest ratio 2.21:1 is a faded "Featured in" label. Counts moved by a few elements between loads (AA 85.2 to 88.9 across three loads). Inner page /pricing: AA 96.6, AAA 67.2, lowest 3.62, smallest 12 px, targets under 44 37 of 45, under 24 8, no alt 0, unnamed 0, skip link no.
- **memoir.bot.** Text is dark-theme muted grey at 4.6 to 4.7:1, so AA passes (one 4.4:1 failure) but AAA reaches only 53%. Nav links are 17 px tall. 26 targets under 24 px. Inner page /pricing: AA 100, AAA 75.3, lowest 4.62, smallest 12 px, targets under 44 35 of 35, under 24 25, no alt 0, unnamed 0, skip link no.

## Five lowest ratios (home page, text cut to 30 characters)

- Told: 4.59 "A book of their life - before" (13px); 4.59 "Closed beta" (13px); 4.59 "Sign in ->" (16px); 4.94 "Notify me at launch" (17px); 5 "Closed beta" (12.5px)
- Storyworth: 1.62 "c" (20px); 4.76 "BUY NOW - STARTING AT $69" (14px); 4.76 "SEE PLANS - starting at $69" (14px); 6.94 "Starting at" (16px); 6.94 "$69" (16px)
- Remento: 3.2 "Their voice plays back on ever" (12px); 3.2 "Works on any phone, no app or" (12px); 3.2 "Digital delivery available" (12px); 3.2 "No writing required, they just" (12px); 3.78 "Your purchase includes" (14px)
- StoriedLife: 2.33 "Faded" (14px); 2.33 "Scratched" (14px); 2.33 "Torn" (14px); 2.33 "Black & white" (14px); 2.33 "Water-damaged" (14px)
- Meminto: 4.82 "As seen in" (11.52px); 4.82 "USA TODAY" (17.6px); 4.82 "FOX" (17.6px); 4.82 "Yahoo" (17.6px); 4.82 "CBS Austin" (17.6px)
- Life-Story.ai: 5.12 "Buy now" (20px); 5.12 "Buy now from $99" (20px); 8.52 "Printable gift card included" (12.6px); 8.52 "1 year of app access, first pr" (12.6px); 20.12 "Write the story" (26.46px)
- Storii: 2.21 "Featured in" (12px); 2.38 "Ready to record your" (26px); 2.38 "family's legacy with Storii?" (26px); 3.03 "Record your first story" (14px); 3.33 "Google Play" (14px)
- memoir.bot: 4.4 "Free to start. No credit card" (14px); 4.62 "(c) 2026 Memoir. All rights rese" (14px); 4.62 "Built by" (14px); 4.62 "launch52.ai" (14px); 4.63 ""I want to tell you about my g" (14px)

## Sources (all loaded 2026-10-12)

- https://toldstories.co/
- https://welcome.storyworth.com/
- https://welcome.storyworth.com/storyworth-pricing/
- https://welcome.storyworth.com/accessibility
- https://www.remento.co/
- https://www.remento.co/how-it-works
- https://storiedlife.ai/
- https://storiedlife.ai/pricing/
- https://www.meminto.com/ (redirects to https://meminto.com/)
- https://meminto.com/pricing/
- https://life-story.ai/ (site appends ?utm_source=Direct)
- https://www.storii.com/
- https://www.storii.com/pricing
- https://memoir.bot/
- https://memoir.bot/pricing
- Alternate language pages: https://welcome.storyworth.com/es, https://www.storii.com/es /fr /pt-br /zh /ja, https://life-story.ai/fr, https://meminto.com/de/ and /br/ (language and dir checks only).
