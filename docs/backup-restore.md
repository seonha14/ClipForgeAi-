# ClipForge database backup + restore (v1.6.0)

## Why
Supabase Free has no automatic backups and no point-in-time recovery
(Pro $25/mo = daily backups, 7 days; PITR add-on ~$100/mo). This is our
own free replacement: the server dumps every table daily into a private
Storage bucket, and restore re-inserts missing rows.

## What is backed up
One dated JSON file per run (`clipforge-backup-YYYY-MM-DDTHH-MM-SSZ.json`)
in the private Storage bucket `backups`, holding all 17 tables:
app_users, app_settings, connected_accounts, scheduled_uploads, contents,
account_groups, audit_log, oauth_states, fb_page_selections,
ig_account_selections, quota_usage, platform_analytics_snapshots,
content_platform_analytics, content_analytics, trend_ideas, upload_logs,
analytics_snapshots (legacy, skipped if absent). Tables whose SQL was
never run are skipped, never a failed backup.

NOT backed up: video files in the `videos` Storage bucket. Published
videos already exist on YouTube/TikTok/Instagram/Facebook, so the
database rows are the part that needs restoring.

## How it runs
- Automatic: cron `clipforge-daily-backup`, every day ~03:00 WIB, runs
  `clipforge_backup.py`, which POSTs `/api/adminwok/backup` with the
  ClipForge API key (X-API-Key). Silent on success; failures are reported.
- Manual: AdminWok page → Database backups → "Run backup now".
- Retention: dumps older than 30 days are pruned automatically on each run.

## Security
- Owner-only: session owner, or the shared X-API-Key (cron only).
- The dump contains password hashes + encrypted OAuth tokens: it is NEVER
  logged and NEVER returned through any API route (endpoints return only
  filenames + row counts). The `backups` bucket is private (service-role
  only); there is no public download route.
- To download a dump off-site (e.g. once a month), use the Supabase
  dashboard: Storage → backups bucket → download the file. Keep it
  somewhere safe — it holds password hashes and tokens.

## Restore
Restore NEVER deletes or overwrites anything: it re-inserts only rows
whose primary key is missing from the live tables.
1. AdminWok page → Database backups → pick a dump → "Restore…".
2. The dry-run preview shows exactly which rows would be re-inserted,
   per table. If nothing is missing, it says so.
3. "Confirm restore" performs the inserts and reports per-table
   inserted/failed counts.
- API equivalent: POST /api/adminwok/restore `{ file }` (dry-run), then
  POST /api/adminwok/restore `{ file, confirm: true }` (session-owner only).
- If a table fails to restore (e.g. a column was added since the dump),
  the other tables still restore; the failed table is reported — fix the
  schema and re-run the restore for that dump (already-restored rows are
  skipped as present).

## Limits (honest)
- A dump is a snapshot: rows created after the dump are not in it, and
  rows changed after the dump keep their newer live values (restore only
  fills gaps, it does not roll live rows back to old values).
- Dumps live in the same Supabase project, so they protect against
  wrong deletes / bad deploys / bad migrations — NOT against the whole
  project being deleted. For that, keep an off-site copy (see Security).
