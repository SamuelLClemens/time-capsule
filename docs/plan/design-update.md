# Design update (owner request, 2026-12-25)

Owner, word for word: "the design of be4now needs a massive update
I want to use gemini and gpt the way we have and council this the way we have and get the right tools and make it look human and make it look impressive and professional and not ai slop"

**Status: picked; building in slices.** Home is rebuilt (`site/css/home.css`); other screens keep the poster
look until their slice. It goes before B4-MIGRATE-ONE.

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

## Quality rule (relayed by the CEO chat, 2026-12-25)
The owner, word for word, in the CEO chat: "I want to make sure we are using the right tools to make
everything look the most realistic and most impressive / In general I want our work to look like a human
made it always". The CEO chat's reading: before every visual or text change check the tool-radar design
drawers, have a fresh critic hunt for AI tells, and run `unslop` on shipped text.

## Owner pick (2026-12-25, CEO chat form, relayed)
Picked: "A, seaside (Recommended)". Option text: "With boxed small buttons from B, and your family photo or a
plain page instead of a drawn relative. This also ends the old rule of cream poster paper by day."
Before any production screen: a proof with three unlike stories (one sad), one fixed scenery set plus a photo
slot, at 200% text, in Hebrew and at night. Hebrew font Rubik: owner "Yes (Recommended)" (2026-12-25, relayed);
shipped as a Hebrew-only subset with its OFL text in `site/fonts/`.

## Later slices
- Saved-story pages without a photo look plain (critic): improve within the pick; no new drawings without asking.
- The proof's untrue copy (a named asker, a family book) stays off Home until the feature is real.
