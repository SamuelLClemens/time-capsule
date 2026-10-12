# Competitors

Desk research from the kickoff, 2026-10-10. Prices and features change often, so re-check a row before quoting
it anywhere. Every row links its main source; the method and its caveats are at the end.

## Summary
- Round 7 (2026-10-12) added a 12-product feature matrix (`matrix.md`), 20 new entrants and prior art for the
  four round 7 ideas (`entrants.md`), about 683 user reviews (`reviews.md`) and measured accessibility on 8
  sites (`a11y-languages.md`). `positioning.md` now holds the verified gaps, three candidate claims and the
  recommended first audience. Where the bullets below differ, the round 7 files are newer.
- The nearest competitors are memoir services: Storyworth, Remento, Meminto and at least eight small
  AI-interviewer start-ups such as StoriedLife. Most charge $49 to $199 up front or about $99 a year, and their
  keepsake is a memoir book.
- Every product found does one job: memoir, diary, child journal, photobook or travel. None combines an AI
  interview, a live trip with location, a child's own picture journal, a birth journey and several keepsake
  formats in one account. The search covered 27 products, and 3 more on 2026-10-11, so this means none was found, not that none exists.
- Languages are the clearest gap. Memoir services offer one to nine interface languages, and Storyworth's 35
  story-call languages leave out Hebrew and Arabic. StoriedLife claims 30 or more, including right to left, but
  publishes no list. Only general journals come close: Day One's 26 languages include all 11 of ours and Journey's
  15 include 10, but neither runs an interview.
- Few products document accessibility. Meminto and StoriedLife describe settings. Day One publishes a statement
  that targets WCAG 2.1 AA, but only for its subscription flows, and Storyworth's statement names screen
  readers, magnifiers, voice recognition and switch access without naming a standard. Seven App Store listings
  (Journey, Polarsteps, Tinybeans, Chatbooks, LifeBio, HereAfter AI, ChatMemoir) declare no accessibility
  features. The services that suit very old people best (Storyworth, Remento, Storii) skip the app and work by
  email, text and landline calls. A web app has to be at least that simple.
- Free entry is rare. Among memoir products only memoir.bot (10 voice minutes), Memoirji (the first memoir) and
  StoryCorps (audio only) are free; outside them, the Day One, Polarsteps and FindPenguins apps are. Free digital
  keepsakes would undercut every paid memoir product, but the free tier then has to pay its own AI and storage.
- None of the reviewed products is built for a child as the author. Qeepsake and Tinybeans are run by parents,
  Remento by the whole family ("9 to 99"), and a 2021 Common Sense Media list shows child tools such as Book Creator
  (ages 6 and up) without an interview-led flow. A child's picture journal that becomes a book looks underserved,
  but children's privacy law raises its cost.

- Told (toldstories.co, closed beta, found 2026-10-11) is the nearest competitor found: a patient AI
  interviewer that follows the thread, a one-tap link so the teller needs no account, family contributors by
  topic, a "never invents facts" promise, export, and a voice-QR hardcover for GBP 65 once. It lists no
  languages and cites no accessibility standard. The interview alone no longer sets us apart.

## Where competitors are strong
- Storyworth: a proven weekly habit, landline capture and 35 story-call languages.
- Remento: a printed book whose QR codes play the person's voice, aimed at people in their 90s.
- Polarsteps: scale (25 million tracked trips) and free worldwide shipping.
- Day One: 26 languages, end-to-end encryption on the free tier, and a published accessibility statement.
- Mixbook and Chatbooks: their own print supply chains.

## Threats
- Incumbents add AI fast. Storyworth shipped personalised questions, proofreading, auto-layout, Spanish and a
  guided phone interviewer. Mixbook launched Story Mode, Day One sells AI chat on Gold, and Tinybeans, which bought
  Qeepsake on 2025-11-03, announced plans for AI journaling, voice and video transcription, and books within a year.
- Free platform features (Gemini Storybook, Apple Journal) will likely lower what people pay for "AI writes it".
- At least eight small AI memoir products sell mostly at $0 to $99: StoriedLife, Life-Story.ai, Memoirji, memoir.bot,
  Legacium, ChatMemoir, Autograph and Alfaaz. Only StoriedLife's launch date (June 2025) is confirmed.
