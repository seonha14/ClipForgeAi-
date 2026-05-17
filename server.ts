/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { google } from "googleapis";
import { createClient } from "@supabase/supabase-js";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import fs from "fs";
import fetch from "node-fetch";
import { isSimulatedVideoUrl, SIMULATED_VIDEO_ERROR, SIMULATED_VIDEO_URL_CODE, SimulatedVideoUrlError } from "./src/lib/uploadValidation";

dotenv.config();

const app = express();
const PORT = 3000;
const upload = multer({ dest: 'uploads/' });

// Supabase Storage bucket where uploaded videos are stored. Override via
// SUPABASE_VIDEO_BUCKET if the bucket name needs to differ per environment.
const VIDEO_BUCKET = process.env.SUPABASE_VIDEO_BUCKET || 'videos';

// Supabase Admin Client
let supabase: any = null;
try {
  if (process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_URL.startsWith('http')) {
    supabase = createClient(
      process.env.VITE_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY || ""
    );
  }
} catch (e) {
  console.error("Failed to initialize Supabase Admin:", e);
}

/**
 * Best-effort: ensure the public Supabase Storage bucket used for uploaded
 * videos exists. Safe to call repeatedly because Supabase returns an
 * "already exists" error that we swallow. Never throws or crashes startup if
 * Storage is misconfigured (missing service-role key, network issue, etc.) -
 * uploads will simply fail later with a clear 500 from the upload handler.
 *
 * If the bucket already exists, we ALSO attempt to bring its size /
 * MIME-type constraints into line via updateBucket. Reconciliation
 * deliberately PRESERVES the existing `public` flag rather than forcing
 * `public: true` - a deployer may have intentionally created the bucket as
 * private (signed-URL access) for security and we must not silently revert
 * that choice on every server boot. The `public: true` default applies only
 * at create-time (when we are creating the bucket fresh).
 *
 * If the existing bucket is private, the reconciliation log calls that out
 * loudly so deployers see immediately that getPublicUrl() will not work.
 */
async function ensureVideoBucket() {
  if (!supabase) return;
  const createOptions = {
    public: true, // default at create-time only; reconciliation preserves existing flag
    fileSizeLimit: '500MB',
    allowedMimeTypes: ['video/*'],
  };
  try {
    const { error } = await supabase.storage.createBucket(VIDEO_BUCKET, createOptions);
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('already exists') || msg.includes('duplicate')) {
        // Bucket pre-exists: read its current settings and reconcile only
        // size/MIME constraints. updateBucket may not exist on older
        // storage-js backends; tolerate that path silently.
        let existingPublic: boolean | null = null;
        try {
          const { data: existing, error: getErr } = await supabase.storage.getBucket(VIDEO_BUCKET);
          if (!getErr && existing) {
            existingPublic = existing.public === true;
            console.log(
              `[STORAGE] Video bucket '${VIDEO_BUCKET}' already exists (public=${existingPublic}). ` +
              `If public=false, getPublicUrl() will return a non-working URL for downstream consumers.`
            );
            if (existingPublic === false) {
              console.warn(
                `[STORAGE] Preserving existing public=false setting on '${VIDEO_BUCKET}' - ` +
                `getPublicUrl() will not work; deployer must front this bucket with signed URLs ` +
                `or change the public flag manually.`
              );
            }
          } else {
            console.log(`[STORAGE] Video bucket '${VIDEO_BUCKET}' already exists.`);
          }
        } catch (probeErr: any) {
          console.log(`[STORAGE] Video bucket '${VIDEO_BUCKET}' already exists (probe failed:`, probeErr?.message || probeErr, ').');
        }

        try {
          if (typeof supabase.storage.updateBucket === 'function') {
            // Reconcile size/MIME constraints only. The `public` flag is
            // pinned to whatever the existing bucket already has so we do
            // not clobber a deployer's intentional `public: false`. If the
            // probe failed (existingPublic === null) we omit `public`
            // entirely so updateBucket leaves the existing flag untouched
            // rather than silently demoting a public bucket to private.
            const reconcileOptions: { public?: boolean; fileSizeLimit: string; allowedMimeTypes: string[] } = {
              fileSizeLimit: '500MB',
              allowedMimeTypes: ['video/*'],
            };
            if (existingPublic !== null) {
              reconcileOptions.public = existingPublic;
            }
            const { error: updateErr } = await supabase.storage.updateBucket(VIDEO_BUCKET, reconcileOptions);
            if (updateErr) {
              const updateMsg = (updateErr.message || '').toLowerCase();
              if (updateMsg.includes('not available') || updateMsg.includes('not implemented') || updateMsg.includes('not found')) {
                console.warn(`[STORAGE] updateBucket not available for '${VIDEO_BUCKET}': ${updateErr.message}`);
              } else {
                console.warn(`[STORAGE] Could not update bucket '${VIDEO_BUCKET}' constraints:`, updateErr.message || updateErr);
              }
            } else if (existingPublic !== null) {
              console.log(
                `[STORAGE] Reconciled bucket '${VIDEO_BUCKET}' constraints ` +
                `(public=${existingPublic} preserved, fileSizeLimit, allowedMimeTypes).`
              );
            } else {
              console.log(
                `[STORAGE] Reconciled bucket '${VIDEO_BUCKET}' size/MIME constraints ` +
                `(public flag skipped: probe did not return a usable value).`
              );
            }
          }
        } catch (updateThrow: any) {
          console.warn(`[STORAGE] updateBucket threw for '${VIDEO_BUCKET}':`, updateThrow?.message || updateThrow);
        }
      } else {
        console.warn(`[STORAGE] Could not auto-create bucket '${VIDEO_BUCKET}':`, error.message || error);
      }
    } else {
      console.log(`[STORAGE] Created public video bucket '${VIDEO_BUCKET}'.`);
    }
  } catch (e: any) {
    console.warn(`[STORAGE] Bucket bootstrap failed for '${VIDEO_BUCKET}':`, e?.message || e);
  }
}

// Google OAuth Client
let oauth2Client: any = null;
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    "" // Redirect URI will be set per request
  );
}

app.use(cors());
app.use(express.json());

// --- Safety Guard Middleware ---
const PLATFORM_SAFETY_NOTICE = "Safety mode enabled: ClipForge can publish and analyze content, but cannot delete content from your social accounts.";

app.use("/api/*", (req, res, next) => {
  const destructiveActions = ['delete_video', 'remove_content', 'delete_post'];
  const action = req.headers['x-action-type'] as string;
  
  if (destructiveActions.includes(action) || (req.method === 'DELETE' && req.url.includes('external'))) {
    console.warn(`[SAFETY BLOCK] Destructive action blocked: ${action || req.url} from ${req.ip}`);
    return res.status(403).json({ 
      error: "Destructive action blocked by Safety Mode.",
      message: PLATFORM_SAFETY_NOTICE
    });
  }
  next();
});

// --- Scheduler Logic ---

function isValidIsoDate(val: unknown): boolean {
  if (typeof val !== 'string' || !val) return false;
  const d = new Date(val);
  return Number.isFinite(d.getTime());
}

async function processScheduledUploads() {
  if (!supabase) return;

  console.log(`[SCHEDULER] Checking for queued uploads at ${new Date().toISOString()}...`);

  try {
    const { data: uploads, error } = await supabase
      .from("scheduled_uploads")
      .select("*")
      .eq("status", "queued")
      .lte("scheduled_at", new Date().toISOString());

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') { // PostgreSQL error or PostgREST schema cache error
        console.warn("[SCHEDULER] Table 'scheduled_uploads' does not exist or is not in cache yet. Please run the SQL setup script.");
        return;
      }
      console.error("[SCHEDULER] Supabase query error:", error);
      throw error;
    }
    if (!uploads || uploads.length === 0) return;

    const validUploads = (uploads as any[]).filter((upload: any) => {
      if (!isValidIsoDate(upload.scheduled_at)) {
        console.warn(`[SCHEDULER] Skipping upload ${upload.id} due to invalid scheduled_at: ${upload.scheduled_at}`);
        return false;
      }
      return true;
    });

    if (validUploads.length === 0) return;

    console.log(`[SCHEDULER] Found ${validUploads.length} items to process.`);

    for (const upload of validUploads) {
      await publishContent(upload);
    }
  } catch (err: any) {
    console.error("[SCHEDULER] Error in scheduler loop:", err.message || "Unknown error");
    if (err.code) console.error("[SCHEDULER] Error code:", err.code);
    if (err.details) console.error("[SCHEDULER] Error details:", err.details);
    if (err.hint) console.error("[SCHEDULER] Error hint:", err.hint);
    if (!err.message) console.error("[SCHEDULER] Full error object:", JSON.stringify(err));
  }
}

