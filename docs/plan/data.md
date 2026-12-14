# Data

- **Sources:** everything is entered by the people using the app. The app ships only its own content:
  UI strings, keepsake format definitions, a fictional example collection and the tutorial. No external
  datasets, so no data licences.
- **AI processors:** Anthropic (Claude API: interview, writing, translation) and Cloudflare (hosting,
  storage, Workers AI speech-to-text). Both are on the legal review list (`docs/plan/legal.md`).
- **D1 sketch** (created table by table as slices need them):

```sql
users(id, email, provider, provider_sub, locale, created_at)
sessions(token_hash, user_id, created_at, expires_at)
profiles(id, user_id, kind /* adult | child */, name, birth_year, locale, theme_json,
         interview_level /* gentle | lead | deep */, pause_s, created_at)
collections(id, profile_id, type /* life_story | trip | journal | birth_journey | custom */, title, created_at)
entries(id, profile_id /* null when a person without an account tells it */, person_id /* slice 21 */,
        collection_id, kind /* written | spoken | interview | photo */, occurred_at, text, language, lat, lng,
        place, created_at, updated_at)
entry_versions(id, entry_id, n, text, made_by /* person | ai_draft | ai_change | suggestion | restore */,
               saved_by /* a profile, or null through an answer link */, created_at)           -- slice 7
media(id, profile_id, person_id, entry_id, kind /* photo | audio */, r2_key, bytes, width, height,
      duration_s, taken_at, lat, lng)
interviews(id, profile_id, person_id, helper_profile_id, collection_id, mode /* self | together | link */,
           level, trigger_json, language, summary, status, created_at)
turns(id, interview_id, role /* ai | person */, text, media_id, created_at)
suggestions(id, entry_id, version_id, kind /* date | name | detail */, question, choices_json,
            state /* open | accepted | declined | skipped */, created_at)                    -- slice 11
keepsakes(id, profile_id, collection_id, format, language, status, pages_json, pdf_key, created_at)
shares(token_hash, keepsake_id, include_location, expires_at, revoked_at)
usage(user_id, month, interview_s, voice_s, ai_in_tokens, ai_out_tokens, keepsakes, storage_bytes)
-- Family and friends (slices 20 to 22) are additions only.
circles(id, name, kind /* family | friends */, created_by, created_at)
memberships(circle_id, profile_id, role /* keeper | member */, joined_at, left_at)
invites(token_hash, circle_id, invited_by, expires_at, accepted_at)
people(id, circle_id, name, profile_id /* null when not a user */, birth_year, death_year, created_by)
relationships(circle_id, person_a, person_b, kind /* parent (a of b) | partner | sibling | friend */)
circle_entries(circle_id, entry_id, shared_by, shared_at)
entry_people(entry_id, person_id, role /* about | mentions */)
entry_authors(entry_id, profile_id, part)
approvals(entry_id, version_id, person_id, state /* waiting | approved | declined | withdrawn */,
          how /* app | link | in_person */, decided_by, decided_at)
questions(id, circle_id, from_profile, to_profile, text, media_id, state /* open | answered | dismissed */)
email_prefs(user_id, weekly_question, language, unsubscribed_at)                          -- slice 22
answer_links(token_hash, circle_id, person_id, created_by, expires_at, revoked_at)          -- slice 22
```

- **Who owns an entry:** one profile, or, when a person without an account tells it (sit together, answer
  links), that person: `profile_id` is null and `person_id` is set. Slice 7 creates `entries.profile_id`
  without NOT NULL and the API requires it until slice 21, so no table rebuild is needed later.
- **Versions:** every save adds an `entry_versions` row, and `entries.text` holds the current text. The
  original transcript stays in `turns`. Off the record deletes a turn, its `media` row and its R2 object.
- **Slice 7 choices:** `entries.occurred_at` is text with as much detail as the person knows (`YYYY`, `YYYY-MM` or
  `YYYY-MM-DD`; it sorts correctly as text). The client chooses the entry id, so a retry after a lost answer
  changes nothing. A delete sets `entries.deleted_at` (a soft delete) so Undo has no time limit; the rows stay
  until the person deletes them for good. Open for the owner: how long deleted entries are kept. Saving the
  same text again makes no version; a date change alone makes none.
- **R2 layout:** `p/<profileId>/photos/<uuid>.jpg`, `p/<profileId>/audio/<uuid>.<ext>`,
  `p/<profileId>/keepsakes/<uuid>.pdf`, and `c/<circleId>/people/<personId>/audio/<uuid>.<ext>` for people
  without an account. The bucket is never public.
- **Access:** one function, `canAccess` (slice 6), decides every read and write. A profile reaches its own
  rows, and a parent reaches the child's. A circle member reaches the latest version of an entry its writer has
  shared (Writer decides, L3); a person it is about can ask for its removal. A person without an account reaches only
  their own interviews and stories, through their answer link, and the helper of a sit-together interview
  reaches the stories from it. The sender of an answer link sees nothing before the storyteller approves (answer links keep approval).
  Everyone else gets 404.
