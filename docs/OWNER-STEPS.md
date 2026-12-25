# Owner steps (be4now)

Written 2026-12-05. Every step here is yours: Claude does not sign in, change Cloudflare or touch the live
database. One tiny step per line. After each part, tell Claude only "done" and Claude checks the result.
Never paste a password, key or secret into a chat.

Legal, consent and privacy wording is not here: those topics go to Omer Hanegbi or Omri Siri.

## Part 1. Turn Cloudflare Web Analytics off (your decision of 2026-12-05)
Why: Cloudflare adds an analytics script at the edge. The page rules block it, so it only causes console errors.

1. Open https://dash.cloudflare.com and sign in.
2. Click your account, then **Analytics & Logs**, then **Web Analytics**.
3. Find the site `www.be4now.com` in the list.
4. Open its menu (three dots) and choose **Manage site**, then **Delete** (or switch it off if you see a switch).
5. If the list is empty, open **Workers & Pages**, click the project `time-capsule`, then **Metrics**, and switch
   **Web Analytics** off.
6. Tell Claude "done". Claude checks that the live page no longer asks for `beacon.min.js`.

| Where | Field | Value |
|---|---|---|
| Analytics & Logs, Web Analytics | site `www.be4now.com` | removed or off |
| Workers & Pages, `time-capsule`, Metrics | Web Analytics | off |

## Part 2. Browser Cache TTL and one cache purge
Why: today the zone makes browsers keep JavaScript and CSS for 4 hours, so a visitor can see old code.

1. Open https://dash.cloudflare.com and click the domain `be4now.com`.
2. In the left menu click **Caching**, then **Configuration**.
3. Find **Browser Cache TTL**.
4. Change it to **Respect Existing Headers**.
5. On the same page, under **Purge Cache**, click **Purge Everything** and confirm. Do this once, after step 4.
6. Tell Claude "done". Claude checks the live `Cache-Control` of `sw.js` and that the old CORS header is gone.

| Where | Field | Value |
|---|---|---|
| be4now.com, Caching, Configuration | Browser Cache TTL | Respect Existing Headers |
| be4now.com, Caching, Configuration | Purge Cache | Purge Everything, once |

## Part 3. Production database migrations
Why: stories can be kept online only after the tables exist in the real database.
**Nothing to run yet.** `wrangler d1 migrations apply --remote` applies every waiting file at once, which breaks
the one-yes-for-each rule. `plan/sign-in-and-saving.md` (steps 2 and 3) prepares one file at a time; Claude
gives you the exact command then, after your yes. They come before Part 4.

## Part 4. Sign-in provider steps (Auth0, EU)
Why: live sign-in answers "unavailable" until these values exist. The full reasons are in
`docs/research/sign-in-owner-steps.md`; this is the short walk. You type every value yourself.
`SITE` below is `www.be4now.com`.

1. Open https://auth0.com/signup and create the account. When asked for the region choose **EU**. It cannot be
   changed later.
2. In the Auth0 dashboard open **Applications**, then **Applications**, then **Create Application**.
3. Fill the two fields below and click **Create**.

| Field | Value |
|---|---|
| Name | be4now |
| Type | Regular Web Applications |

4. Open the **Settings** tab of that application and fill these three fields. Click **Save Changes**.

| Field | Value |
|---|---|
| Allowed Callback URLs | `https://www.be4now.com/api/auth/callback` |
| Allowed Logout URLs | `https://www.be4now.com/` |
| Allowed Web Origins | `https://www.be4now.com` |

5. Open **Authentication**, then **Passwordless**, then **Email**. Switch it on and enable it for be4now.
6. Auth0's own sender is for tests only. Choose a real sender under **Branding**, then **Email Provider**
   (the choice is in `docs/research/email-providers.md`; tell Claude if you want help choosing).
7. Open **Authentication**, then **Social**, then **Google**. Switch it on for be4now.
   Auth0's Google test keys are not for production: it needs your own Google OAuth client. Claude walks you
   through that when you get here.
8. Open **Branding**, then **Universal Login**, and choose the **New** experience.
9. In Cloudflare open **Workers & Pages**, the project `time-capsule`, then **Settings**, then
   **Variables and Secrets**. Add these four under **Production** only.
   Preview has no database of its own, so sign-in there would write to the live one.

| Name | Type | Value comes from |
|---|---|---|
| `AUTH_ISSUER` | Variable | `https://` plus the Auth0 **Domain** field of the application |
| `AUTH_CLIENT_ID` | Variable | the Auth0 **Client ID** field |
| `AUTH_CLIENT_SECRET` | Secret | the Auth0 **Client Secret** field |
| `AUTH_ALLOWLIST` | Secret | the emails allowed to sign in, comma separated, typed by you |