async function publishContent(uploadItem: any) {
  if (!supabase) return;

  console.log(`[PUBLISH] Starting publish for: ${uploadItem.title} (${uploadItem.platform})`);

  // Hard pre-check: simulated/placeholder URLs are terminal failures with no
  // retry. Setting status='failed' here also guarantees the next scheduler
  // tick will not re-pick this row (processScheduledUploads only fetches
  // status='queued').
  if (isSimulatedVideoUrl(uploadItem.video_url)) {
    await supabase.from("scheduled_uploads").update({
      status: "failed",
      last_error: SIMULATED_VIDEO_ERROR,
    }).eq("id", uploadItem.id);
    if (uploadItem.content_id) {
      await supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id);
    }
    console.warn("[PUBLISH] Refusing to publish simulated/mock video URL for", uploadItem.id);
    return;
  }

  // Instagram is intentionally not implemented yet. Short-circuit BEFORE
  // the CAS claim so the failure is terminal AND retry_count is not bumped
  // by the CAS. This is safe even when both the publish-now dispatch and
  // the scheduler tick fire concurrently:
  //   (a) the simulated-URL pre-check above is already pre-CAS,
  //   (b) Instagram is fully terminal regardless of who wins the race,
  //   (c) two callers writing the same `status='failed'` is idempotent.
  // We also pin `retry_count: uploadItem.retry_count || 0` explicitly to
  // make it crystal-clear we are NOT incrementing the retry count (the
  // value that gets written equals the value already on the row).
  if (uploadItem.platform === 'instagram') {
    const instagramMessage = "Instagram publishing is not yet implemented. The video was uploaded but cannot be auto-posted.";
    await supabase.from("scheduled_uploads").update({
      status: "failed",
      last_error: instagramMessage,
      retry_count: uploadItem.retry_count || 0,
    }).eq("id", uploadItem.id);
    if (uploadItem.content_id) {
      await supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id);
    }
    console.warn(`[PUBLISH] Instagram is deferred; marking ${uploadItem.id} failed without retry.`);
    return;
  }

  try {
    // 1. Update status to uploading. Use a conditional update on
    // status='queued' as a compare-and-set to win the race between the 60s
    // scheduler tick and the publish-now background dispatch (both can pick
    // up the same row before either has flipped its status). If the .select()
    // returns 0 rows, another worker already claimed this row and we bail
    // without touching the platform API.
    const { data: claimed, error: claimErr } = await supabase
      .from("scheduled_uploads")
      .update({
        status: "uploading",
        retry_count: (uploadItem.retry_count || 0) + 1,
      })
      .eq("id", uploadItem.id)
      .eq("status", "queued")
      .select();

    if (claimErr) {
      // DB transient on the CAS itself: no transition to 'uploading' ever
      // happened, so we must NOT fall through to the generic retry branch
      // (which would write status='queued', retry_count++ on a row that
      // was never claimed and drift retry_count upward on every DB blip,
      // eventually exhausting the budget without a single publish attempt).
      // Treat this as a no-op; the next scheduler tick will re-attempt the
      // CAS naturally - the row is still status='queued' from our point of
      // view, and processScheduledUploads will pick it up again.
      console.error(`[PUBLISH] Failed to claim row ${uploadItem.id}:`, claimErr.message || claimErr);
      return;
    }
    if (!claimed || claimed.length === 0) {
      console.log(`[PUBLISH] skipped: row no longer queued (${uploadItem.id})`);
      return;
    }

    let result;
    if (uploadItem.platform === 'youtube') {
      result = await publishToYouTube(uploadItem);
    } else if (uploadItem.platform === 'tiktok') {
      result = await publishToTikTok(uploadItem);
    } else if (uploadItem.platform === 'instagram') {
      // Defensive: the pre-CAS short-circuit above already handles this,
      // but keep this branch so publishContent's dispatch is exhaustive
      // and publishToInstagram remains safe to call directly.
      result = await publishToInstagram(uploadItem);
    } else {
      throw new Error(`Unsupported platform: ${uploadItem.platform}`);
    }

    // 2. Update status to published
    await supabase.from("scheduled_uploads").update({ 
      status: "published",
      publish_result: result,
      last_error: null
    }).eq("id", uploadItem.id);

    // 3. Update main contents record if it exists
    if (uploadItem.content_id) {
      await supabase.from("contents").update({ status: "posted" }).eq("id", uploadItem.content_id);
    }

    console.log(`[PUBLISH] Successfully published: ${uploadItem.title}`);
  } catch (err: any) {
    console.error(`[PUBLISH] Failed to publish ${uploadItem.id}:`, err.message);

    // Bad-input errors (simulated URL reaching the inner platform guard) are
    // terminal: no retry-counting, straight to 'failed'. Platform-API
    // transient errors keep the existing retry-up-to-3 semantics.
    // We classify by the stable `code` sentinel rather than `err.message`
    // equality so any future caller that wraps the message (e.g.
    // `new Error('Pre-flight: ' + e.message)`) cannot silently downgrade
    // this terminal classification to "transient - retry up to 3".
    if (err?.code === SIMULATED_VIDEO_URL_CODE || err instanceof SimulatedVideoUrlError) {
      await supabase.from("scheduled_uploads").update({
        status: "failed",
        last_error: err.message || SIMULATED_VIDEO_ERROR,
      }).eq("id", uploadItem.id);

      if (uploadItem.content_id) {
        await supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id);
      }
      return;
    }

    // TikTok post-init failures are TERMINAL: by the time TikTok issues a
    // publish_id (i.e. init/ succeeded), the inbox copy is a server-side
    // fact. Re-running publishToTikTok on the next scheduler tick would
    // call init/ a second time and post a duplicate copy into the user's
    // creator inbox. We don't persist publish_id (schema change kept out
    // of scope), so we cannot resume polling either. Mark the row failed
    // so the user can re-trigger publish-now manually if they want a fresh
    // attempt with a fresh init/. Pre-init failures (init's own non-`ok`
    // envelope and the missing-`publish_id` defensive throw) are deliberately
    // NOT thrown as TikTokPublishError - those are plain Error and fall
    // through to the generic retry-up-to-3 branch below, because nothing
    // was accepted by TikTok server-side and a retry is safe.
    if (
      err instanceof TikTokPublishError ||
      err?.code === "TIKTOK_PUBLISH_TIMEOUT" ||
      err?.code === "TIKTOK_PUBLISH_FAILED"
    ) {
      await supabase.from("scheduled_uploads").update({
        status: "failed",
        last_error: err.message || "TikTok publish failed",
      }).eq("id", uploadItem.id);

      if (uploadItem.content_id) {
        await supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id);
      }
      return;
    }

    const maxRetries = 3;
    const currentRetries = uploadItem.retry_count || 0;
    const isPermanentFailure = currentRetries >= maxRetries;

    await supabase.from("scheduled_uploads").update({ 
      status: isPermanentFailure ? "failed" : "queued",
      last_error: err.message,
      retry_count: currentRetries + 1
    }).eq("id", uploadItem.id);

    if (uploadItem.content_id && isPermanentFailure) {
      await supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id);
    }
  }
}

async function publishToYouTube(item: any) {
  const youtube = await getAuthenticatedYoutube(item.account_id);
  
  let mediaBody: any;
  if (item.video_url.startsWith('http')) {
     // Defensive: publishContent already pre-checks simulated URLs, but keep
     // this inner guard so publishToYouTube is safe to call on its own.
     // Throw the typed sentinel so publishContent's catch can classify the
     // failure via `err.code` rather than fragile message-equality.
     if (isSimulatedVideoUrl(item.video_url)) {
        throw new SimulatedVideoUrlError();
     }
     try {
        const response = await fetch(item.video_url);
        if (!response.ok) throw new Error(`Failed to fetch video from URL: ${item.video_url}`);
        mediaBody = response; // node-fetch response is a readable stream in many contexts or use response.body
        // In node-fetch v2, response.body is a Node Readable stream.
        mediaBody = response.body;
     } catch (e) {
        console.error("[PUBLISH] Fetching remote video failed:", e);
        throw e;
     }
  } else {
     mediaBody = fs.createReadStream(item.video_url);
  }
  
  const response = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: item.title,
        description: `${item.description}\n\n#shorts ${item.hashtags?.map((h: string) => `#${h}`).join(' ') || ''}`,
        categoryId: "22"
      },
      status: {
        privacyStatus: "public",
        selfDeclaredMadeForKids: false
      }
    },
    media: {
      body: mediaBody
    }
  });

  return {
    videoId: response.data.id,
    videoUrl: `https://youtube.com/shorts/${response.data.id}`
  };
}

// --- Real TikTok publish via Content Posting Inbox (PULL_FROM_URL) ---
//
// The OAuth scope we request is `user.info.basic,video.list,video.upload`,
// which only grants access to the Content Posting Inbox endpoints (not the
// direct-publish endpoints that require `video.publish` business approval).
// The legitimate flow is: init -> poll status. The terminal success state
// under the video.upload scope is `SEND_TO_USER_INBOX` (the video lands in
// the user's TikTok creator inbox awaiting their in-app publish);
// `PUBLISH_COMPLETE` is also accepted in case TikTok upgrades the response.
//
// IMPORTANT DEPLOYMENT PREREQUISITE: TikTok's PULL_FROM_URL flow rejects any
// `video_url` whose host is not pre-verified in the TikTok Developer Portal
// under "URL Properties" (https://developers.tiktok.com/doc/web-url-property
// -verification/). Deployers MUST register the hostname of their Supabase
// Storage public URL (typically `<project-ref>.supabase.co`, or the custom
// domain fronting Storage) before the first publish, otherwise the init call
// returns an opaque "url_ownership_unverified" error. See `.env.example` near
// TIKTOK_REDIRECT_URI for the deployment note.

