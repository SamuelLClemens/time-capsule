# Costs

What the project costs to build and run, asked for in interview round 8 ("spell out the costs for me so I know
how much the project will cost upfront"). Prices were read on 2026-10-12 from the vendors' pages (sources at
the end), in US dollars. The usage figures are planning assumptions, marked as such; the real figures come from
the allowances and the global budget cap once people use the app. Not legal or financial advice.

## Summary
- **Before launch:** about $10 a year for the domain, and $0 for the tools. The two large unknowns are the
  legal review and the native review of 10 languages (up to about $7,200 if paid at standard rates).
- **Running, fixed:** about $6 a month ($5 Cloudflare Workers Paid plus the domain), or about $16 with phone
  numbers in the US, the UK and Israel.
- **Running, per active family:** about $0.60 a month on the lean setup and $1.90 on the standard setup,
  before phone and paper.
- **Free is possible** at launch scale: 300 active families cost about $200 a month on the lean setup. It
  stays possible through the allowances and the global budget cap already in the plan.

## Decided (round 8)
- **Budget cap, in steps the owner raises:** $0 (free tiers only), then $10, then $50, then $200 a month.
- **Lean setup:** each part moves up only if the listening test or the interview tests show it falls short.
- **Phone:** WhatsApp calls first; ordinary calls by country (we call where it is cheap, elsewhere the teller
  calls our number) as the fallback.
- **Native review:** volunteers for 8 languages and paid review for Hebrew and Arabic, about $960 to $1,440
  (the recommended option; the owner had no preference).

## The $0 step
- **Free:** Cloudflare's Workers Free plan (100,000 requests a day, 10 ms of CPU per request, which excludes
  time spent waiting on other services); D1 (5M rows read and 100,000 written a day, 5 GB); R2 (10 GB); Workers
  AI (10,000 neurons a day, about 214 minutes of Whisper speech to text, at 46.63 neurons a minute); the free
  `pages.dev` address until the domain is bought; email and sign-in free tiers; WhatsApp calls that the teller
  starts.
- **Not free:** the Claude API, after the "small amount of free credits" new accounts receive.
- **So the $0 step** covers building and testing. The interview tests also try a small open model within the
  free Workers AI allowance; if it fails, interviews wait until the owner moves to the $10 step.

## Before launch (one-off)
| Item | Cost | Note |
|---|---|---|
| Domain (.com, Cloudflare Registrar) | about $10.46 a year | Third-party tracker; Cloudflare sells at cost |
| GitHub Free, Python, wrangler, axe-core | $0 | Already chosen |
| Your Claude plan for building | not counted | You already pay for it |
| AI calls while testing | under $50 (estimate) | At the prices below |
| Native review of 10 UI languages | $0 to about $7,200 | Assumes 8,000 words (UI, help, tutorial) x 10 languages x Gengo Standard $0.06 to $0.09 a word; Advanced is $0.12 to $0.18. Volunteers cost $0. The real count is known at slice 16. |
| Legal review and trademark | Unknown | Ask the legal contacts (Omer Hanegbi or Omri Siri) |

## Running costs, fixed (per month)
| Item | Cost | Note |
|---|---|---|
| Cloudflare Workers Paid | $5 | Includes 10M requests and 30M CPU ms; Pages hosting is free |
| D1 database | $0 at launch scale | Paid plan includes 25B rows read, 50M written, 5 GB |
| R2 media storage | $0 to start | 10 GB free, then $0.015 per GB-month; no egress fee |
| Sign-in | $0 | Clerk and Supabase are free to 50,000 users a month (decision 4) |
| Email (weekly question) | $0 to start | Resend: 3,000 a month free; Amazon SES $0.10 per 1,000 (decision 7) |
| Phone numbers (only with phone answering) | US $1.15, UK $3.50, Israel $5.50 | Twilio local numbers |

## Running costs per active family (per month)
Assumption: an active family has 2 tellers who each do 2 interviews of 20 minutes a month: 4 interviews, 80
minutes of speech, 4 stories, each translated into 2 languages, and 3 edits per story. This is an engaged family;
most accounts will be idle in a given month.

| Part | Lean setup | Standard setup |
|---|---|---|
| Interviewer (15 questions an interview, family context cached) | Haiku 5.5: about $0.02 | Sonnet 5.5: about $0.40 |
| Story writer and 3 edits | Sonnet 5.5: about $0.40 | Sonnet 5.5: about $0.40 |
| Summaries, the family index, translations | Haiku 5.5: about $0.01 | Sonnet 5.5: about $0.26 |
| Speech to text, 80 minutes | Workers AI Whisper: $0.04 | Deepgram Nova-3: $0.42 |
| Read aloud, about 27,000 characters | Device voices for stories, server voices for questions: about $0.11 | Server voices for all at $15 per million characters: about $0.41 |
| Storage and email | about $0.01 | about $0.01 |
| **Total** | **about $0.59** | **about $1.90** |