- HereAfter AI is reported to be closing. Buyers will ask what happens to their stories if a service stops.
- Mixbook, Chatbooks, Polarsteps and FindPenguins already print at scale. Non-Latin typesetting is a barrier and
  an opening: Storyworth's print software still lacks Korean and Thai.
- Personalised comic books already sell. My Life in Comics prints a 32-page hardcover from a story and photos
  for $69, and ChapterforUs sells AI-illustrated digital comics about couples from $5.99. Our illustrated
  formats after launch enter an existing market; neither product combines an interview, trips or family
  keepsakes.
- ToldByMe's description claims WCAG AAA contrast and full VoiceOver, so an accessibility claim alone is no
  longer unique; published measurements still are.
- Competitors sell privacy (Day One's encryption, LifeBio's HIPAA claim, Tinybeans' "privacy-first" positioning).
  Children's, birth, voice and location data will draw scrutiny.

## What this means for us
The owner adopted all of these on 2026-10-10 (`docs/plan/interview.md`, round 5). Each line names where the plan
now holds it.
- Lead with languages. Hebrew and Arabic speakers have almost nothing in this category. Slice 16 keeps 11
  reviewed languages as a launch gate.
- Make accessibility checkable. Slice 25 publishes an accessibility statement with the measured contrast ratios,
  the axe results and the VoiceOver walkthrough. Day One's statement covers only its subscription flows at
  WCAG 2.1 AA; ours covers every screen with AAA text contrast, so a measured claim stands out.
- Promise export. Slice 17 (the tutorial) and slice 24 (settings and the privacy page, in every language) say that
  people can download everything at any time, and slice 24 adds a statement on what happens to the stories if the
  service stops. HereAfter AI's reported closure is exactly the fear a family has.
- Keep the free tier honest. Competitors recover AI and printing costs through $59 to $199 prices (an inference,
  not a sourced fact). Slice 24 sets the allowances from the measured AI cost per story, and the global budget
  cap stays. The pricing benchmark is in `pricing.md`.
- Capture for people who will never open an app: answering by phone call or by email comes right after launch
  (`docs/plan/after-launch.md`). Storyworth, Remento and Storii show that this group is real and paying.
- Printed books after launch come from a print partner that typesets Hebrew, Arabic, Chinese, Japanese and Hindi.
- The child's own journal stays behind the legal review (`docs/plan/legal.md`).
- Beyond these proposals, the owner added circles, stories about each other with the person's approval,
  co-authored stories, family questions and the weekly question (slices 20 to 22), and the family tree with the
  family story keepsake right after launch. No competitor in this research combines them.

## Competitor groups
One file per group, each a table with a source on every row:
- `memoir.md`: memoir and life-story services
- `care.md`: human-led and care services
- `journals.md`: journals and family apps
- `photobooks.md`: photobooks and personalised comics
- `travel.md`: travel
- `platforms.md`: free platform features

## Method
- A research pass read each vendor's own pages (pricing, help centre, App Store listing) on 2026-10-10. Where those
  failed, it used press coverage or third-party listings, and the row says so.
- A summarising fetch tool read the pages, so treat exact figures as displayed, not audited. Where a vendor page
  contradicted itself, both values are shown.
- `$` means US dollars unless the page named another currency. "Unknown" means the fact could not be confirmed.
- The kickoff session re-read two sources and found them as reported: Storyworth's call-language page (35
  languages without Hebrew or Arabic, updated 2026-08-21) and Remento's language page (English and Spanish
  speech, English-only interface, 2025-06-19).

## Unknowns
- Polarsteps' current Travel Book price; Chatbooks' prices from a direct read of its pricing page.
- Storii's monthly price: its 2025-12-30 post gives only $99 a year and the $119 gift box.
- The languages of Legacium and Storii.
- Whether Storyworth's Magic Interviews use AI (the vendor does not say).
- StoriedLife's language count (30+ on the site, 58 in its press release).

- A second pass on 2026-10-10 re-read the vendors' own pages for the eight closest products (Storyworth,
  Remento, StoriedLife, Meminto, Life-Story.ai, Day One, Qeepsake, Polarsteps) and the unknowns. The kickoff
  session re-checked its eight differences and seven resolved unknowns on the vendor pages before editing.
  Changed rows: Storyworth, Remento, StoriedLife, Meminto, Autobiographer, memoir.bot, Storii, LifeBio, Day
  One and Polarsteps, plus two comic products.

Every source, with its date: `sources.md`.