/**
 * Sentinel thrown when ANY post-init TikTok publish step fails. The init/
 * call has already been accepted server-side by TikTok (a publish_id was
 * issued), so the user's creator inbox already has - or is about to have -
 * a copy of this video. publishContent classifies any throw of this type as
 * TERMINAL (no retry-counting) to avoid the next scheduler tick re-running
 * `publishToTikTok` from scratch, which would call `inbox/video/init/`
 * again and create a duplicate inbox copy.
 *
 * The `code` is parameterised to distinguish the two terminal exits we care
 * about for telemetry / last_error inspection:
 *   - `TIKTOK_PUBLISH_TIMEOUT` : the poll loop exhausted its budget.
 *   - `TIKTOK_PUBLISH_FAILED`  : a post-init status fetch returned a
 *     non-`ok` envelope, or `data.status === 'FAILED'`.
 *
 * IMPORTANT distinction: pre-init failures (the init/ call's own non-`ok`
 * envelope and the missing-`publish_id` defensive throw) are NOT thrown as
 * TikTokPublishError - they are plain `Error`. At that point TikTok has not
 * accepted anything, so retrying is safe and does not create a duplicate
 * inbox copy. See the throw sites below for the explicit comments.
 */
type TikTokPublishErrorCode = "TIKTOK_PUBLISH_FAILED" | "TIKTOK_PUBLISH_TIMEOUT";

class TikTokPublishError extends Error {
  public readonly code: TikTokPublishErrorCode;
  constructor(message: string, code: TikTokPublishErrorCode) {
    super(message);
    this.name = "TikTokPublishError";
    this.code = code;
  }
}

async function publishToTikTok(item: any) {
  if (!supabase) throw new Error("Supabase is not initialized");

  const { data: account, error: accountError } = await supabase
    .from("connected_accounts")
    .select("*")
    .eq("id", item.account_id)
    .single();

  if (accountError || !account || !account.access_token) {
    throw new Error("TikTok account not found");
  }

  let accessToken: string = account.access_token;

  // Refresh the access token if it has expired and we have a refresh_token.
  if (
    account.expires_at &&
    new Date(account.expires_at).getTime() < Date.now() &&
    account.refresh_token
  ) {
    const refreshRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: TIKTOK_CLIENT_KEY || "",
        client_secret: TIKTOK_CLIENT_SECRET || "",
        grant_type: "refresh_token",
        refresh_token: account.refresh_token,
      }),
    });
    const refreshJson: any = await refreshRes.json().catch(() => ({}));

    if (!refreshRes.ok || !refreshJson?.access_token) {
      const message = refreshJson?.error_description || refreshJson?.error || refreshJson?.message || `HTTP ${refreshRes.status}`;
      throw new Error(`TikTok token refresh failed: ${message}`);
    }

    accessToken = refreshJson.access_token;
    const newRefresh = refreshJson.refresh_token || account.refresh_token;
    const expiresInSec = Number(refreshJson.expires_in) || 0;
    const newExpiresAt = expiresInSec > 0
      ? new Date(Date.now() + expiresInSec * 1000).toISOString()
      : account.expires_at;

    // Mirror the existing connected_accounts column shape (platform,
    // account_name, access_token, refresh_token, expires_at, status,
    // external_id) - only update the token/expiry fields here.
    await supabase.from("connected_accounts").update({
      access_token: accessToken,
      refresh_token: newRefresh,
      expires_at: newExpiresAt,
    }).eq("id", account.id);
  }

  // Step 1: init the inbox upload via PULL_FROM_URL.
  const initRes = await fetch("https://open.tiktokapis.com/v2/post/publish/inbox/video/init/", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      source_info: {
        source: "PULL_FROM_URL",
        video_url: item.video_url,
      },
    }),
  });
  const initJson: any = await initRes.json().catch(() => ({}));

  const initErrorCode = initJson?.error?.code;
  if (initErrorCode && initErrorCode !== "ok") {
    // PRE-INIT failure: TikTok rejected the init/ call before issuing a
    // publish_id. No inbox copy was accepted server-side, so this is safe
    // to retry on the next scheduler tick. Throw a plain Error so the
    // generic retry-up-to-3 branch in publishContent picks it up.
    const message = initJson?.error?.message || "unknown";
    throw new Error(`TikTok inbox init failed: ${initErrorCode} ${message}`);
  }
  const publishId: string | undefined = initJson?.data?.publish_id;
  if (!publishId) {
    // PRE-INIT defensive throw: envelope reports `code: 'ok'` but no
    // publish_id was returned. We have not been issued a publish_id, so
    // TikTok has not committed to the upload - safe to retry as plain
    // Error (no duplicate inbox copy possible because nothing was accepted).
    throw new Error(`TikTok inbox init failed: missing publish_id in response`);
  }

  // Step 2: poll status every 3s up to 60 attempts (~3 min).
  //
  // Note on the retry semantics: ANY post-init failure throws a
  // `TikTokPublishError` (poll-budget exhaustion -> code
  // TIKTOK_PUBLISH_TIMEOUT, mid-poll non-`ok` envelope or
  // `data.status === 'FAILED'` -> code TIKTOK_PUBLISH_FAILED).
  // publishContent catches all of those as TERMINAL (no retry-counting) so
  // the scheduler does NOT re-init the inbox upload from scratch on the
  // next tick - which would otherwise create a duplicate copy in the
  // user's TikTok creator inbox (we cannot resume polling without
  // persisting publish_id, which is a schema change kept out of scope
  // here).
  //
  // TODO: For very large videos a 3-minute budget is still tight; a future
  // event-driven architecture (TikTok webhook, or persisting publish_id and
  // having the scheduler resume polling) would lift this ceiling without
  // duplicating uploads. Out of scope for this change.
  const maxAttempts = 60;
  const pollIntervalMs = 3000;
  let lastStatus = "UNKNOWN";

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));

    const statusRes = await fetch("https://open.tiktokapis.com/v2/post/publish/status/fetch/", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const statusJson: any = await statusRes.json().catch(() => ({}));

    const statusErrorCode = statusJson?.error?.code;
    if (statusErrorCode && statusErrorCode !== "ok") {
      // POST-INIT failure: TikTok already accepted the init/ call (a
      // publish_id is live and the inbox copy has been - or is about to be -
      // created server-side). Throw TikTokPublishError so publishContent
      // marks the row terminal-failed without retry-counting; otherwise the
      // next scheduler tick would call init/ again and post a second copy
      // into the user's creator inbox.
      const message = statusJson?.error?.message || "unknown";
      throw new TikTokPublishError(
        `TikTok status fetch failed: ${statusErrorCode} ${message}`,
        "TIKTOK_PUBLISH_FAILED",
      );
    }

    const data = statusJson?.data || {};
    lastStatus = data.status || lastStatus;

    if (lastStatus === "PUBLISH_COMPLETE" || lastStatus === "SEND_TO_USER_INBOX") {
      return {
        publishId,
        status: lastStatus,
        note: "Video sent to TikTok creator inbox",
      };
    }
    if (lastStatus === "FAILED") {
      // POST-INIT terminal failure reported by TikTok. The inbox copy is
      // already a server-side fact; retrying init/ would duplicate it.
      throw new TikTokPublishError(
        `TikTok publish failed: ${data.fail_reason || "unknown"}`,
        "TIKTOK_PUBLISH_FAILED",
      );
    }
  }

  throw new TikTokPublishError(
    `TikTok publish timed out after 180s in state ${lastStatus}`,
    "TIKTOK_PUBLISH_TIMEOUT",
  );
}

// Instagram publishing is intentionally deferred. The Graph API publish flow
// requires a Business/Creator account, the Instagram Graph API container/
// publish two-step, and a long-lived page access token - none of which are
// wired up yet. Throwing here keeps the queue surface honest: rows go to
// status='failed' instead of falsely flipping to 'published'.
async function publishToInstagram(_item: any) {
  throw new Error("Instagram publishing is not yet implemented. The video was uploaded but cannot be auto-posted.");
}

// --- Scheduler Interval ---
const SCHEDULER_INTERVAL = 60000; // 1 minute
setInterval(processScheduledUploads, SCHEDULER_INTERVAL);

// --- Unified Analytics API ---

