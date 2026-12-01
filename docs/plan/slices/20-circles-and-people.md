# Slice 20: Circles and people

Issue: [#27](https://github.com/SamuelLClemens/time-capsule/issues/27).

**Build order:** built right after slice 10 (see `docs/PLAN.md`). The child criterion waits for slice 13.

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/legal.md`.

- **Goal:** a family or a group of friends shares a private circle, and the circle knows its people and how
  they are related.
- **Files:** `migrations/0010_circles.sql` (`circles`, `memberships`, `invites`, `people`, `relationships`),
  `functions/api/circles/`, `functions/_lib/access.js` (circle rules inside `canAccess`),
  `site/js/screens/circle.js`, `site/data/i18n/*.json`, `scripts/test_api.py`.
- **Done when:**
  - a keeper creates a family circle and a friends circle, and invites a member by a private link that
    expires;
  - members add people who do not use the app, including someone who has died, and set relationships
    (parent, partner, sibling, friend);
  - a member can leave, a keeper can remove a member, and anyone outside the circle gets 404;
  - a child takes part only through the parent's profile.
- **Verify:** `test_api.py` cases for another circle, leaving and removal; CDP screenshots at 375 and 1280,
  day and night; axe.
