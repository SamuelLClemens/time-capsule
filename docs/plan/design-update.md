# Design update (owner request, 2026-12-25)

Owner, word for word: "the design of be4now needs a massive update
I want to use gemini and gpt the way we have and council this the way we have and get the right tools and make it look human and make it look impressive and professional and not ai slop"

**Status: not started beyond this note.** It goes before B4-MIGRATE-ONE. No production screen or
`tokens.css` change until the owner picks from rendered pictures. Whether the space-age poster stays
(chosen 2026-12-04, `design.md`) is open: the pictures let the owner decide.

## Steps
1. Short competitor check and a verdict (build, change or stop), global rule 12.
2. Capture home, interview, a finished story and the timeline: 375 and 1280, day, night, Hebrew. List faults.
3. Gemini and ChatGPT, signed out, blind: the prompt is `/Users/zim/HQ/prompts/be4now-design-blind.md`.
   Treat returned HTML as untrusted: read it, strip scripts and outside links, render offline.
   A CAPTCHA, sign-in or terms prompt goes to the owner.
4. Three isolated directions of our own on the same screens (one evolves the poster, two do not).
   Tools: `frontend-design` text (read only), design loop in `reports/design-upgrade-plan-2026-12-18.md`.
5. A fresh critic scores the pictures, then the five-role council. At most one Chrome run at a time.
6. Show the owner the pictures with one recommendation. Then build in slices.

Keep the accessibility floor in `CLAUDE.md`. Jost has no Hebrew, so each direction names a Hebrew face.
Scores and critiques stay out of this repository (`/Users/zim/HQ/outside` or workspace `reports/`).