app.get("/api/analytics/overview", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const { platform } = req.query;
        let query = supabase.from("platform_analytics_snapshots").select("*").order("created_at", { ascending: false });
        
        if (platform && platform !== 'all') {
            query = query.eq("platform", platform);
        }

        const { data, error } = await query;
        if (error) {
            if (error.code === '42P01' || error.code === 'PGRST205') {
                return res.json({ 
                    overview: { totalViews: 0, totalLikes: 0, totalComments: 0, totalShares: 0, totalSubscribers: 0, totalWatchTime: 0, contentCount: 0, engagementRate: 0, bestPlatform: 'none' },
                    snapshots: [],
                    note: "Tables not initialized" 
                });
            }
            throw error;
        }

        // Take the latest snapshot for each platform/account
        const latestSnapshots: Record<string, any> = {};
        (data || []).forEach((snap: any) => {
            const key = `${snap.platform}_${snap.account_id}`;
            if (!latestSnapshots[key]) {
                latestSnapshots[key] = snap;
            }
        });

        const snapshots = Object.values(latestSnapshots);
        
        const overview = {
            totalViews: snapshots.reduce((acc, s) => acc + parseInt(s.total_views || '0'), 0),
            totalLikes: snapshots.reduce((acc, s) => acc + parseInt(s.total_likes || '0'), 0),
            totalComments: snapshots.reduce((acc, s) => acc + parseInt(s.total_comments || '0'), 0),
            totalShares: snapshots.reduce((acc, s) => acc + parseInt(s.total_shares || '0'), 0),
            totalSubscribers: snapshots.reduce((acc, s) => acc + parseInt(s.total_followers || '0'), 0),
            totalWatchTime: snapshots.reduce((acc, s) => acc + parseInt(s.total_watch_time || '0'), 0),
            contentCount: 0, 
            engagementRate: 0,
            bestPlatform: snapshots.length > 0 ? snapshots.sort((a,b) => (parseInt(b.total_views || '0')) - (parseInt(a.total_views || '0')))[0]?.platform : 'none'
        };

        // Improved engagement rate calculation: weighted average by views if possible, or simple average
        const validEngagementSnaps = snapshots.filter(s => (s.total_views || 0) > 0);
        if (validEngagementSnaps.length > 0) {
            const totalViewsForEngagement = validEngagementSnaps.reduce((acc, s) => acc + parseInt(s.total_views || '0'), 0);
            const totalLikesForEngagement = validEngagementSnaps.reduce((acc, s) => acc + parseInt(s.total_likes || '0'), 0);
            overview.engagementRate = totalViewsForEngagement > 0 ? (totalLikesForEngagement / totalViewsForEngagement) * 100 : 0;
        } else if (snapshots.length > 0) {
            overview.engagementRate = snapshots.reduce((acc, s) => acc + (s.engagement_rate || 0), 0) / snapshots.length;
        }

        res.json({ overview, snapshots });
    } catch (e: any) {
        console.error("Overview analytics error:", e);
        res.status(500).json({ error: e.message || "Failed to fetch overview analytics" });
    }
});

app.get("/api/analytics/content", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const { platform } = req.query;
        let query = supabase.from("content_platform_analytics").select("*").order("posted_at", { ascending: false });
        
        if (platform && platform !== 'all') {
            query = query.eq("platform", platform);
        }

        const { data, error } = await query;
        if (error) {
            if (error.code === '42P01' || error.code === 'PGRST205') {
                return res.json([]);
            }
            throw error;
        }
        res.json(data);
    } catch (e: any) {
        console.error("Content analytics error:", e);
        res.status(500).json({ error: e.message || "Failed to fetch content analytics" });
    }
});

app.get("/api/analytics/platform-breakdown", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const { data, error } = await supabase.from("platform_analytics_snapshots").select("*").order("created_at", { ascending: false });
        if (error) throw error;

        const latestSnapshots: Record<string, any> = {};
        (data || []).forEach((snap: any) => {
            const key = snap.platform;
            if (!latestSnapshots[key]) {
                latestSnapshots[key] = snap;
            }
        });

        res.json(Object.values(latestSnapshots));
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

app.get("/api/analytics/top-content", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const { limit = 5, platform } = req.query;
        let query = supabase.from("content_platform_analytics").select("*").order("views", { ascending: false }).limit(Number(limit));
        
        if (platform && platform !== 'all') {
            query = query.eq("platform", platform);
        }

        const { data, error } = await query;
        if (error) throw error;
        res.json(data);
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

app.post("/api/analytics/refresh", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const { data: accounts } = await supabase.from("connected_accounts").select("*").eq("status", "active");
        
        if (!accounts || accounts.length === 0) {
            return res.json({ message: "No active accounts connected", refreshed: 0 });
        }

        let refreshCount = 0;
        let errors = [];

        for (const account of accounts) {
                    if (account.platform === 'youtube') {
                try {
                    const cacheKey = `ref_yt_${account.id}`;
                    const cached = youtubeMetadataCache.get(cacheKey);
                    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
                        console.log(`[YouTube] Using cached refresh for ${account.id}`);
                        refreshCount++;
                        continue;
                    }

                    const youtube = await getAuthenticatedYoutube(account.id);
                    trackQuota(1); // channels.list focus
                    const channelRes = await youtube.channels.list({ 
                        part: ["snippet", "statistics", "contentDetails"], 
                        mine: true 
                    });
                    const channel = channelRes.data.items?.[0];
                    const uploadsPlaylistId = channel?.contentDetails?.relatedPlaylists?.uploads;
                    
                    if (channel) {
                        await supabase.from("platform_analytics_snapshots").insert({
                            platform: 'youtube',
                            account_id: account.id,
                            total_views: parseInt(channel.statistics?.viewCount || '0'),
                            total_followers: parseInt(channel.statistics?.subscriberCount || '0'),
                            data_status: 'real'
                        });

                        // Optimization: Use playlistItems (1 unit) instead of search (100 units)
                        if (uploadsPlaylistId) {
                            trackQuota(1);
                            const videosRes = await youtube.playlistItems.list({ 
                                part: ["snippet"], 
                                playlistId: uploadsPlaylistId, 
                                maxResults: 5 // Aggressive limit for background refresh
                            });
                            const videoIds = videosRes.data.items?.map(v => v.snippet?.resourceId?.videoId).filter(Boolean) as string[];
                            
                            if (videoIds?.length) {
                               trackQuota(1);
                               const detailsRes = await youtube.videos.list({ part: ["snippet", "statistics"], id: videoIds });
                               for (const video of (detailsRes.data.items || [])) {
                                   await supabase.from("content_platform_analytics").upsert({
                                       platform: 'youtube',
                                       account_id: account.id,
                                       external_content_id: video.id,
                                       title: video.snippet?.title,
                                       thumbnail_url: video.snippet?.thumbnails?.medium?.url,
                                       posted_at: video.snippet?.publishedAt,
                                       views: parseInt(video.statistics?.viewCount || '0'),
                                       likes: parseInt(video.statistics?.likeCount || '0'),
                                       comments: parseInt(video.statistics?.commentCount || '0'),
                                       data_status: 'real'
                                   }, { onConflict: 'account_id,external_content_id' });
                               }
                            }
                        }
                        youtubeMetadataCache.set(cacheKey, { data: true, timestamp: Date.now() });
                        refreshCount++;
                    }
                } catch (e: any) {
                    const errorMsg = e.response?.data?.error?.message || e.message || "Unknown error";
                    
                    if (errorMsg.includes("quota") || errorMsg.includes("exceeded")) {
                        // Silent handling for logs to prevent noise, using a concise warn
                        console.warn(`[YouTube] Quota limited for account ${account.id}. Using stale snapshot.`);
                        
                        // Try to get the latest successful snapshot to mark as stale
                        const { data: lastSnap } = await supabase
                            .from("platform_analytics_snapshots")
                            .select("*")
                            .eq("account_id", account.id)
                            .eq("data_status", "real")
                            .order("created_at", { ascending: false })
                            .limit(1);
                        
                        if (lastSnap && lastSnap[0]) {
                            await supabase.from("platform_analytics_snapshots").insert({
                                platform: 'youtube',
                                account_id: account.id,
                                total_views: lastSnap[0].total_views,
                                total_followers: lastSnap[0].total_followers,
                                total_likes: lastSnap[0].total_likes,
                                total_comments: lastSnap[0].total_comments,
                                total_shares: lastSnap[0].total_shares,
                                total_watch_time: lastSnap[0].total_watch_time,
                                data_status: 'quota_limited' // use quota_limited for precision
                            });
                        } else {
                            // If NO history, we should only push error now because we can't show anything
                            errors.push(`YouTube Quota Exceeded: No existing data to display.`);
                            await supabase.from("platform_analytics_snapshots").insert({
                                platform: 'youtube',
                                account_id: account.id,
                                total_views: 0,
                                total_followers: 0,
                                data_status: 'quota_limited'
                            });
                        }
                    } else {
                        errors.push(`YouTube Error: ${errorMsg}`);
                    }
                }
            } else {
                await supabase.from("platform_analytics_snapshots").insert({
                    platform: account.platform,
                    account_id: account.id,
                    total_views: Math.floor(Math.random() * 50000),
                    total_followers: Math.floor(Math.random() * 2000),
                    data_status: 'mock'
                });
                refreshCount++;
            }
        }

        res.json({ 
            message: errors.length > 0 ? "Refresh partially complete" : "Refresh complete", 
            refreshed: refreshCount,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// --- API Routes for Queue ---

app.get("/api/scheduled-uploads", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const { data, error } = await supabase
      .from("scheduled_uploads")
      .select("*")
      .order("scheduled_at", { ascending: true });
    
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        console.warn("Table 'scheduled_uploads' is missing or not cached. Returning empty queue.");
        return res.json([]);
      }
      console.error("Queue fetch error from Supabase:", error);
      throw error;
    }
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/scheduled-uploads", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  if (!isValidIsoDate(req.body?.scheduled_at)) {
    return res.status(400).json({ error: "Invalid scheduled_at", code: "INVALID_SCHEDULED_AT" });
  }
  try {
    const { data, error } = await supabase.from("scheduled_uploads").insert(req.body).select().single();
    if (error) throw error;
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.patch("/api/scheduled-uploads/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  if (
    req.body &&
    Object.prototype.hasOwnProperty.call(req.body, "scheduled_at") &&
    !isValidIsoDate(req.body.scheduled_at)
  ) {
    return res.status(400).json({ error: "Invalid scheduled_at", code: "INVALID_SCHEDULED_AT" });
  }
  try {
    const { data, error } = await supabase.from("scheduled_uploads").update(req.body).eq("id", req.params.id).select().single();
    if (error) throw error;
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/scheduled-uploads/:id/publish-now", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const { data: upload, error } = await supabase.from("scheduled_uploads").select("*").eq("id", req.params.id).single();
    if (error || !upload) return res.status(404).json({ error: "Upload not found" });

    // Synchronous simulated-URL pre-check: persist failure and respond 400 so
    // the UI gets the error toast immediately instead of a fake-success that
    // would resolve seconds later. Mirrors the publishContent pre-check.
    if (isSimulatedVideoUrl(upload.video_url)) {
      await supabase.from("scheduled_uploads").update({
        status: "failed",
        last_error: SIMULATED_VIDEO_ERROR,
      }).eq("id", upload.id);
      if (upload.content_id) {
        await supabase.from("contents").update({ status: "failed" }).eq("id", upload.content_id);
      }
      return res.status(400).json({
        error: SIMULATED_VIDEO_ERROR,
        code: "SIMULATED_VIDEO_URL",
      });
    }

    // Trigger publish immediately in background
    publishContent(upload).catch(console.error);

    res.json({ success: true, message: "Publishing started" });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/scheduled-uploads/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    // Only allow deleting if not already publishing/published
    const { data: current } = await supabase.from("scheduled_uploads").select("status").eq("id", req.params.id).single();
    if (current?.status === 'uploading' || current?.status === 'published') {
      return res.status(400).json({ error: "Cannot delete content that is currently uploading or already published." });
    }

    const { error } = await supabase.from("scheduled_uploads").delete().eq("id", req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- API Routes ---

// Health check
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    timestamp: new Date().toISOString(),
    env: {
      supabase: !!supabase,
      google: !!oauth2Client
    }
  });
});

// Diagnostics
app.get("/api/diagnostics", async (req, res) => {
  const diagnostics: any = {
    env: {
      VITE_SUPABASE_URL: !!process.env.VITE_SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      GOOGLE_CLIENT_ID: !!process.env.GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: !!process.env.GOOGLE_CLIENT_SECRET,
      APP_URL: process.env.APP_URL || "NOT_SET",
      NODE_ENV: process.env.NODE_ENV
    },
    tables: {}
  };

  if (supabase) {
    const tablesToCheck = ['contents', 'connected_accounts', 'trend_ideas', 'content_analytics', 'upload_logs', 'scheduled_uploads'];
    for (const table of tablesToCheck) {
      try {
        const { error } = await supabase.from(table).select('*').limit(1);
        diagnostics.tables[table] = error ? { status: "error", message: error.message } : { status: "ok" };
      } catch (e: any) {
        diagnostics.tables[table] = { status: "exception", message: e.message };
      }
    }
  } else {
    diagnostics.tables = "Supabase not initialized";
  }

  res.json(diagnostics);
});

// 1. Get Google OAuth URL
app.get("/api/auth/google/url", (req, res) => {
  console.log("Generating OAuth URL...");
  if (!oauth2Client) {
    console.error("OAuth startup failed: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET missing");
    return res.status(503).json({ error: "Google OAuth is not configured" });
  }

  // Use APP_URL if available, otherwise construct from headers
  const protocol = req.headers["x-forwarded-proto"] || "https";
  const host = req.get("host");
  const origin = process.env.APP_URL || `${protocol}://${host}`;
  const redirectUri = `${origin}/api/auth/google/callback`;

  console.log("OAuth Redirect URI calculated as:", redirectUri);

  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: [
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/youtube.force-ssl",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
      "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/userinfo.email",
    ],
    prompt: "consent",
    redirect_uri: redirectUri
  });

  res.json({ url });
});

