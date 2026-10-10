# Time Capsule (working title)

An accessible app for every age to document anything: a life story, a trip, a child's picture journal. People
capture by AI interview, speech, writing, photos and optional location, and the app turns their stories into
keepsakes such as books. It is a web app on Cloudflare Pages, with 11 languages at launch.

Status: planning is done, and building starts with slice 1. This repository is private.

## Where things are
- `docs/README.md` is the map of the documentation. Each part is small: read only the parts a task needs.
- `docs/PLAN.md` lists the slices; each slice has its own file.
- `docs/HANDOFF.md` says where the last session stopped and what comes next.
- `CLAUDE.md` holds the project rules.
- `site/` is the published app, `functions/` the server code, and `scripts/` the checks.

## How work flows
1. Each slice and each open decision has a GitHub issue.
2. Work happens on a `feat/` branch and arrives as a pull request that says `Closes #<issue>`.
3. The `guards` checks run on every pull request.
4. The owner merges with "Squash and merge", and GitHub deletes the branch.

## First time on a new machine
```bash
git config core.hooksPath .githooks
```

This turns on the local checks: `pre-commit` runs `python3 scripts/check.py`, and `pre-push` refuses any push
to `main`.

## Safeguards on the free plan
The repository is private on GitHub Free, which has no branch rules for private repositories. These take their
place:
- the `pre-push` hook refuses pushes to `main`;
- the `main-via-pr` check fails when a commit reaches `main` without a merged pull request;
- gitleaks scans the whole history for secrets on every pull request;
- Dependabot watches the pinned GitHub Actions;
- only GitHub's own actions may run, pinned to full commit SHAs.

Upgrade to GitHub Pro, which adds branch rules for private repositories, when the app earns money or a second
person gets write access.
