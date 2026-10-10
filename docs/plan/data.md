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
profiles(id, user_id, kind /* adult | child */, name, birth_year, locale, theme_json, created_at)
collections(id, profile_id, type /* life_story | trip | journal | birth_journey | custom */, title, created_at)
entries(id, profile_id, collection_id, kind /* written | spoken | interview | photo */, occurred_at, text,
        language, lat, lng, place, created_at, updated_at)
media(id, profile_id, entry_id, kind /* photo | audio */, r2_key, bytes, width, height, duration_s,
      taken_at, lat, lng)
interviews(id, profile_id, collection_id, language, status, created_at)
turns(id, interview_id, role /* ai | person */, text, media_id, created_at)
keepsakes(id, profile_id, collection_id, format, language, status, pages_json, pdf_key, created_at)
shares(token_hash, keepsake_id, include_location, expires_at, revoked_at)
usage(user_id, month, interview_s, voice_s, ai_in_tokens, ai_out_tokens, keepsakes, storage_bytes)
-- Family and friends (slices 20 and 21) are additions only: entries keep their one owning profile.
circles(id, name, kind /* family | friends */, created_by, created_at)
memberships(circle_id, profile_id, role /* keeper | member */, joined_at, left_at)
invites(token_hash, circle_id, invited_by, expires_at, accepted_at)
people(id, circle_id, name, profile_id /* null when not a user */, birth_year, death_year, created_by)
relationships(circle_id, person_a, person_b, kind /* parent (a of b) | partner | sibling | friend */)
circle_entries(circle_id, entry_id, shared_by, shared_at)
entry_people(entry_id, person_id, role /* about | mentions */)
entry_authors(entry_id, profile_id, part)
approvals(entry_id, person_id, state /* waiting | approved | declined | withdrawn */, decided_by, decided_at)
questions(id, circle_id, from_profile, to_profile, text, media_id, state /* open | answered | dismissed */)
email_prefs(user_id, weekly_question, language, unsubscribed_at)          -- slice 22
```

- **R2 layout:** `p/<profileId>/photos/<uuid>.jpg`, `p/<profileId>/audio/<uuid>.<ext>`,
  `p/<profileId>/keepsakes/<uuid>.pdf`. The bucket is never public.
- **Access:** one function, `canAccess` (slice 6), decides every read and write. A profile reaches its own
  rows, and a parent reaches the child's. A circle member reaches an entry shared with the circle only when
  every person it is about, other than its authors, has approved it. Everyone else gets 404.
