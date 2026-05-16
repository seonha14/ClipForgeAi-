# ClipForgeAI Project Rules

These rules apply to every change made in this repository. They take precedence
over default agent behavior but never override safety rules.

## Source of truth

- **Always branch from the latest remote `main`.** Before starting any new task,
  fetch and pull `origin/main` and confirm the head SHA matches the remote.
  Never base new work on stale local `main` or on another in-flight feature
  branch.
- **Treat merged PRs as source of truth.** Once a PR is merged, the change is
  part of `main` and must not be re-applied, re-litigated, or assumed to still
  be open. If you cannot confirm a PR's state from the remote, ask the user
  before acting on assumptions.
- When opening a new PR, base it on the freshly pulled `origin/main`. Do not
  stack PRs on top of unmerged branches unless the user explicitly requests it.

## Change posture

- **Prefer additive fixes over rewrites.** When a working code path needs
  hardening (validation, error handling, logging, defensive parsing), add the
  guard or helper alongside the existing logic instead of rewriting the
  surrounding function or file.
- **Do not reintroduce previously fixed OAuth, Supabase, or scheduling logic.**
  Before modifying the TikTok or YouTube OAuth callbacks, the
  `connected_accounts` upsert payloads, or the scheduled-upload pipeline,
  re-read the current file and confirm the change does not undo a prior fix.
  Specifically:
  - TikTok user info must be fetched from
    `https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url`
    with a `Bearer` token.
  - The `connected_accounts` schema columns are
    `platform`, `account_name`, `access_token`, `refresh_token`, `expires_at`,
    `status`, `external_id`. Do not add `platform_account_id`, `username`,
    `token_expires_at`, or `is_active`. Use `onConflict: "external_id"`.
  - The TikTok callback must not redirect to
    `/settings?success=tiktok_connected` unless the Supabase upsert returned no
    error. On save failure, redirect to `/settings?error=tiktok_save_failed`
    and log the full Supabase error.
  - Scheduled-upload date handling goes through `src/lib/dateUtils.ts`. Do not
    re-introduce direct `format(new Date(item.scheduledAt), ...)` or
    unguarded `new Date(...).toISOString()` calls on user-supplied schedule
    values.

## Cross-platform consistency

- **Keep TikTok, YouTube, and future Instagram flows structurally consistent.**
  When adding or modifying a platform integration:
  - Use the same `connected_accounts` columns and the same `onConflict:
    "external_id"` upsert shape across all platforms.
  - Use `account_name` (not `username`), `external_id` (not
    `platform_account_id`), `expires_at` (not `token_expires_at`), and
    `status: "active"` consistently.
  - Mirror the existing logging shape: token exchange result, user profile
    result, Supabase upsert result.
  - Mirror the existing error redirect taxonomy:
    `/settings?error=<platform>_auth_failed`, `_token_failed`,
    `_profile_failed`, `_save_failed`, `_exception`.
  - Place new platform OAuth routes alongside the existing TikTok/YouTube
    handlers in `server.ts`. Do not introduce a new module or a new pattern
    just for one platform.

## Out of scope by default

Unless the user explicitly asks, do **not** modify:

- The OAuth flow itself (token exchange, profile fetch, redirect URLs).
- Analytics endpoints or analytics UI.
- The neo-brutalism visual design (classNames, boxShadow inline styles, layout
  structure in Sidebar / DashboardLayout).
- Mock data in `src/lib/mockData.ts` unless the task is specifically about
  demo-mode behavior.

## Verification

- The npm registry may be blocked in some sandbox network modes. When
  `npm install` cannot run, fall back to `bun build --no-bundle` parse checks
  and clearly document in the PR description that
  `npm install && npm run lint && npm run build` must run downstream before
  shipping. Do not pretend a strict typecheck ran when it did not.
