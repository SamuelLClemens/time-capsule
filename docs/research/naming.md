# Naming

Research from the kickoff, 2026-10-10. The owner chose be4now on 2026-11-30; the decision and its checks are below.
Re-run `python3 scripts/domain-check.py <names> --tlds com,app` before registering, because a free name
can be taken at any moment.

## Decision: be4now (2026-11-30)
The owner chose **be4now** as the name. The shortlist below came before the choice and is kept as the record.

Domains (checked 2026-11-30, 09:26 UTC):
- `be4now.com`: registered (RDAP HTTP 200). RDAP does not show the holder, and the site does not resolve. The owner
  states that the domain is theirs; the registrar has not verified this.
- `be4now.net`, `be4now.app`, `be4now.co`, `be4now.io`: not registered (HTTP 404).

Name check (landscape note: `competitors/landscape-2026-11.md`):
- Web search found no app, company or trademark that uses the exact string.
- Near-matches to review in clearance: BeNow and Be Now (meditation), BeHereNow (social), BE NOW (a dental mark in a
  different class), BE4Group (commerce) and Be4 (a small funded company; field unknown).
- Trademark clearance is not done. USPTO, EUIPO and WIPO were not directly reachable. The question goes to the
  organization's legal contacts (topic in `plan/legal.md`).

## What the name must do
- It must be easy to say and spell in the 11 launch languages, with no awkward meaning in any of them (a
  native speaker checks each one).
- It must fit stories, memory and the retro space-age poster look.
- It needs a free domain: `.com` first, `.app` second.
- No product with the same name should exist in the same category (checked with a web search).
- It must pass trademark clearance. That check goes to the organization's legal contacts and is not done here.

## Shortlist
| Name | Domains not registered on 2026-10-10 | For | Against |
|---|---|---|---|
| **Orbit Stories** (recommended) | orbitstories.com, orbitstories.app | Space-age, matching the poster look. "The people in your orbit" is the family idea. "Orbit" is close to the local word in Spanish, Portuguese, German, French and Russian. No app of this exact name was found. | "Orbit" alone is a crowded brand word (several unrelated "Orbit" apps exist), so the trademark check matters. |
| My Story Capsule | mystorycapsule.com, mystorycapsule.app | Continues the working title; says what it is. | Many "capsule" memory apps already exist (Capsule - Digital memories, Capsule Memories, My Time Capsule, Capsll), so it stands out less. |
| Tellstar | tellstar.app (the .com is taken) | A pun on "tell" and Telstar, the 1962 satellite; short. | Close to existing marks (Telstar, Telstra); no .com. |
| Storykeep | storykeep.app (the .com is taken) | Plain meaning, warm. | No .com; generic. |
| Hearthstory | hearthstory.app (the .com is taken) | Homely, as the owner asked ("feel like home"). | No .com; "th" is hard to say in several launch languages. |
| Time Capsule Stories | timecapsulestories.com | The owner's own phrase. | Long; "Time Capsule" was an Apple product name. |
| Family Golden Record | familygoldenrecord.com | Echoes NASA's 1977 Golden Record, itself a time capsule of human voices and pictures. | Long. |

## Checked and already registered (.com unless marked)
storynaut, storynauts, tellstar, tellstars, storyorbit, lifeorbit, memoryorbit, storylaunch, launchmystory,
goldenrecord, mygoldenrecord, ourgoldenrecord, storycapsule, lifecapsule, memorycapsule, talecapsule,
capsulestories, mytimecapsule, retrocapsule, hearthstory, hearthstories, storyattic, kinstory, kinstories,
heirloomstory, heirloomstories, keepsakely, storykeep, storykeeper, lifetales, dearfuture, tellmeagain,
tellmeyourstory, talewise, everstory, forevertold, toldforever, livingchapters, lifechapters, storybound,
mylifeposter, skylarkstories, missionmemory, memorymission, starstories, tellora, storaya, capsulo, recordia,
lumastory, kinfable, goldentell, moonletter, skyletter, retrostory, kinscribe, voyagelog, lifelogue,
storiette, talestar, tellastar, orbitales, storynova, novastory, astrostory, cosmostory, storycosmos,
rocketstory, storyrocket, capsulestory, ourstorycapsule, storyvoyager, lifevoyager, memoryvoyager.
On `.app`: storynaut, storyorbit, storycapsule, lifecapsule, goldenrecord, everstory, dearfuture, talewise,
kinstory, memorycapsule.

Also free on `.app`: keepsakely.app and storyattic.app.

## Method and sources
- **Registration:** Verisign RDAP for `.com` and `.net` (`rdap.verisign.com`); the rdap.org bootstrap for other TLDs.
  Verisign returns HTTP 400 for other TLDs, which is not a result. An HTTP 404 means the registry had no record;
  HTTP 429 means the check is unknown and should be repeated.
- **Free alternatives (`.com`, HTTP 404 on 2026-11-30):** kanelu.com, lifeofu.com, jarofyou.com.
- **Name conflicts:** web searches on 2026-10-10. They found no app named "Orbit Stories" or "My Story
  Capsule". They did find these similar names:
  - [Orbit - Affirmation Notifier](https://apps.apple.com/ca/app/orbit-affirmation-notifier/id6748240166)
  - [Orbit: Live Streaming](https://apps.apple.com/mx/app/orbit-live-streaming/id6742571147)
  - [My Time Capsule](https://apps.apple.com/us/app/id6744904334)
  - [Capsule - Digital memories](https://mwm.ai/apps/capsule-digital-memories/6758554454)
  - [Capsule Memories](https://apps.apple.com/us/app/-/id6760003207)
  - [Capsll](https://alternativeto.net/software/capsll/about)

## Domain connection (2026-12-02)
- RDAP (Verisign): `be4now.com` registered 2026-11-30 at Cloudflare, Inc.; expires 2028-11-30; nameservers on
  Cloudflare. The holder is not shown in RDAP; the owner states it is theirs.
- Pages project `time-capsule` (production branch `main`, output directory `site`, no build command). The custom
  domain `www.be4now.com` is active. The apex has a proxied placeholder `A` record, a single redirect rule
  (wildcard `https://be4now.com/*` to `https://www.be4now.com/${1}`, 301, query kept) and Always Use HTTPS is on.
- curl checks at 01:4x UTC: `http://be4now.com/a?x=1` 301 to `https://be4now.com/a?x=1`; `http://www.be4now.com/`
  301 to `https://www.be4now.com/`; `https://be4now.com/` 301 to `https://www.be4now.com/`;
  `https://www.be4now.com/` 200, title be4now.

## Next steps
1. Done: the owner chose be4now (2026-11-30).
2. Open: the legal contacts clear the trademark for be4now (topic in `plan/legal.md`).
3. Done: `be4now.com` is registered at Cloudflare and serves the site on `www`. Open: the owner confirms the renewal
   date in the Cloudflare dashboard. Other be4now domains are registered only after
   `scripts/domain-check.py be4now --tlds net,app` is re-run.
4. Done: slice 2 connected the domain to Cloudflare Pages.
