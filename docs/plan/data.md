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
```

- **R2 layout:** `p/<profileId>/photos/<uuid>.jpg`, `p/<profileId>/audio/<uuid>.<ext>`,
  `p/<profileId>/keepsakes/<uuid>.pdf`. The bucket is never public.
