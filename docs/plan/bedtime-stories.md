# Bedtime stories (idea, 2026-12-25). Backlog only, not planned

Owner idea, verbatim: "add bedtime stories to be4now and let parents record the stories they tell their kids".
It does not displace the current slice. It lives here because `docs/IDEAS.md` does not exist.

## Verdict: CHANGE, and not now
Do not build a separate bedtime product. If built, attach a parent's own recording to a written family story,
with export and delete from the first version, after sign-in and saving work. A child's voice is a later, separate decision.

## Owner decisions needed before any build
1. `CLAUDE.md` says no voice clip is stored. This feature reverses that rule.
2. Cost against the free-tier rule: R2 may need a card or PayPal on file (ESTIMATED, sources disagree). The owner confirms in the dashboard.
3. Whose voice: parents only (recommended), or children too.

## Competitors (checked 2026-12-25, ESTIMATED: fewer than 3 sources each)
- [Readby](https://readby.io/): recordings, links, offline play; free limit, then paid.
- [Tonies](https://us.tonies.com/pages/creative-tonies) and [Yoto](https://us.yotoplay.com/products/make-your-own-cards-10-pack): record onto a player that must be bought.
- [Hallmark recordable books](https://www.hallmark.com/baby-and-kids/kids-books/recordable-storybooks/): bound to one object.
- [Voice Memos](https://support.apple.com/guide/iphone/share-and-sync-recordings-iph3d6dc359/ios): free, shares files. The strongest substitute.
- The gap is narrow (judgment): a recording that stays with the family's written stories and can be exported.

## Cost and technique
- [R2 free tier](https://developers.cloudflare.com/r2/pricing/): 10 GB a month, shared with photos and PDFs. About 2,000 stories of 10 minutes at 64 kbps is a ceiling, not a plan.
- iPhone records [MP4/AAC](https://webkit.org/blog/11353/mediarecorder-api/); other browsers may record WebM. Playback across devices needs a test.
- A locked screen or an app switch may stop recording (ESTIMATED). Save in chunks on the device; test on a real phone first.

## Children's voices (public positions, not advice)
- [US COPPA rule, 2025](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule) counts a child's voice recording as personal information.
- [GDPR Article 8](https://gdpr-info.eu/art-8-gdpr/) sets parental-consent ages for online services offered to children.

## Edge cases to settle
- Storage cap reached: refuse a new recording clearly and keep every old one.
- Interrupted call, locked screen, silence, very long recording, offline upload with retry.
- A second person's voice (child or other adult) in the background.
- Consent withdrawn, or one parent objects.
- Delete covers the stored file, device copies and shared links; say that downloaded copies remain.
- Account deletion; a storyteller who has died (the circle's keeper rule).
- Who may hear it: private by default, no public links, kid mode without sharing.
- Export in a format that plays without the app.