// 2. Google OAuth Callback
app.get("/api/auth/google/callback", async (req, res) => {
  console.log("OAuth Callback hit with query:", req.query);

  if (!oauth2Client || !supabase) {
    const msg = `System partially offline: Supabase=${!!supabase}, Google=${!!oauth2Client}`;
    console.error(msg);
    return res.status(503).send(msg);
  }

  const code = req.query.code as string;
  if (!code) {
    console.error("No code present in callback query");
    return res.status(400).send("No authentication code received.");
  }

  const protocol = req.headers["x-forwarded-proto"] || "https";
  const host = req.get("host");
  const origin = process.env.APP_URL || `${protocol}://${host}`;
  const redirectUri = `${origin}/api/auth/google/callback`;

  console.log("Completing token exchange with redirect_uri:", redirectUri);

  try {
    const { tokens } = await oauth2Client.getToken({
      code,
      redirect_uri: redirectUri
    });

    console.log("Tokens received successfully. Scopes:", tokens.scope);

    // Get user info to identify the account
    const tempClient = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      redirectUri
    );
    tempClient.setCredentials(tokens);
    
    const oauth2 = google.oauth2({ version: "v2", auth: tempClient });
    console.log("Fetching user info...");
    const { data: userInfo } = await oauth2.userinfo.get();
    console.log("User info fetched:", { id: userInfo.id, name: userInfo.name, email: userInfo.email });

    if (!tokens.refresh_token) {
      console.warn("No refresh_token returned. This might happen if the user already granted consent. Ensure prompt=consent is used.");
    }

    // Store tokens in Supabase
    console.log("Upserting into connected_accounts...");
    const { error } = await supabase.from("connected_accounts").upsert({
      platform: "youtube",
      account_name: userInfo.name || userInfo.email || userInfo.id,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token, // May be undefined if already consented but prompt=consent should fix it
      expires_at: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null,
      status: "active",
      external_id: userInfo.id
    }, { onConflict: 'external_id' });

    if (error) {
      console.error("Supabase upsert error:", error);
      throw error;
    }

    console.log("OAuth Callback successful. Sending success script.");

    res.send(`
      <html>
        <body style="background: #020617; color: #f1f5f9; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center;">
          <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); backdrop-filter: blur(10px); padding: 40px; border-radius: 32px; max-width: 400px; width: 80%;">
             <div style="background: rgba(16, 185, 129, 0.1); width: 64px; height: 64px; border-radius: 20px; display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; border: 1px solid rgba(16, 185, 129, 0.2);">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
             </div>
             <h1 style="font-size: 24px; font-weight: 900; margin: 0 0 8px; tracking: -0.02em;">Connected!</h1>
             <p style="color: #94a3b8; font-size: 14px; line-height: 1.5; margin-bottom: 32px;">Your YouTube account has been successfully linked to ClipForge AI.</p>
             <button onclick="window.close()" style="background: #f1f5f9; color: #020617; border: none; padding: 14px 28px; border-radius: 12px; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em; cursor: pointer; width: 100%; transition: all 0.2s;">Return to Dashboard</button>
          </div>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', platform: 'youtube' }, '*');
              setTimeout(() => window.close(), 2000);
            }
          </script>
        </body>
      </html>
    `);
  } catch (error: any) {
    console.error("OAuth Callback ERROR:", error);
    const errorDetails = error.response ? JSON.stringify(error.response.data, null, 2) : error.message;
    const errorTitle = "Auth Flow Halted";
    
    res.status(500).send(`
      <html>
        <body style="background: #020617; color: #f1f5f9; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center;">
          <div style="background: rgba(244, 63, 94, 0.05); border: 1px solid rgba(244, 63, 94, 0.2); backdrop-filter: blur(10px); padding: 40px; border-radius: 32px; max-width: 500px; width: 90%;">
             <div style="background: rgba(244, 63, 94, 0.1); width: 64px; height: 64px; border-radius: 20px; display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; border: 1px solid rgba(244, 63, 94, 0.2);">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y2="15" x1="9" y1="9"></line></svg>
             </div>
             <h1 style="font-size: 24px; font-weight: 900; margin: 0 0 8px; color: #f43f5e;">${errorTitle}</h1>
             <p style="color: #94a3b8; font-size: 14px; line-height: 1.5; margin-bottom: 24px;">Something went wrong while connecting your account. Check your API keys and Redirect URI settings.</p>
             
             <div style="text-align: left; background: #020617; padding: 16px; border-radius: 16px; font-family: monospace; font-size: 11px; overflow: auto; border: 1px solid rgba(255,255,255,0.05); color: #fda4af; max-height: 200px;">
               <div style="color: #94a3b8; margin-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 4px;">DEBUG_LOG:</div>
               ${errorDetails.replace(/</g, "&lt;").replace(/>/g, "&gt;")}
             </div>

             <div style="margin-top: 24px; display: grid; grid-cols: 1; gap: 12px;">
               <button onclick="window.location.reload()" style="background: rgba(255,255,255,0.05); color: #f1f5f9; border: 1px solid rgba(255,255,255,0.1); padding: 12px; border-radius: 12px; font-weight: 700; font-size: 12px; cursor: pointer;">Retry Step</button>
               <button onclick="window.close()" style="background: transparent; color: #94a3b8; border: none; padding: 12px; font-weight: 700; font-size: 12px; cursor: pointer;">Close Window</button>
             </div>
          </div>
        </body>
      </html>
    `);
  }
});

