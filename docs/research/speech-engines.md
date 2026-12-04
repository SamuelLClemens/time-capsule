# Speech engines for slice 8 (voice both ways)

Evidence and a listening-test script for the engine decision in `docs/plan/slices/08-voice-both-ways.md`.
Written 2026-12-04. Languages: en, he, es, ru, zh-Hans, de, fr, ar, pt, ja, hi (`docs/plan/languages.md`).
No code, no accounts, no keys. This file does not decide; the owner decides after the listening test.

**Method note.** Every figure below comes from a search-result summary of the named page read on 2026-12-04,
not from a full read of the page. Anything without a source is labelled ESTIMATED. Prices drift: the
implementation session must re-read each price page before it sets the allowances of slice 24.

## 1. Speech to text (server): Workers AI

| Item | Finding | Source |
|---|---|---|
| Model | `@cf/openai/whisper-large-v3-turbo`, multilingual, transcribe or translate, language auto-detected when `language` is omitted | https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo |
| Price | $0.00051 per audio minute on the model page; the pricing table shows $0.0005 for `whisper` | same page; https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| Free tier | 10,000 neurons per day, then $0.011 per 1,000 neurons | https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| Other model | `@cf/deepgram/nova-3`, $0.0052 per audio minute (English-first; language list not read) | https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| Clip limit | The model page states no maximum length. Cloudflare's own tutorial splits audio into chunks (1 MB in the example) because of memory and time limits | https://developers.cloudflare.com/workers-ai/guides/tutorials/build-a-workers-ai-whisper-with-chunking |
| Language list | Not enumerated on the page. Whisper covers about 99 languages including all 11 of ours: ESTIMATED from the Whisper README (https://github.com/openai/whisper), not re-read today |
| Quality by language | Not found. Large-v3 cuts errors 10 to 20 percent against v2 on many languages (OpenAI release note, via the search summary). Hebrew, Arabic and Hindi are ESTIMATED to be weaker than Spanish, German or French; the listening test measures this |

Cost reading: at $0.0005 per minute, 1,000 minutes cost about $0.51 (arithmetic from the price above). Speech
to text is cheap; the design limit is clip length, not money. Plan for clips of 30 seconds or less, or 1 MB or
less, sent in order and joined on the server (ESTIMATED safe size, from the tutorial's 1 MB chunks). This
matches the slice rule that a clip is saved locally first and uploaded later.

## 2. Speech to text (in the browser): SpeechRecognition

- **Privacy.** In Chrome the default engine is a Google service: audio leaves the device. The evidence is
  secondary: a 2018 write-up describes chunked uploads to a Google endpoint
  (https://medium.com/@seoul_engineer/speech-recognition-in-browsers-2018-f25bf59857bc), and the W3C TAG
  review asks for on-device recognition so that "neither audio nor transcribed speech" reaches a third party
  (https://tag-github-bot.w3.org/gh/w3ctag/design-reviews/1038). No current Google statement was found:
  treat it as server-side until Google says otherwise.
- **On-device option.** `processLocally` keeps audio and text on the device, but it is experimental, needs a
  language pack, and fails with a language-not-supported error when the pack is missing
  (https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally). Edge supports it from
  version 139 and Firefox does not (https://caniuse.com/mdn-api_speechrecognition_processlocally).
- **Apple.** How Safari handles the audio is not clearly documented
  (https://developer.apple.com/forums/thread/690575). ESTIMATED: server-assisted on iOS.
- **Fit.** Free and instant, but it is not private by default, differs per browser, and its language list per
  device is unknown. It is unsuitable as the only path for a product that holds family stories and children's
  voices (`CLAUDE.md`, security section).

## 3. Read aloud on the device: speechSynthesis

- **iOS.** Safari is the engine for every iOS browser (https://readium.org/speech/docs/WebSpeech.html). Developers
  report that since iOS 18 `getVoices()` lists only the older Eloquence voices and not the higher-quality Siri
  voices that iOS 17 exposed (https://developer.apple.com/forums/thread/764438,
  https://developer.apple.com/forums/thread/723503). Apple lists Arabic, Hebrew and Hindi voices for VoiceOver
  (https://support.apple.com/en-au/111748), but no source confirms that Safari exposes them. Unknown: a real
  iPhone must be tested.
- **Android.** Chrome returns an unfiltered language and region list instead of the installed voices, and the
  real set varies by maker, device and Android version (https://readium.org/speech/docs/WebSpeech.html). Most
  Android voices have online and offline variants. Hebrew, Hindi and Arabic offline packs: not confirmed
  (ESTIMATED: present on most phones with Google services).
- **Desktop.** Chrome uses the system engines: SAPI 5 on Windows, the system voices on macOS and ChromeOS
  (https://developer.chrome.com/docs/extensions/reference/tts). Windows ships a Hebrew voice (Asaf), Hindi
  voices (Hemant, Kalpana) and an Arabic voice, some of them added by hand
  (https://support.microsoft.com/en-us/Accessibility/windows/narrator/appendix-a-supported-languages-and-voices).
  macOS offers voices for 45 languages, preloaded or downloadable (readium page above).
- **Reading.** Free, offline, private, but quality and coverage differ per device, and the app cannot add a
  missing voice. Slice 8 needs a "no voice for this language" state that falls back to a cloud voice.

## 4. Cloud text to speech

| Option | Languages | Price | Source |
|---|---|---|---|
| Workers AI MeloTTS | `lang` parameter, default en, example fr; full list, including he, ar, hi, not confirmed | $0.0002 per audio minute | https://developers.cloudflare.com/workers-ai/models/melotts |
| Workers AI Deepgram Aura-1 | English only: ESTIMATED, not confirmed | $0.015 per 1,000 characters | https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| Other Workers AI voices (xAI Grok TTS, Inworld TTS 2, ElevenLabs Multilingual v2) | Grok TTS lists 20+ languages, Inworld 15 production languages; the 11 not checked; third-party billing terms unread | not read | https://developers.cloudflare.com/ai/models/xai/grok-tts/index.md |
| Google Cloud Text-to-Speech | not retrieved; the 11 are ESTIMATED to be covered by Standard and WaveNet voices | about $4 per million characters (WaveNet), $16 (Neural2), $30 (Chirp 3 HD); the Standard figure conflicts between pages | https://cloud.google.com/text-to-speech/pricing |
| Azure AI Speech neural voices | not retrieved; ESTIMATED to cover the 11 | dollar figures not retrievable; free allowance reported as 0.5 million characters per month | https://azure.microsoft.com/en-us/pricing/details/speech/ |

- **Warning on MeloTTS.** The model page shows a planned deprecation date of 11/20/2026
  (https://developers.cloudflare.com/workers-ai/models/melotts). Today is 2026-12-04: the model may already be
  retired or on notice. Check before anyone builds on it.
- **Fit.** Staying inside Cloudflare keeps one vendor, one bill, the existing budget cap and no new accounts
  (`docs/plan/architecture.md`). Google and Azure give wider voice lists at a few dollars per million
  characters, but need an account, a key in Cloudflare secrets, a new CSP and privacy-notice entry, and the
  owner's approval of a new data processor. A 1,000-word story is about 6,000 characters, so about $0.10 on
  Neural2 (arithmetic from the price above): cost is low; the hurdle is the processor, not the price.
- **Gap.** I found no source for which engine reads Hebrew and Arabic well. Both are the weak spots of every
  free engine (ESTIMATED), and both are launch languages, so they decide the outcome.

## 5. Listening test for the owner

Time: about 45 minutes. Use a real phone (and, if possible, one second device of another make). Wear
headphones in a quiet room. Nothing is recorded or stored; no account is needed.

**Dictation test (speech to text).** For each language, read the same short sentence aloud at a normal pace,
twice: once into the candidate engine and once into the browser's own dictation. A native speaker should
judge where the owner cannot. Sentence (translate it first; keep the numbers and the name):
"On the twelfth of May my grandmother Rosa baked bread for forty guests in her kitchen in Haifa."

- Languages: en first, then he, ar, hi, ru, ja, zh-Hans, then es, de, fr, pt.
- Rate each result from 1 to 5: words correct; names and numbers correct; punctuation sensible.
- Also note: seconds from stopping to text appearing; did it need a network (switch on airplane mode once).
- Extra for en and he only: a 25-second clip of a real story, to test long clips.

**Read-aloud test (text to speech).** Play the same sentence, plus one sentence with a number and a date, on
the device voice and on each cloud voice.

- Rate 1 to 5: easy to understand; natural rhythm; correct word stress; pleasant to hear for ten minutes.
- Mark "no voice at all" where the device offers none (expected risk: he, ar, hi on iPhone).
- Ask one person over 70 to rate clarity at the phone's normal volume.

**Result table (one row per language and engine).** Columns: language, engine, dictation score, read-aloud
score, notes. The owner picks the engine that scores at least 4 of 5 in every launch language, or names the
languages that must fall back to a second engine.

## 6. Recommendation

1. **Dictation:** use Workers AI Whisper large-v3-turbo as the main path. It is $0.0005 per minute, needs no
   new account or processor, works in every browser, and keeps audio inside Cloudflare. Keep browser
   SpeechRecognition only as an opt-in, labelled "uses your browser's cloud service", and prefer
   `processLocally` where the language pack exists. Treat Hebrew, Arabic and Hindi as unproven until the
   test.
2. **Read aloud:** on-device first, as the plan already says, with a visible "no voice here" state. Cloud
   voices are the fallback, not the default.
3. **Cloud voice:** run the test with MeloTTS (if it is still available) and one other Workers AI voice that
   lists all 11 languages. If Hebrew, Arabic or Hindi fail there, ask the owner to approve Google Cloud
   Text-to-Speech as a second processor. Do not approve it before the test shows the need.
4. **Before building:** re-read the three price pages, confirm the MeloTTS status, and test `getVoices()` on a
   real iPhone, since the iOS evidence above is forum reports only.