How the AI figures were made: Sonnet 5.5 costs $2 per million input tokens and $10 output, $0.10 for cached
input; Haiku 5.5 costs $0.10 and $0.50 (prompts under 100,000 tokens), $0.01 cached. An interviewer call reads
about 12,000 tokens (instructions and the family's context, mostly cached) and writes about 150. A story is about
1,400 tokens. The family interviewer (the lead feature) adds the family's context to each call; caching makes it
cheap. Which engines are used is decided by the listening test (decision 5, slice 8) and the interview tests.

## Scenarios (per month, including about $16 of fixed costs)
| Active families | Lean setup | Standard setup |
|---|---|---|
| 100 | about $75 | about $206 |
| 300 | about $193 | about $586 |
| 1,000 | about $606 | about $1,916 |
| 10,000 | about $5,916 | about $19,016 |

## Extras that change the numbers
- **Answering by phone** (40 minutes a month for one teller), call minutes plus the audio stream at $0.0044:
  - US: about $0.52 if the teller calls us, $0.74 if we call them.
  - UK: about $0.58 if the teller calls us, $1.40 if we call a mobile.
  - Israel: about $0.60 if the teller calls our local number, $2.76 if we call a mobile from an Israeli
    number, and $7.65 from a US number.
  - Telnyx is cheaper in the US ($0.007 out and $0.0035 for the stream).
  The cheapest design: the teller calls us, and we call only where calls are cheap.
- **WhatsApp calls:** Meta's pricing page says "All user-initiated calls are free." Calls the business starts are
  charged per minute by the country called, in six-second pulses, and need the teller's permission; the rates
  were not read. A WhatsApp Business account and Meta's business verification are owner steps.
- **Answering on paper** (#45): Lob prints and mails a colour letter for $1.22, plus a return envelope ($0.04)
  and perforation ($0.06), so $1.32 a mailing in the US before return postage (Unknown). The UK (Stannp) starts
  at GBP 0.38 a letter, return envelope Unknown.
- **Premium voices:** Hebrew voices exist at Google Chirp 3 HD ($30 per million characters), Azure Neural ($15),
  OpenAI ($15) and ElevenLabs v3 ($0.08 per 1,000 characters). Device voices are free.
- **Printed books** (later, #36): the family pays. Blurb's 8x10 hardcover photo book starts at $46 plus $0.45 a
  page on premium paper; its trade book from $22.99. A margin on print is one way to pay for the free app.

## How it stays free
1. **Allowances** per person each month (already in the plan): interview minutes, stories, phone minutes and
   letters. A heavy family then costs a known amount.
2. **The global budget cap** (already in the plan): when the month's AI budget is spent, new interviews wait for
   the next month; nothing already told is lost.
3. **The cheapest route first:** the teller calls us; device voices before server voices; Haiku where the tests
   show it is good enough; batch prices (half price) for work that can wait, such as translations.
4. **Money later:** printed books (#36) and paid extras such as more phone minutes or paper by post (#37).

## Sources (read on 2026-10-12)
- Cloudflare: developers.cloudflare.com/workers/platform/pricing/ ; /d1/platform/pricing/ ; /r2/pricing/ ;
  /workers-ai/platform/pricing/ ; /pages/platform/limits/ . Registrar: cfdomainpricing.com (third party).
- Claude API: platform.claude.com/docs/en/about-claude/pricing
- Speech to text: deepgram.com/pricing ; developers.openai.com/api/docs/pricing ;
  cloud.google.com/speech-to-text/pricing
- Read aloud: cloud.google.com/text-to-speech/pricing ; elevenlabs.io/pricing/api ;
  developers.openai.com/api/docs/guides/text-to-speech ; Azure retail price API (prices.azure.com)
- Phone: twilio.com/en-us/voice/pricing/us ; /gb ; /il ; telnyx.com/pricing/voice-api ;
  developers.facebook.com/documentation/business-messaging/whatsapp/calling/pricing/
- Email: aws.amazon.com/ses/pricing/ ; resend.com/pricing . Sign-in: clerk.com/pricing ; supabase.com/pricing
- Letters: help.lob.com/print-and-mail/ready-to-get-started/pricing-details ; stannp.com/uk/letters
- Translation: gengo.com/pricing-languages/ and the Gengo Hebrew page (the two disagree: $0.06 or $0.09)
- Print: blurb.com/pricing
