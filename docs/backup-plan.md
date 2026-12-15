# Backup plan (slice B4-BACKUP, plan only)

Written 2026-12-08. Nothing was created or changed in any account, and no live database or DNS command was run.
Prices were read from the providers' pages on 2026-12-08, in US dollars. Legal points go to Omer Hanegbi or
Omri Siri; none is answered here.

## 1. What exists today
- Database: D1 `be4now`, binding `DB` (`wrangler.toml`). Its built-in Time Travel restores any minute of the last
  7 days (Workers Free) or 30 days (Workers Paid), always on, no extra cost
  (https://developers.cloudflare.com/d1/reference/time-travel/). Restoring overwrites the database in place.
  The account's plan is not visible from the repository (unknown; owner check).
- Files: R2 bucket `be4now-media`, binding `MEDIA`. Today the code only lists one object for `/api/health`
  (`functions/_lib/db.js:38`); no code writes a file yet, so the bucket is empty (read from code, not queried).
  R2 has no copy of its own: a deleted or overwritten object is gone.
- Which migrations the live database holds is unknown (`docs/plan/architecture.md`); I did not query it.
  Its size is therefore unknown, and at most a few rows (ESTIMATED: under 1 MB).
- No backup runs. `.github/workflows/guards.yml` is the only workflow. No export script, no restore test
  (audit 2026-12-08, F4). The product promises deletion "from backups within 30 days"
  (`docs/plan/legal-answers.md:31`), so the keep time below is 30 days at most.

## 2. What a second copy must survive
1. A bad migration or a wrong delete (Time Travel covers the database for 30 days; nothing covers files).
2. Loss, lockout or takeover of the Cloudflare account (only a copy outside that account helps).
3. A provider-wide failure (only a copy at another provider helps).

## 3. Options
| | A. Time Travel only | B. R2 in a second Cloudflare account | C. Backblaze B2 (recommended) |
|---|---|---|---|
| Covers | 1, database only | 1, 2 | 1, 2, 3 |
| Files copied | No | Yes | Yes |
| New company holding data | No | No | Yes (counsel to list it as a processor, L2) |
| Cost at 10 GB / 100 GB | $0 | $0.05 / $1.80 | $0.02 / $0.83 |
| Immutable copies | n/a | Bucket lock rules, but any admin of that account can remove them (https://developers.cloudflare.com/r2/buckets/bucket-locks/) | Object Lock in the S3 API (listed on https://www.backblaze.com/cloud-storage/transaction-pricing) |

Not chosen: Wasabi (minimum charge tied to 1 TB, so about $7.99 a month even for a few GB; Wasabi pricing page and
tech-insider.org 2026 comparison). Amazon S3 was not assessed: its pricing page renders no prices without scripts.

## 4. Recommended design (option C, with B as the fallback if counsel declines a new processor)
- Place: one private Backblaze B2 bucket `be4now-backup`, own account, 2FA on, owner's email, EU-Central region if
  offered at signup (ESTIMATED: not verified; data region is the open legal point L1, so counsel picks).
- Runner: a scheduled GitHub Actions workflow (GitHub-hosted, `run` steps only, because the repository allows only
  GitHub-owned actions). `main` only; secrets held in a GitHub environment named `backup`.
- Schedule: daily 03:15 UTC. Database: `wrangler d1 export be4now --remote` (a read of the live database; the
  owner's yes in step 6 below covers exactly this command). Files: mirror new `be4now-media` objects (S3 API, a
  read-only R2 token limited to that bucket).
- Encrypted before leaving the runner with `age` (distro package) to a public key stored in the repository. The
  private key lives only in the owner's password manager and in the restore environment (below). Backblaze and the
  backup job can write but never read plaintext.
- Keep: 28 daily database copies, then deleted (B2 lifecycle: hide at 28 days, delete 1 day later; Object Lock
  retention 28 days). The files mirror follows deletions at once and keeps a deleted file 28 days. The 2-day margin
  covers the nightly timing. Owner decision 2026-12-08: "Keep 30 days"; not reviewed by a lawyer (counsel: L1 to L4).
- Access: the backup job holds a write-only B2 key (no delete). A separate read key sits only in the `restore`
  environment, which needs the owner's approval click. Object Lock set to the keep time guards against a stolen
  write key deleting history.
- Checks every run: the plain export is loaded into a scratch SQLite database in the runner; `integrity_check`
  must pass and row counts must match the export. Log only pass or fail and sizes, never contents. A failed run
  turns the workflow red; a missing run is seen by a weekly check of the latest object's date.
- Restore test: before launch, then every quarter, a manual `restore-drill` workflow: download the newest copy,
  decrypt with the key from the `restore` environment, load into a scratch SQLite database and a throwaway local D1
  database (`--local`), compare counts, and record the result in `docs/HANDOFF.md`. A real restore into the live
  database needs its own owner yes (live database rule).
- Disaster order: bad change, use Time Travel first (minutes); lost account, use the B2 copy.

## 4b. The 30-day deletion promise: what the plan delivers
Built 2026-12-15 (B4-PURGE, code and test only, not deployed): `functions/_lib/purge.js` erases a story and its versions once it has been deleted 30 days; `workers/purge/` runs it daily (03:15 UTC); `migrations/0005_purge_log.sql` records only the id and the day. Test: `scripts/test_purge.mjs` (29 days kept, 30 and 31 erased). Live after: migration 0005 applied (owner yes) and the Worker deployed (owner yes).
Rule: a person's deleted data is gone from every safety copy within 30 days of the deletion.
| Place that can hold deleted data | Longest it keeps it | Meets 30 days? |
|---|---|---|
| D1 live and R2 live | 0 (deleted at once) | Yes |
| D1 Time Travel (Cloudflare) | 30 days on Workers Paid, 7 on Free; cannot be shortened by us | Yes, with 0 days of margin on Paid; the timer is Cloudflare's, not ours |
| B2 database copies | 28 days after the copy (a copy made just before the deletion is the oldest holder) | Yes, 2 days margin |
| B2 files mirror | 28 days after deletion | Yes, 2 days margin |
| GitHub runner, logs, artifacts | Runner is wiped after each run; no artifacts uploaded; logs hold pass or fail and sizes only | Yes |
| Restore-drill scratch copies | Deleted at the end of the run | Yes |
| R2 itself | Has no versions or recycle bin (ESTIMATED: from R2 docs reading; confirm in the dashboard that no bucket lock or lifecycle hold exists on `be4now-media`) | Yes |
If the account is on Workers Free, Time Travel keeps 7 days, which also meets it. If Cloudflare ever lengthens the
Time Travel window beyond 30 days, this part would fail: the weekly check below catches it only if it is run.
Proof, with no content read:
- Weekly, automatic (`retention-check` workflow): list every version in `be4now-backup`, including hidden ones;
  fail the run if any is older than 29 days. Logs the oldest age in days only.
- Quarterly, with the owner's yes for that one read-only command: `wrangler d1 time-travel info be4now --timestamp`
  for a time 31 days ago must be refused; record the answer in `docs/HANDOFF.md`.
- Quarterly in the restore drill: confirm the newest copy lacks a test record deleted 30 or more days earlier
  (a marked test entry made and deleted on a scratch database, not on live data).
- After a real restore into the live database, re-apply every deletion made since the restore point, or the
  promise breaks. This needs a deletion record (id and date only, no content, kept 30 days); B4-P8 must write it.
Plain line for the privacy page (wording for counsel to review): "When you delete something, it disappears from
the app at once. Our safety copies keep it for up to 28 more days, and a database history kept by our hosting
company for up to 30 more days, and then it is gone for good."

## 5. Monthly price
Size model (ESTIMATED): files M, database D = 1% of M (text only), stored copy = M + 28 x D. Today M is about 0, so
today costs $0 on every option; the larger columns stand for 10 GB and 100 GB of stored files.
| Option | Today | 10 GB files (13 GB stored) | 100 GB files (130 GB stored) |
|---|---|---|---|
| B2 at $6.95 per TB, first 10 GB free | $0 | $0.02 | $0.83 |
| R2 second account at $0.015 per GB, first 10 GB free | $0 | $0.05 | $1.80 |
| Time Travel | $0 | $0 | $0 |
- Operations: B2 transactions classes A, B, C are free; R2 daily sync stays inside the free 1 million class A
  operations. Restore downloads: B2 egress is free up to 3 times the stored size; R2 egress is free.
- Sources, B2 $6.95 per TB and 10 GB free: https://www.backblaze.com/cloud-storage/pricing,
  https://www.backblaze.com/pricing.md, https://upstash.com/blog/backblaze-b2-pricing-explained-2026.
- Sources, R2 $0.015 per GB-month, 10 GB free, no egress fee: https://developers.cloudflare.com/r2/pricing/,
  https://filebase.com/blog/cloudflare-r2-pricing-costs-savings-and-alternatives-in-2026/, and the Cloudflare
  search summary of the same page (the three agree).
- Time Travel costs nothing: https://developers.cloudflare.com/d1/reference/time-travel/ and
  https://developers.cloudflare.com/d1/platform/pricing/ (history and restore carry no cost).
- Fixed: GitHub Actions on a private repository use the plan's included minutes (ESTIMATED: about 5 minutes a day).
  Backblaze may require a card on file; the free 10 GB means $0 is billed at launch scale.

## 6. Weekly-question email through Cloudflare
- Available on the current plan? Email Sending (Beta) is on Workers Free and Workers Paid, but Free sends only to
  verified destination addresses. Real recipients need Workers Paid at $5 a month. Whether the account is on Paid is
  unknown from the repository: owner check.
- Cost on Paid: 3,000 emails a month included, then $0.35 per 1,000 (https://developers.cloudflare.com/email-service/platform/pricing/,
  https://www.sequenzy.com/pricing/cloudflare-email, https://apidog.com/blog/is-cloudflare-email-sending-free/;
  three agree). 100 recipients a week (about 430 a month) adds $0; 10,000 a week (about 43,000 a month) adds about $14.
- DNS (Cloudflare DNS required; added by the dashboard, not by us now): MX and SPF TXT on `cf-bounce.<domain>`, DKIM
  TXT on `cf-bounce._domainkey.<domain>`, DMARC TXT on `_dmarc.<domain>` (`v=DMARC1; p=reject;`) only if no DMARC
  exists (https://developers.cloudflare.com/email-service/configuration/domains/). New accounts get a small daily
  quota that grows (https://developers.cloudflare.com/email-service/platform/limits/). No new account is needed; the
  owner approves the DNS change in the slice 22 session. A scheduled sender needs a Worker with a Cron Trigger.

## 7. Owner steps after a yes (each is a separate session yes where it touches live data)
| Step | Where | Field | Value |
|---|---|---|---|
| 1 | backblaze.com, Sign Up | Email, plan | Owner's email; free pay-as-you-go; 2FA on, codes in password manager |
| 2 | B2 Buckets, Create | Name, Files, Encryption, Object Lock | `be4now-backup`, Private, Server-side on, Object Lock on |
| 3 | B2 Lifecycle | Rule | Hide after 28 days, delete 1 day later; Object Lock retention 28 days |
| 4 | B2 App Keys, Add | Name, Bucket, Access | `backup-write`, `be4now-backup`, write only (no delete); then `restore-read`, read only |
| 5 | Terminal, `age-keygen` | Key pair | Public key to the session; private key to the password manager only, never chat |
| 6 | Cloudflare, API token | Scope | Read of D1 `be4now`; read-only R2 token for `be4now-media`; plus the chat words "yes, run the daily export of be4now" |
| 7 | GitHub, Settings, Environments | `backup`, `restore` | Store the write key and Cloudflare tokens in `backup`; the read key and private key in `restore` with the owner as required reviewer |
| 8 | Chat | Answer | The legal points: region and processor list (counsel) |
Secrets are typed into those fields by the owner; they never enter chat, files or logs.