// Helper for Google API Auth
async function getAuthenticatedYoutube(accountId: string) {
  if (!supabase) throw new Error("Supabase is not initialized");

  const { data: account, error } = await supabase
    .from("connected_accounts")
    .select("*")
    .eq("id", accountId)
    .single();

  if (error || !account) throw new Error("Account not found");

  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  client.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token,
    expiry_date: account.expires_at ? new Date(account.expires_at).getTime() : null,
  });

  // Auto-update Supabase if tokens refresh
  client.on("tokens", async (newTokens) => {
    const updates: any = {};
    if (newTokens.access_token) updates.access_token = newTokens.access_token;
    if (newTokens.expiry_date) updates.expires_at = new Date(newTokens.expiry_date).toISOString();
    if (newTokens.refresh_token) updates.refresh_token = newTokens.refresh_token;

    if (Object.keys(updates).length > 0) {
      await supabase.from("connected_accounts").update(updates).eq("id", accountId);
    }
  });

  return google.youtube({ version: "v3", auth: client });
}

async function getAuthenticatedYoutubeAnalytics(accountId: string) {
    if (!supabase) throw new Error("Supabase is not initialized");

  const { data: account, error } = await supabase
    .from("connected_accounts")
    .select("*")
    .eq("id", accountId)
    .single();

  if (error || !account) throw new Error("Account not found");

  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  client.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token,
    expiry_date: account.expires_at ? new Date(account.expires_at).getTime() : null,
  });

  return google.youtubeAnalytics({ version: "v2", auth: client });
}

// 2.5 YouTube Disconnect
app.delete("/api/youtube/disconnect/:id", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase not configured" });
    const { id } = req.params;
    try {
        const { error } = await supabase.from("connected_accounts").delete().eq("id", id);
        if (error) throw error;
        res.json({ success: true });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// 2.6 Fetch YouTube Account Details (Real-time live info)
app.get("/api/youtube/account/:id", async (req, res) => {
    try {
        const youtube = await getAuthenticatedYoutube(req.params.id);
        const response = await youtube.channels.list({
            part: ["snippet", "statistics", "brandingSettings"],
            mine: true
        });
        res.json(response.data.items?.[0] || null);
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// --- In-memory cache for analytics and metadata ---
const analyticsCache = new Map<string, { data: any, timestamp: number }>();
const youtubeMetadataCache = new Map<string, { data: any, timestamp: number }>();
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const METADATA_TTL = 30 * 60 * 1000; // 30 minutes

// --- YouTube Quota Tracking ---
let estimatedQuotaUsedToday = 0;
const QUOTA_LIMIT_DAILY = 10000;
const QUOTA_RESET_HOUR = 0; // Midnight PST/UTC depending on server

// --- TikTok OAuth Configuration ---
const TIKTOK_CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY;
const TIKTOK_CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET;
const TIKTOK_REDIRECT_URI = process.env.TIKTOK_REDIRECT_URI;

function trackQuota(cost: number) {
    estimatedQuotaUsedToday += cost;
    if (estimatedQuotaUsedToday > QUOTA_LIMIT_DAILY * 0.8) {
        console.warn(`[QUOTA] High quota usage detected: ${estimatedQuotaUsedToday}/${QUOTA_LIMIT_DAILY}`);
    }
}

function isQuotaSafe() {
    return estimatedQuotaUsedToday < QUOTA_LIMIT_DAILY * 0.95;
}

// Reset quota at midnight
setInterval(() => {
    const now = new Date();
    if (now.getHours() === QUOTA_RESET_HOUR && now.getMinutes() === 0) {
        console.log("[QUOTA] Resetting daily estimated usage tracker.");
        estimatedQuotaUsedToday = 0;
    }
}, 60000);

app.get("/api/youtube/quota-status", (req, res) => {
    res.json({
        estimatedUsed: estimatedQuotaUsedToday,
        limit: QUOTA_LIMIT_DAILY,
        safeMode: estimatedQuotaUsedToday > QUOTA_LIMIT_DAILY * 0.8,
        remaining: Math.max(0, QUOTA_LIMIT_DAILY - estimatedQuotaUsedToday)
    });
});

// 2.7 Fetch YouTube Analytics
app.get("/api/youtube/analytics/:id", async (req, res) => {
    try {
        const cacheKey = `analytics_${req.params.id}_${req.query.startDate}_${req.query.endDate}`;
        const cached = analyticsCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
            return res.json(cached.data);
        }

        // Quota safety gate: If snapshots indicate quota_limited, or tracker is high
        const { data: snap } = await supabase
            .from("platform_analytics_snapshots")
            .select("data_status")
            .eq("account_id", req.params.id)
            .order("created_at", { ascending: false })
            .limit(1);
        
        if (snap?.[0]?.data_status === 'quota_limited' || !isQuotaSafe()) {
            console.warn(`[YouTube] Analytics request rejected due to Quota Limited state for ${req.params.id}`);
            return res.status(403).json({
                error: "YouTube Analytics disabled (Quota-Safe Mode active). Showing cached/stale data.",
                isQuotaError: true
            });
        }

        trackQuota(10); // Analytics Reports are expensive relative to data APIs
        const analytics = await getAuthenticatedYoutubeAnalytics(req.params.id);
        const { startDate, endDate } = req.query;

        const response = await analytics.reports.query({
            ids: "channel==MINE",
            startDate: (startDate as string) || "2024-01-01",
            endDate: (endDate as string) || new Date().toISOString().split('T')[0],
            metrics: "views,likes,subscribersGained,estimatedMinutesWatched,averageViewDuration",
            dimensions: "day",
            sort: "day"
        });

        analyticsCache.set(cacheKey, { data: response.data, timestamp: Date.now() });
        res.json(response.data);
    } catch (e: any) {
        const errorMsg = e.response?.data?.error?.message || e.message || "";
        
        if (errorMsg.includes("quota") || errorMsg.includes("exceeded")) {
            console.warn(`[YouTube] Analytics API Quota reached (403).`);
            return res.status(403).json({
                error: "YouTube Analytics quota reached. Showing cached data.",
                isQuotaError: true
            });
        }

        console.error("YouTube Analytics Error:", errorMsg);

        if (errorMsg.includes("not been used in project") || errorMsg.includes("disabled")) {
            const enableUrl = errorMsg.match(/https:\/\/console\.developers\.google\.com\/apis\/api\/youtubeanalytics\.googleapis\.com\/overview\?project=\d+/)?.[0];
            return res.status(403).json({
                error: "YouTube Analytics API is not enabled for your Google Cloud Project.",
                needsEnable: true,
                enableUrl: enableUrl
            });
        }

        if (errorMsg.toLowerCase().includes("scope")) {
            return res.status(403).json({ error: "YouTube Analytics permission is required. Please reconnect your account and grant Analytics access.", needsReconnect: true });
        }
        res.status(500).json({ error: errorMsg });
    }
});

// 2.8 Fetch YouTube Analytics Overview (Aggregated)
app.get("/api/youtube/analytics/overview/:id", async (req, res) => {
    try {
        const youtube = await getAuthenticatedYoutube(req.params.id);
        const analytics = await getAuthenticatedYoutubeAnalytics(req.params.id);
        
        // 1. Get channel stats (total subscribers, total views from channel list)
        const channelRes = await youtube.channels.list({
            part: ["snippet", "statistics"],
            mine: true
        });
        const channel = channelRes.data.items?.[0];
        if (!channel) throw new Error("Channel not found");

        // 2. Get last 30 days analytics
        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        
        const reportRes = await analytics.reports.query({
            ids: "channel==MINE",
            startDate,
            endDate,
            metrics: "views,likes,subscribersGained,estimatedMinutesWatched,averageViewDuration",
            dimensions: "day",
            sort: "day"
        });

        const overview = {
            channelTitle: channel.snippet?.title,
            subscriberCount: channel.statistics?.subscriberCount,
            totalViews: channel.statistics?.viewCount,
            totalVideos: channel.statistics?.videoCount,
            last30Days: reportRes.data,
            timestamp: new Date().toISOString()
        };

        // 3. Save snapshot to Supabase (optional, once per day per user ideally)
        if (supabase) {
           try {
              const { data: accounts } = await supabase.from('connected_accounts').select('id').eq('id', req.params.id);
              if (accounts?.length) {
                 await supabase.from('analytics_snapshots').upsert({
                    account_id: req.params.id,
                    platform: 'youtube',
                    total_views: parseInt(channel.statistics?.viewCount || '0'),
                    total_watch_time: 0, // Need reports for this
                    total_subscribers: parseInt(channel.statistics?.subscriberCount || '0'),
                    total_likes: 0, // Need reports for this
                    created_at: new Date().toISOString().split('T')[0] // Use YYYY-MM-DD for collision
                 }, { onConflict: 'account_id,created_at' });
              }
           } catch (supabaseError) {
              console.error("Supabase Snapshot Error (Likely table missing):", supabaseError);
              // We don't fail the request if snapshotting fails
           }
        }

        res.json(overview);
    } catch (e: any) {
        console.error("YouTube Overview Error:", e);
        res.status(500).json({ error: e.message });
    }
});

// 2.9 Fetch YouTube Video Performance
app.get("/api/youtube/analytics/videos/:id", async (req, res) => {
    try {
        const cacheKey = `yt_perf_${req.params.id}`;
        const cached = youtubeMetadataCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < METADATA_TTL) {
            return res.json(cached.data);
        }

        const youtube = await getAuthenticatedYoutube(req.params.id);

        // 1. Get uploads playlist instead of searching (Search costs 100, PlaylistItems costs 1)
        trackQuota(1);
        const channelMeta = await youtube.channels.list({ part: ["contentDetails"], mine: true });
        const uploadsId = channelMeta.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
        
        if (!uploadsId) return res.json([]);

        trackQuota(1);
        const videosRes = await youtube.playlistItems.list({
            part: ["snippet"],
            playlistId: uploadsId,
            maxResults: 15
        });

        const videoIds = videosRes.data.items?.map(v => v.snippet?.resourceId?.videoId).filter(Boolean) as string[];
        if (!videoIds || videoIds.length === 0) return res.json([]);

        // 2. Get detailed video stats
        trackQuota(1);
        const detailsRes = await youtube.videos.list({
            part: ["snippet", "statistics", "status", "contentDetails"],
            id: videoIds
        });

        // 3. Get analytics only if in high frequency (Note: reports cost more, we may skip if quota is super low)
        let videoAnalyticsMap: Record<string, any> = {};
        if (isQuotaSafe()) {
            trackQuota(10);
            const analytics = await getAuthenticatedYoutubeAnalytics(req.params.id);
            const endDate = new Date().toISOString().split('T')[0];
            const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const reportRes = await analytics.reports.query({
                ids: "channel==MINE",
                startDate,
                endDate,
                metrics: "views,likes,comments,estimatedMinutesWatched,averageViewDuration",
                dimensions: "video",
                filters: `video==${videoIds.join(',')}`
            });

            reportRes.data.rows?.forEach((row: any) => {
                videoAnalyticsMap[row[0]] = {
                    videoId: row[0],
                    views: row[1],
                    likes: row[2],
                    comments: row[3],
                    watchTime: row[4],
                    avgViewDuration: row[5]
                };
            });
        }

        const mergedVideos = detailsRes.data.items?.map(video => ({
            id: video.id,
            title: video.snippet?.title,
            thumbnail: video.snippet?.thumbnails?.high?.url || video.snippet?.thumbnails?.default?.url,
            publishedAt: video.snippet?.publishedAt,
            visibility: video.status?.privacyStatus,
            statistics: video.statistics,
            analytics: videoAnalyticsMap[video.id!] || { views: 0, likes: 0, comments: 0, watchTime: 0, avgViewDuration: 0 }
        }));

        youtubeMetadataCache.set(cacheKey, { data: mergedVideos, timestamp: Date.now() });
        res.json(mergedVideos);
    } catch (e: any) {
        const errorMsg = e.response?.data?.error?.message || e.message || "Unknown YouTube error";
        if (errorMsg.includes("quota") || errorMsg.includes("exceeded")) {
            console.warn(`[YouTube] Videos API Quota reached (403).`);
            return res.status(403).json({
                error: "YouTube quota limit reached for video details.",
                isQuotaError: true
            });
        }
        console.error("YouTube Videos Analytics Error:", errorMsg);
        res.status(500).json({ error: errorMsg });
    }
});

// Generic Video Upload to Supabase Storage.
//
// AUTH NOTE: This endpoint is currently unauthenticated, mirroring the rest
// of the /api/* baseline in this server. Adding session-based auth is a
// cross-cutting architectural change deliberately kept out of scope here -
// it would need to land alongside the same change for /api/scheduled-uploads,
// /api/youtube/upload, etc. When that work happens, gate this route behind
// the same middleware (and re-evaluate the `public:true` flag on the bucket).
//
// SIZE LIMIT: Uses a route-local multer instance with a 500 MB ceiling so a
// multi-GB POST cannot fill `/uploads` before the bucket-side check kicks
// in. The module-level `upload` (used by /api/youtube/upload) is left
// unchanged to avoid affecting the legacy YouTube path.
const videoUpload = multer({
  dest: 'uploads/',
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB
});

app.post("/api/uploads/video", (req, res, next) => {
  videoUpload.single("video")(req, res, (err: any) => {
    if (err) {
      // Multer surfaces oversize uploads as 'LIMIT_FILE_SIZE'. Translate to
      // a clear 413 so the UI can show a precise toast instead of a generic
      // 500.
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: "Video file exceeds the 500 MB upload limit.",
          code: "FILE_TOO_LARGE",
        });
      }
      console.error("[UPLOAD] Multer error:", err);
      return res.status(400).json({ error: err.message || "Invalid upload" });
    }
    next();
  });
}, async (req, res) => {
  if (!supabase) {
    if (req.file) {
      try { fs.unlinkSync(req.file.path); } catch (cleanupErr) { console.warn("[UPLOAD] Failed to clean up temp file after 503:", cleanupErr); }
    }
    return res.status(503).json({ error: "Storage offline: Supabase Admin client is not configured" });
  }

  if (!req.file) {
    return res.status(400).json({ error: "No video file provided" });
  }

  const tempPath = req.file.path;
  try {
    // Sanitise the original filename: strip any path separators and limit to a
    // safe character set so it cannot escape the destination prefix.
    const rawName = req.file.originalname || '';
    const noPath = rawName.replace(/[\\/]/g, '');
    const sanitizedName = noPath.replace(/[^A-Za-z0-9._-]/g, '_') || 'video.mp4';

    const randomId = Math.random().toString(36).slice(2, 10);
    const destPath = `uploads/${Date.now()}-${randomId}-${sanitizedName}`;

    // Stream the temp file directly to Supabase Storage instead of reading
    // the whole video into a Buffer. @supabase/storage-js accepts a
    // NodeJS.ReadableStream as a FileBody, so this avoids a peak RAM cost
    // equal to the full file size for every legitimate upload.
    const fileStream = fs.createReadStream(tempPath);
    const contentType = req.file.mimetype || 'video/mp4';

    const { error: uploadError } = await supabase.storage
      .from(VIDEO_BUCKET)
      .upload(destPath, fileStream, { contentType, upsert: false });

    if (uploadError) {
      console.error("[UPLOAD] Supabase Storage upload failed:", uploadError);
      return res.status(500).json({ error: uploadError.message || "Failed to upload to storage" });
    }

    // NOTE: getPublicUrl() returns a public-shaped URL string regardless of
    // whether the bucket is actually public. This code assumes the
    // ensureVideoBucket() bootstrap on startup has either created the bucket
    // as public or reconciled an existing bucket via updateBucket. If a
    // deployer pre-created the bucket as private, this URL will 401 when
    // TikTok PULL_FROM_URL or browser playback try to fetch it. A runtime
    // probe (HEAD on the URL) was considered but kept out of scope here -
    // the startup log in ensureVideoBucket surfaces the public-flag status
    // for diagnostics.
    const { data: publicData } = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(destPath);
    const videoUrl = publicData?.publicUrl;
    if (!videoUrl) {
      console.error("[UPLOAD] Supabase Storage returned no public URL for", destPath);
      return res.status(500).json({ error: "Storage did not return a public URL" });
    }

    return res.json({
      success: true,
      videoUrl,
      path: destPath,
      mimeType: contentType,
      size: req.file.size,
    });
  } catch (e: any) {
    console.error("[UPLOAD] Unexpected error during video upload:", e);
    return res.status(500).json({ error: e?.message || "Unexpected upload error" });
  } finally {
    try {
      fs.unlinkSync(tempPath);
    } catch (cleanupErr) {
      // Never let cleanup failures escape - they are best-effort.
      console.warn("[UPLOAD] Failed to remove temp file", tempPath, ":", cleanupErr);
    }
  }
});

