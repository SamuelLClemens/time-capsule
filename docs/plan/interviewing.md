# Interviewing

How the AI interview draws people out. The owner chose these in interview round 6 (2026-10-11). Slice 10
builds the interview; slices 11, 21 and 22 add the parts marked with their numbers.

## An answer, step by step
- One tap starts the interview. The AI asks one question at a time, aloud and in captions.
- The person answers hands-free, and the app listens for as long as they talk. Silence never ends an
  answer. After a long pause, the AI asks softly whether there is more ("Take your time. Is there more, or
  shall we go on?"). It moves on only when the person says so or taps Done, and if they keep talking, it
  keeps listening. The pause before it asks is adjustable in settings.
- Any answer can be typed instead, and the person can switch between talking and typing at any answer.
- Skip, pause and stop always work, by voice or by tap. "Ask me more" and "Next question" stay on screen.
- The interview runs in the person's language, and one answer may mix languages.
- A short draft appears after the first few answers, so the person sees their words become a story early
  (slice 11).

## How far it follows up
- A setting with three levels, starting on Follow my lead:
  - Gentle: at most one follow-up about each memory, then a new topic.
  - Follow my lead: up to three follow-ups while answers are rich (people, details, feelings, why it
    mattered), and a new topic after short answers.
  - Deep: follow-ups until the memory feels complete: who, where, what happened next, how it felt, and why
    it mattered.
- "Ask me more" and "Next question" override the level for the memory at hand.
- Questions are short, open and concrete, and small ones come before big ones: "What did the kitchen smell
  like?" comes before "What was your childhood like?"

## Reaching people who would not share
- **Memory triggers.** For people who say nothing interesting happened to them. An interview can start from
  a photo, a year, a place, an object or a song the person names. The app plays no music.
- **Sit together (slice 21).** For people who avoid technology. A family member holds the phone and starts
  the interview for a storyteller in the circle. The AI speaks to the storyteller by name, and the helper
  can type a hint such as "ask about the farm". At the end, the storyteller decides on the spot who may
  see the story.
- **Answer from a link (slice 22).** For people who will not sign up. A circle member sends a private link
  to a person in the circle, who opens it and answers with no account. Nobody, the sender included, sees
  the story until the storyteller approves it.
- **Off the record.** For private or painful memories. Before the story is written, the person says "leave
  that out" or taps it on an answer. The app deletes that answer and its recording, and the AI never uses
  it again. Once the story exists, the person removes text by editing (`docs/plan/editing.md`).
- Family questions (slice 21) and the weekly question (slice 22) give people a reason to begin.

## Painful topics and safety
- The interviewer never raises death, illness, war, abuse or other painful topics. When the person raises
  one, it slows down, offers a pause, and does not press for details.
- If someone says they might harm themselves, the interviewer stops asking questions and shows where to get
  help in their country. Where that list comes from is decision 9 in `docs/plan/decisions.md`. Other
  disclosures of harm are a legal review topic (`docs/plan/legal.md`).
- The interviewer gives no medical, legal or financial advice and does not act as a therapist.

## Memory between interviews (slice 11)
- After each interview, the AI writes a short summary of what it covered. The next interview uses the
  summaries to follow up ("Last time you mentioned the farm") and never repeats a question.
- The person can read and delete every summary. Summaries are never shared with the circle.

## Where it lives
- The interviewer's instructions are in `functions/_prompts/interviewer.js`. Their inputs are the level,
  the language, the trigger, any family questions and the summaries.
- Pause detection runs on the device (`site/js/lib/listen.js`), so the server receives answers as clips,
  not a live stream.
