# be4now: DESIGN MASTER, part 4 of 4 (sections 8 and 9: owner decisions, source index)

Parts: [DESIGN-MASTER.md](DESIGN-MASTER.md), [DESIGN-MASTER-2.md](DESIGN-MASTER-2.md), [DESIGN-MASTER-3.md](DESIGN-MASTER-3.md), [DESIGN-MASTER-4.md](DESIGN-MASTER-4.md)

## 8. Open owner decisions

Legal and privacy items are options for the owner. They are not legal advice and not reviewed by a lawyer. Counsel contacts: Omer Hanegbi or Omri Siri.

1. **Dictation:** on-device only (some languages missing) / a yes per use / keep as is with the screen text. Recommended in the audit: on-device only, or a yes per use. `AUDIT-2026-12-17.md`, `privacy-design.md` question 2.
2. **Where stories are kept:** A readable on servers, B own keys, C B plus optional sealed vault, D end to end for everything. Technical recommendation C (B first). Legal item. `privacy-design.md`.
3. **Region:** EU only now / automatic with a privacy note / counsel first. Legal item, no recommendation. `privacy-design.md`.
4. **Removal from a story:** hide at once / writer decides / delete including writer's copy. Legal item. `privacy-design.md`.
5. **Consent texts and privacy and terms drafts:** the owner reads and OKs (L4), with Omer Hanegbi or Omri Siri before publishing. `plan/consent-drafts.md`, `plan/privacy-draft.md`, `plan/terms-draft.md`.
6. **Help list for self-harm situations (slice 10, decision 9):** confirm with counsel before the AI key is switched on. `plan/decisions.md`.
7. **Live switches:** one yes per migration 0003 to 0008 and the purge Worker (recommended: yes after counsel reads the 30-day text); sign-in provider steps; AI key and model. `HANDOFF.md`.
8. **New name:** choose from the five (recommended TellBeacon per handoff; no trademark clearance). `HANDOFF.md`, `research/naming-shortlist-2026-12-15.md`.
9. **Slice 12 map:** plain SVG plot now (recommended) vs vendoring a basemap (needs licence and 3 sources). `HANDOFF.md`.
10. **B4-DESIGN2 pick:** the three direction pictures go on the owner desk; owner may pick other than recommended. Any privacy promise word on Home is a legal point for the owner first.
11. **Reward design:** a "kept" moment and count, and the written no-streaks rule. `DESIGN-AUDIT-2026-12-16.md`.
12. **Repository visibility:** project file says private, GitHub reported public on 2026-12-18; Actions minutes policy depends on it (global rule 5b). UNKNOWN, owner to confirm.
13. **Design order of sites:** owner may reorder (be4now currently fifth).

## 9. Source index

Read in full or by grep for this merge (link, do not delete). Paths relative to `/Users/zim/Claude Code/time-capsule` unless absolute.

Project docs
- `docs/DESIGN.md` (style gate, O4, slice 4 components)
- `docs/DESIGN-AUDIT-2026-12-16.md` (17 of 20; F1 to F6)
- `docs/design-review-2026-12-14.md` (C12, ten points, StoryWorth numbers)
- `docs/privacy-design.md` (data map, options A to D, writer decides; read to line 120)
- `docs/AUDIT-2026-12-17.md`, `docs/audit-2026-12-17-detail.md` (4.8 of 10; measurements)
- `docs/AUDIT-2026-12-09.md` (first 60 lines: 20 scores, plan header)
- `docs/plan/design.md`, `docs/plan/accessibility.md`, `docs/plan/decisions.md`, `docs/plan/slices/17-example-and-tutorial.md`, `docs/plan/slices/23-feels-like-home.md`, `docs/plan/languages.md` (headlines only)
- `docs/PLAN.md`, `docs/HANDOFF.md` (design parts)
- `docs/SCORE-2026-12-14.md`, `docs/plan/plan-to-9-2026-12-14.md` (grep for design and C12 rows)
- Related, not read in full: `docs/privacy-signal.md`, `docs/privacy-sources.md`, `docs/audit-shots/`, `docs/research/naming-shortlist-2026-12-15.md`, `docs/plan/consent-drafts.md`, `docs/plan/privacy-draft.md`, `docs/plan/terms-draft.md`, `site/css/tokens.css`

Shared files (private, workspace root, outside this repository: do not copy into it)
- `/Users/zim/Claude Code/reports/design-upgrade-plan-2026-12-18.md` (section 3 method, scorecard, sections 4 and 5e be4now brief, decisions list)
- `/Users/zim/Claude Code/reports/design-leaders-2026-12-10.md` (11 leaders, principles 1 to 12)
- `/Users/zim/Claude Code/reports/ui-libraries-lessons-2026-12-17.md`
- `/Users/zim/Claude Code/docs/DESIGN-CHECKLIST.md` (Almanac-specific; method parts only)

Memory notes (`/Users/zim/.claude/projects/-Users-zim-Claude-Code/memory/`)
- `design-brief-and-choiceful-libraries.md`, `design-loop-fresh-critic.md`, `design-model-best-designed-sites.md`, `privacy-model-signal-not-social-networks.md`

After this merge, this file is the first read for design; the sources above remain as detail and history.