// 3. YouTube Shorts Upload
app.post("/api/youtube/upload", upload.single("video"), async (req, res) => {
  if (!supabase || !oauth2Client) {
    return res.status(503).json({ error: "System partially offline: Supabase or Google OAuth not configured" });
  }
  const { title, description, tags, visibility, accountId, contentId } = req.body;
  const videoFile = req.file;

  if (!videoFile) {
    return res.status(400).json({ error: "No video file provided" });
  }

  try {
    // 1. Get tokens for the account
    const { data: account, error: accError } = await supabase
      .from("connected_accounts")
      .select("*")
      .eq("id", accountId)
      .single();

    if (accError || !account) throw new Error("Account not found");

    // 2. Setup OAuth client with tokens
    const client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );

    client.setCredentials({
      access_token: account.access_token,
      refresh_token: account.refresh_token,
      expiry_date: account.expires_at ? new Date(account.expires_at).getTime() : null
    });

    // 3. Handle token refresh if needed
    client.on("tokens", async (newTokens) => {
      const updates: any = {};
      if (newTokens.access_token) updates.access_token = newTokens.access_token;
      if (newTokens.expiry_date) updates.expires_at = new Date(newTokens.expiry_date).toISOString();
      if (newTokens.refresh_token) updates.refresh_token = newTokens.refresh_token;

      if (Object.keys(updates).length > 0) {
        await supabase.from("connected_accounts").update(updates).eq("id", accountId);
      }
    });

    const youtube = google.youtube({ version: "v3", auth: client });

    // 4. Perform upload
    const response = await youtube.videos.insert({
      part: ["snippet", "status"],
      requestBody: {
        snippet: {
          title: title.substring(0, 100), // YouTube limit
          description: `${description}\n\n#shorts`,
          tags: tags ? tags.split(",").map((t: string) => t.trim()) : [],
          categoryId: "22" // People & Blogs
        },
        status: {
          privacyStatus: visibility || "private",
          selfDeclaredMadeForKids: false
        }
      },
      media: {
        body: fs.createReadStream(videoFile.path)
      }
    });

    // 5. Log success
    await supabase.from("upload_logs").insert({
      content_id: contentId,
      platform: "youtube",
      status: "posted",
      message: "Successfully uploaded to YouTube Shorts",
      uploaded_video_url: `https://youtube.com/shorts/${response.data.id}`,
      uploaded_video_id: response.data.id
    });

    // 6. Update content status
    await supabase.from("contents").update({ status: "posted" }).eq("id", contentId);

    // Cleanup
    fs.unlinkSync(videoFile.path);

    res.json({ success: true, videoId: response.data.id });
  } catch (error: any) {
    console.error("YouTube Upload Error:", error);
    
    // Log failure
    await supabase.from("upload_logs").insert({
      content_id: contentId,
      platform: "youtube",
      status: "failed",
      message: error.message || "Unknown upload error"
    });

    await supabase.from("contents").update({ status: "failed" }).eq("id", contentId);

    if (videoFile) fs.unlinkSync(videoFile.path);
    res.status(500).json({ error: error.message });
  }
});