10. Do not create `DEV_TEST_SIGNIN` anywhere. It must never exist in Cloudflare.
11. Redeploy so the new values apply: in the project open **Deployments**, then the latest one, then
    **Retry deployment**.
12. Open https://www.be4now.com/#signin and press Sign in. Finish with the email code on your phone, then try
    again on a desktop. Then try an email that is not on the list: the page must say so.
13. Tell Claude "done". Claude then runs the accessibility scan on the sign-in page.

## Part 5. Three idle worktrees waiting for your delete approval
Nothing was deleted. Each holds no unshipped work (0 commits ahead of main, 0 changed files, checked
2026-12-05). Deleting one means removing its folder and its local branch. Answer "delete" or "keep" per row.

| Folder (inside `/Users/zim/Claude Code/time-capsule/.claude/worktrees/`) | Local branch | Last commit | Unshipped work |
|---|---|---|---|
| `amazing-morse-5f5e45` | `claude/recursing-mirzakhani-f25bbe` | `678838b`, 2026-12-04 | none |
| `vibrant-feistel-dcdee0` | `claude/vibrant-hellman-7e3da7` | `678838b`, 2026-12-04 | none |
| `zealous-leakey-a20eff` | `claude/elated-ramanujan-6b0f8d` | `678838b`, 2026-12-04 | none |

Also idle, found 2026-12-05: `epic-wilbur-215b81` (`feat/slice-7-screens`), `slice-7-entries-d079b4`
(`feat/slice-7-entries`) and `audit-2026-12-05-adc1ea`. Their work was merged by squash and the remote branches
are gone. They are listed for your decision as well; Claude will not remove them without your yes.

## Other open owner items (no walkthrough yet)
- HSTS is now sent by the code itself (6 months, `includeSubDomains`, no preload, your decision of 2026-12-14); no zone setting is needed. Still open: a rate-limit rule for `/api/auth/login` (audit S5, S2).
- Commit email: keep the personal address or switch to the GitHub no-reply address (audit S8).
- A real phone test of the installed app (slice 18).
- The registrar holder and renewal date of `be4now.com`.

## Optional: remove the sign-in record when an account is deleted (B4-AUTH0-DELETE)
The code is ready and does nothing until these are set. Without them, deleting an account removes all data
here but leaves the login at Auth0, and the answer says `not_configured`.
1. In Auth0 open **Applications**, **Create Application**, type **Machine to Machine**, name it `be4now-delete`.
2. Authorise it for the **Auth0 Management API** with the single permission `delete:users`.
3. In Cloudflare add `AUTH_MGMT_CLIENT_ID` (Variable) and `AUTH_MGMT_CLIENT_SECRET` (Secret) from that
   application. Type them yourself; never paste them in chat. Redeploy.

## Optional: switch on "Talk with me" (slice 10)
The interview is built and does nothing until these are set. Without them the screen says "not switched on yet", Home hides the button, and no request leaves the server. Do them only after the live database has migrations 0007 and 0008 (your separate yes for each; the interview also keeps a short note per interview, `interviews.summary`, from 0008, and works without it until then) and counsel has read the consent text (owner desk, I10-5, I11-6).
1. Create a model key in your Anthropic Console account. You type it yourself; never paste it in chat.
2. In Cloudflare, Pages project, Settings, Variables and Secrets: add `ANTHROPIC_API_KEY` as a **Secret** with that key, and `AI_ENABLED` as a **Variable** with the value `1`. Redeploy.
3. Optional variables: `INTERVIEW_MODEL` (default `claude-haiku-5-5`), `INTERVIEW_MONTHLY_CALLS` (default 300 a person), `AI_GLOBAL_MONTHLY_CALLS` (default 3000 for everyone). The budget cap is the global number: set it so the month's cost stays inside the step you chose in `docs/plan/costs.md`.
4. To switch it off again at once: set `AI_ENABLED` to `0` (or remove the key) and redeploy.

## Optional: switch on the story writer (slice 11)
It uses the same switch as "Talk with me" (the key and `AI_ENABLED`, section above), so there is nothing new to set. It also needs migration 0008 on the live database (your separate yes, owner desk I11-1) before the questions to confirm and the interview notes are used (they are built: "Check a few points" on a story, and a short note after each interview). Writing, changing, checking and the notes all use the same monthly allowance as the interview. Do not switch the key on until counsel has read the changed interview consent (owner desk I11-6).
