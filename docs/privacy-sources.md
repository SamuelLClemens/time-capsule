# Privacy design, sources (read 2026-12-08)

For `privacy-design.md` and `privacy-signal.md`. [own] is the company's own page; [ind] is an independent
organisation. "search" means seen as a search result only, not opened. Spot-checked by a second read on
2026-12-08: S1, S18, A1, H1, H3, H20 (all confirmed); the Auth0 community thread on moving a tenant returned 404.

## Signal
- S1 [own] https://signal.org/bigbrother/
- S2 [ind] https://www.securityweek.com/signal-provides-only-two-timestamps-response-grand-jury-subpoena (2021)
- S3 [ind] https://gizmodo.com/confused-feds-subpoena-signal-for-data-it-doesnt-collec-1846780583 (2021)
- S4 [ind] https://en.wikipedia.org/wiki/Signal_(messaging_app)
- S5 [own] https://signal.org/docs/
- S6 [own] https://signal.org/legal/#privacy-policy
- S7 [ind] https://eprint.iacr.org/2016/1013 (Cohn-Gordon et al., formal analysis, 2016)
- S8 [ind] https://en.wikipedia.org/wiki/Signal_Protocol
- S9 [own] https://signal.org/blog/private-contact-discovery/ (2017)
- S10 [own] https://signal.org/blog/signal-private-group-system/ (2019)
- S11 [ind] https://www.mozillafoundation.org/en/nothing-personal/signal-privacy-review/ (search)
- S12 [own] https://signal.org/blog/sealed-sender/ (2018)
- S13 [ind] https://www.securityweek.com/signal-unveils-new-sealed-sender-feature (2018, search)
- S14 [ind] https://thehackernews.com/2018/10/signal-secure-messaging-metadata.html (2018, search)
- S15 [ind] https://cs.umd.edu/~kaptchuk/publications/ndss21.pdf (NDSS 2021, timing attack on sealed sender)
- S16 [own] https://signalfoundation.org/
- S17 [own] https://www.signal.org/blog/signal-is-expensive/ (2023, search)
- S18 [own] https://signal.org/blog/introducing-secure-backups/ (2025)
- S19 [own] https://signal.org/blog/signal-pins/ (2020)
- S20 [ind] https://www.helpnetsecurity.com/2025/09/09/signal-secure-backup-feature/ (2025)
- S21 [ind] https://www.macrumors.com/2025/11/25/signal-secure-backups-for-iphone/ (2025)
- S23 [ind] https://www.usenix.org/system/files/soups2021-bailey.pdf (SOUPS 2021, search)

## Server-side processing and end-to-end encryption
- E1 [ind of Signal] https://security.apple.com/blog/private-cloud-compute/ (2024)
- E2 [ind] https://blog.cryptographyengineering.com/2025/01/17/lets-talk-about-ai-and-end-to-end-encryption/ (2025)
- E3 [ind] https://arxiv.org/abs/2412.20231 (Knodel et al., 2024, revised 2025)

## Recovery leaders
- R1 [own] https://support.1password.com/secret-key/
- R2 [own] https://support.1password.com/recovery/
- R3 [ind] https://www.macrumors.com/2024/06/20/1password-launches-recovery-codes/ (search)
- R4 [own] https://agilebits.github.io/security-design/restore.html (search)
- B1 [own] https://bitwarden.com/help/master-password/
- B2 [own] https://bitwarden.com/help/emergency-access/
- B3 [own] https://bitwarden.com/help/account-recovery/
- B4 [ind] https://en.wikipedia.org/wiki/Bitwarden
- A1 [own] https://support.apple.com/en-us/102651
- A2 [own] https://support.apple.com/en-us/102631 (Legacy Contact)
- A3 [own] https://support.apple.com/109345 (search)
- P1 [own] https://proton.me/blog/data-recovery-end-to-end-encryption (2023)
- P2 [own] https://proton.me/support/recover-encrypted-messages-files (search)
- P3 [ind] https://en.wikipedia.org/wiki/Proton_Mail
- G1 [own] https://support.google.com/accounts/answer/3036546

## Outside helpers
- H1 [own] https://developers.cloudflare.com/d1/configuration/data-location/
- H2 [own] https://developers.cloudflare.com/changelog/post/2025-11-05-d1-jurisdiction/
- H3 [own] https://developers.cloudflare.com/r2/reference/data-location/
- H4 [own] https://developers.cloudflare.com/r2/reference/data-security/
- H5 [own] https://developers.cloudflare.com/r2/examples/ssec/
- H6 [own] https://developers.cloudflare.com/workers-ai/platform/data-usage/
- H7 [own] https://developers.cloudflare.com/data-localization/compatibility/ (search)
- H8 [own] https://developers.cloudflare.com/pages/functions/debugging-and-logging/
- H9 [own] https://developers.cloudflare.com/workers/observability/logs/workers-logs/
- H10 [own] https://developers.cloudflare.com/web-analytics/about/
- H11 [ind] https://www.ctrl.blog/entry/review-cloudflare-analytics/ (search)
- H12 [own] https://developers.cloudflare.com/email-service/observability/logs/
- H13 [own] https://developers.cloudflare.com/changelog/post/2026-04-16-email-sending-public-beta/ (search)
- H14 [own] https://auth0.com/docs/get-started/auth0-overview/create-tenants
- H15 [own] https://auth0.com/docs/manage-users/user-migration/bulk-user-imports
- H16 [ind, community] https://community.auth0.com/t/replacing-my-only-free-tenant-us-with-an-eu-tenant/205538 (search)
- H18 [own] https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data
- H19 [own] https://privacy.claude.com/en/articles/7996868-i-want-to-opt-out-of-my-data-being-used-for-model-training
- H20 [own] https://platform.claude.com/docs/en/manage-claude/data-residency
- H21 [own] https://www.anthropic.com/legal/commercial-terms (search)
- H22 [ref] https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally
- H23 [own] https://huggingface.co/docs/transformers.js/guides/webgpu
- H24 [ind] https://github.com/xenova/whisper-web (search)
- H25 [own] https://developer.chrome.com/docs/ai/prompt-api
- H26 [own] https://docs.kinde.com/get-started/learn-about-kinde/supported-data-regions
- H27 [own] https://help.zitadel.com/where-is-zitadel-cloud-data-stored (search)
- H29 [ref] https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Passkeys (search)

## Not used
- Meta's WhatsApp processing design: left out on purpose; Meta products are not a model for be4now.
- Signal subpoena entries dated 2026 on S1: not confirmed by a second source, so not cited.