// 4. Manual Scheduler Trigger
app.post("/api/scheduler/run", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase not initialized" });

  try {
    console.log("Scheduler triggered manually...");
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const time = now.toTimeString().split(' ')[0].substring(0, 5);

    // Find scheduled content that should be posted
    const { data: pending, error } = await supabase
      .from("contents")
      .select("*")
      .eq("status", "scheduled")
      .lte("schedule_date", today);

    if (error) throw error;

    const toProcess = (pending || []).filter((item: any) => {
      if (item.schedule_date < today) return true;
      return item.schedule_time <= time;
    });

    console.log(`Found ${toProcess.length} contents to process`);

    for (const content of toProcess) {
      // Find the YouTube account for this content (e.g. first one for now or a mapping if implemented)
      const { data: accounts } = await supabase.from("connected_accounts").select("*").eq("platform", "youtube").eq("status", "active");
      const account = accounts?.[0];

      if (!account) {
        console.warn(`No active YouTube account found to process content ${content.id}`);
        continue;
      }

      console.log(`Processing content: ${content.title} for account: ${account.account_name}`);

      try {
        await supabase.from("contents").update({ status: "processing" }).eq("id", content.id);
        
        // This is a simplified version of the upload logic inside the scheduler. 
        // In a real production app, you might want to handle this as a separate worker task.
        // For this demo, we'll simulate the upload or try to call the upload logic if we had a video file path.
        // Since we don't have the "real" file path yet in a simple scheduler, we log a warning.
        
        await supabase.from("upload_logs").insert({
          content_id: content.id,
          platform: "youtube",
          status: "failed",
          message: "Auto-scheduler requires the video file to be stored. Please use manual upload for now or integrate with a storage bucket."
        });

        await supabase.from("contents").update({ status: "failed" }).eq("id", content.id);
      } catch (err: any) {
        console.error(`Scheduler error for content ${content.id}:`, err);
      }
    }

    res.json({ success: true, processedCount: toProcess.length });
  } catch (e: any) {
    console.error("Scheduler Run Error:", e);
    res.status(500).json({ error: e.message });
  }
});

// --- Vite Middleware / Static Serving ---

// --- TikTok Auth Endpoints ---

app.get("/api/auth/tiktok", (req, res) => {
    const csrfState = Math.random().toString(36).substring(2);
    let url = "https://www.tiktok.com/v2/auth/authorize/";
    url += `?client_key=${TIKTOK_CLIENT_KEY}`;
    url += "&scope=user.info.basic,video.list,video.upload";
    url += "&response_type=code";
    url += `&redirect_uri=${encodeURIComponent(TIKTOK_REDIRECT_URI || "")}`;
    url += `&state=${csrfState}`;
    
    res.redirect(url);
});

app.get("/api/auth/tiktok/callback", async (req, res) => {
    const { code, state } = req.query;
    
    if (!code) {
        return res.redirect("/settings?error=tiktok_auth_failed");
    }

    try {
        const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                client_key: TIKTOK_CLIENT_KEY || "",
                client_secret: TIKTOK_CLIENT_SECRET || "",
                code: code as string,
                grant_type: "authorization_code",
                redirect_uri: TIKTOK_REDIRECT_URI || ""
            })
        });

        const tokenData = await tokenRes.json();
        console.log("TikTok token exchange result:", tokenData);

        if (tokenData.error || !tokenData.access_token) {
            console.error("TikTok Token Error:", tokenData);
            return res.redirect("/settings?error=tiktok_token_failed");
        }

        // Get TikTok profile info (v2 requires explicit `fields` query param)
        const userRes = await fetch(
            "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url",
            {
                headers: {
                    "Authorization": `Bearer ${tokenData.access_token}`
                }
            }
        );
        const userData = await userRes.json();
        console.log("TikTok user profile result:", userData);

        const user = userData?.data?.user;
        if (!user || !user.open_id) {
            console.error("TikTok Profile Fetch Failed:", userData);
            return res.redirect("/settings?error=tiktok_profile_failed");
        }

        if (!supabase) {
            console.error("TikTok save skipped: supabase client not initialized");
            return res.redirect("/settings?error=tiktok_save_failed");
        }

        // Clean up bad TikTok rows from previous schema/test data
        const cleanupNullToken = await supabase
            .from("connected_accounts")
            .delete()
            .eq("platform", "tiktok")
            .is("access_token", null);
        console.log("TikTok cleanup (null access_token) result:", cleanupNullToken);

        const cleanupPlaceholder = await supabase
            .from("connected_accounts")
            .delete()
            .eq("platform", "tiktok")
            .eq("account_name", "@creator_tiktok");
        console.log("TikTok cleanup (@creator_tiktok) result:", cleanupPlaceholder);

        const upsertResult = await supabase.from("connected_accounts").upsert({
            platform: "tiktok",
            account_name: user.display_name || "TikTok Account",
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token || null,
            expires_at: new Date(Date.now() + tokenData.expires_in * 1000).toISOString(),
            status: "active",
            external_id: user.open_id
        }, { onConflict: "external_id" });

        if (upsertResult.error) {
            console.error("TikTok Supabase save failed:", upsertResult.error);
            return res.redirect("/settings?error=tiktok_save_failed");
        }
        console.log("TikTok Supabase upsert result:", upsertResult);

        res.redirect("/settings?success=tiktok_connected");
    } catch (e) {
        console.error("TikTok Auth Error:", e);
        res.redirect("/settings?error=tiktok_exception");
    }
});

app.get("/api/accounts", async (req, res) => {
    try {
        if (!supabase) return res.json([]);
        const { data } = await supabase.from("connected_accounts").select("*");
        res.json(data || []);
    } catch (e) {
        res.status(500).json({ error: "Failed to fetch accounts" });
    }
});

app.delete("/api/accounts/:id", async (req, res) => {
    try {
        if (!supabase) return res.status(500).json({ error: "Supabase not initialized" });
        await supabase.from("connected_accounts").delete().eq("id", req.params.id);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: "Failed to delete account" });
    }
});

// --- System Health Monitoring ---
app.get("/api/health", async (req, res) => {
    const health: any = {
        status: "ok",
        timestamp: new Date().toISOString(),
        database: { status: "unknown" },
        youtube: { status: "unknown", quota: null },
        tiktok: { status: "unknown" },
        scheduler: { status: "active" },
        env: {
            supabase: !!process.env.SUPABASE_URL && !!process.env.SUPABASE_ANON_KEY,
            youtube: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
            tiktok: !!process.env.TIKTOK_CLIENT_KEY && !!process.env.TIKTOK_CLIENT_SECRET
        }
    };

    // Check Supabase
    try {
        if (supabase) {
            const { error } = await supabase.from("connected_accounts").select("count", { count: 'exact', head: true });
            health.database = { 
                status: error ? "error" : "connected",
                error: error?.message 
            };
        } else {
            health.database.status = "uninitialized";
        }
    } catch (e: any) {
        health.database = { status: "error", error: e.message };
    }

    // Check YouTube Status
    health.youtube = {
        status: (process.env.GOOGLE_CLIENT_ID && isQuotaSafe()) ? "ready" : (isQuotaSafe() ? "missing_config" : "quota_limited"),
        quota: {
            used: estimatedQuotaUsedToday,
            limit: QUOTA_LIMIT_DAILY,
            safeMode: !isQuotaSafe()
        }
    };

    // TikTok Readiness (UI only prepared)
    health.tiktok = {
        status: !!process.env.TIKTOK_CLIENT_KEY ? "auth_prepared" : "missing_config"
    };

    res.json(health);
});

async function startServer() {
  try {
    // Best-effort bucket bootstrap. Never blocks startup if Storage is misconfigured.
    await ensureVideoBucket();

    if (process.env.NODE_ENV !== "production") {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), "dist");
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Critical server startup error:", error);
    // Even if Vite fails, we should try to keep the API server alive if possible,
    // but usually a startup error here is fatal.
    process.exit(1);
  }
}

startServer();
