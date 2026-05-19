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
import { classifyPublishError } from "./src/lib/classifyPublishError";

dotenv.config();

const app = express();
const PORT = 3000;
const upload = multer({ dest: 'uploads/' });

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

/**
 * Detects simulated/mock video URLs produced by the in-app storage service
 * (see src/services/storageService.ts). These URLs look like:
 *   https://assets.clipforge.ai/v/<id>.<ext>
 *
 * They are placeholders only — there is no real file behind them, so we must
 * never hand them to a platform publish API or mark such an upload as
 * 'published'. Both the Publish Now flow and the scheduled auto-publish
 * worker funnel through publishContent(), so guarding here covers both.
 */
function isSimulatedVideoUrl(url: unknown): boolean {
  if (typeof url !== "string" || !url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "assets.clipforge.ai" &&
      parsed.pathname.startsWith("/v/")
    );
  } catch {
    return false;
  }
}

// --- YouTube Shorts eligibility probe ----------------------------------------
//
// We do a best-effort probe of the uploaded MP4 to extract width, height and
// duration so we can: (a) log them, and (b) decide whether the file is likely
// to be classified as a YouTube Short. This keeps the publish path additive —
// if the probe fails for any reason we just log "unknown" and let YouTube make
// the final call.
//
// The probe uses ranged HTTP GETs against the existing video URL (no buffering
// the whole file) and a tiny zero-dependency MP4 box walker. It looks for the
// 'moov' atom in the first 8MB of the file (where it lives for streaming-
// optimized MP4s, including everything our /api/storage/upload pipeline
// produces). If 'moov' is at the end of the file instead, we fall back to a
// 4MB tail probe.

interface VideoProbe {
  durationSeconds?: number;
  width?: number;
  height?: number;
}

async function probeVideoFromUrl(url: string): Promise<VideoProbe | null> {
  try {
    const HEAD_BYTES = 8 * 1024 * 1024;
    const headRes = await fetch(url, { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } });
    if (!headRes.ok && headRes.status !== 206) return null;
    const headBuf = Buffer.from(await headRes.arrayBuffer());
    let probe = parseMp4(headBuf);
    if (probe && (probe.width || probe.durationSeconds)) return probe;

    const totalLen = parseInt(
      headRes.headers.get('content-range')?.split('/')?.[1] || '0',
      10
    );
    if (totalLen > HEAD_BYTES) {
      const TAIL_BYTES = 4 * 1024 * 1024;
      const start = Math.max(0, totalLen - TAIL_BYTES);
      const tailRes = await fetch(url, { headers: { Range: `bytes=${start}-${totalLen - 1}` } });
      if (tailRes.ok || tailRes.status === 206) {
        const tailBuf = Buffer.from(await tailRes.arrayBuffer());
        probe = parseMp4(tailBuf);
        if (probe) return probe;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function parseMp4(buf: Buffer): VideoProbe | null {
  let pos = 0;
  while (pos + 8 <= buf.length) {
    let size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    let payloadStart = pos + 8;
    if (size === 1) {
      if (pos + 16 > buf.length) break;
      const hi = buf.readUInt32BE(pos + 8);
      const lo = buf.readUInt32BE(pos + 12);
      size = hi * 0x100000000 + lo;
      payloadStart = pos + 16;
    } else if (size === 0) {
      size = buf.length - pos;
    }
    if (size < 8) break;
    if (type === 'moov') {
      const moovEnd = Math.min(pos + size, buf.length);
      return parseMoov(buf.subarray(payloadStart, moovEnd));
    }
    if (size > buf.length - pos) break;
    pos += size;
  }
  return null;
}

function parseMoov(buf: Buffer): VideoProbe {
  const out: VideoProbe = {};
  let pos = 0;
  while (pos + 8 <= buf.length) {
    const size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    if (size < 8 || pos + size > buf.length) break;
    if (type === 'mvhd') {
      try {
        const version = buf[pos + 8];
        if (version === 1) {
          // versionFlags(4) + creation(8) + modification(8) -> timescale at +20
          const timescale = buf.readUInt32BE(pos + 8 + 20);
          const durHi = buf.readUInt32BE(pos + 8 + 24);
          const durLo = buf.readUInt32BE(pos + 8 + 28);
          const dur = durHi * 0x100000000 + durLo;
          if (timescale > 0) out.durationSeconds = dur / timescale;
        } else {
          // versionFlags(4) + creation(4) + modification(4) -> timescale at +12
          const timescale = buf.readUInt32BE(pos + 8 + 12);
          const dur = buf.readUInt32BE(pos + 8 + 16);
          if (timescale > 0) out.durationSeconds = dur / timescale;
        }
      } catch { /* ignore parse error */ }
    } else if (type === 'trak') {
      try {
        const dims = findTkhdDims(buf.subarray(pos + 8, pos + size));
        // Take the first track that has non-zero dims (audio tracks have 0,0).
        if (dims && !out.width && !out.height) {
          out.width = dims.width;
          out.height = dims.height;
        }
      } catch { /* ignore parse error */ }
    }
    pos += size;
  }
  return out;
}

function findTkhdDims(buf: Buffer): { width: number; height: number } | null {
  let pos = 0;
  while (pos + 8 <= buf.length) {
    const size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    if (size < 8 || pos + size > buf.length) break;
    if (type === 'tkhd') {
      const version = buf[pos + 8];
      // header(8) + versionFlags(4) + ... + matrix(36) + width(4) + height(4)
      const widthHeightOffset = version === 1
        ? pos + 8 + 4 + 8 + 8 + 4 + 4 + 8 + 8 + 2 + 2 + 2 + 2 + 36
        : pos + 8 + 4 + 4 + 4 + 4 + 4 + 4 + 8 + 2 + 2 + 2 + 2 + 36;
      if (widthHeightOffset + 8 > buf.length) return null;
      // width/height are 16.16 fixed-point.
      const w = buf.readUInt32BE(widthHeightOffset) / 65536;
      const h = buf.readUInt32BE(widthHeightOffset + 4) / 65536;
      if (w > 0 && h > 0) return { width: Math.round(w), height: Math.round(h) };
    }
    pos += size;
  }
  return null;
}

/**
 * Returns true if the probe indicates the video is likely Shorts-eligible,
 * false if it definitely isn't, and null when we couldn't probe it.
 *
 * Eligibility rules used here mirror the public YouTube Shorts requirements:
 *   - Duration <= 180 seconds (3 minutes)
 *   - Vertical or square aspect ratio (height >= width)
 *
 * Final classification still happens server-side at YouTube; this is just our
 * pre-flight signal so we can warn the operator when something will obviously
 * fall back to long-form behavior.
 */
function isShortsEligible(probe: VideoProbe | null): boolean | null {
  if (!probe) return null;
  if (probe.durationSeconds !== undefined && probe.durationSeconds > 180) return false;
  if (probe.width !== undefined && probe.height !== undefined && probe.height < probe.width) {
    return false;
  }
  if (
    probe.width === undefined &&
    probe.height === undefined &&
    probe.durationSeconds === undefined
  ) {
    return null;
  }
  return true;
}

async function publishContent(uploadItem: any) {
  if (!supabase) return;

  console.log(`[PUBLISH] Starting publish for: ${uploadItem.title} (${uploadItem.platform})`);

  // Guard: refuse to publish simulated/mock video URLs. Mark the queue row as
  // failed with a clear message and skip every platform API call. This runs
  // before status is flipped to 'uploading' so the row never visually
  // transitions through an in-progress state for a fundamentally bad input.
  if (isSimulatedVideoUrl(uploadItem.video_url)) {
    console.warn(
      `[PUBLISH] Refusing to publish ${uploadItem.id}: simulated video URL detected (${uploadItem.video_url}).`
    );
    await supabase.from("scheduled_uploads").update({
      status: "failed",
      last_error: "Please upload a real video file first.",
    }).eq("id", uploadItem.id);

    if (uploadItem.content_id) {
      await supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id);
    }
    return;
  }

  try {
    // 1. Update status to uploading
    await supabase.from("scheduled_uploads").update({ 
      status: "uploading",
      retry_count: (uploadItem.retry_count || 0) + 1
    }).eq("id", uploadItem.id);

    let result;
    if (uploadItem.platform === 'youtube') {
      result = await publishToYouTube(uploadItem);
    } else if (uploadItem.platform === 'tiktok') {
      result = await publishToTikTok(uploadItem);
    } else if (uploadItem.platform === 'instagram') {
      result = await publishToInstagram(uploadItem);
    } else if (uploadItem.platform === 'facebook_reels') {
      result = await publishToFacebookReels(uploadItem);
    } else {
      throw new Error(`Unsupported platform: ${uploadItem.platform}`);
    }

    // 2. Update status to published
    await supabase.from("scheduled_uploads").update({ 
      status: "published",
      publish_result: result,
      last_error: null
    }).eq("id", uploadItem.id);

    // Debug: log persisted publish_result for Facebook Reels / Instagram
    // so operators can verify permalink_url propagation in Railway logs.
    if (uploadItem.platform === 'facebook_reels' || uploadItem.platform === 'instagram') {
      const persistedUrl = result?.permalink_url || result?.permalink || '(none)';
      console.log(
        `[PUBLISH] [${uploadItem.platform}] ${uploadItem.id} persisted publish_result -> ` +
        `permalink_url=${persistedUrl}, keys=${Object.keys(result || {}).join(',')}`
      );
    }

    // 3. Update main contents record if it exists
    if (uploadItem.content_id) {
      await supabase.from("contents").update({ status: "posted" }).eq("id", uploadItem.content_id);
    }

    console.log(`[PUBLISH] Successfully published: ${uploadItem.title}`);
  } catch (err: any) {
    // Classify the error to determine retry strategy.
    const classified = classifyPublishError(err);
    const currentRetries = uploadItem.retry_count || 0;
    const maxRetries = 3;

    // Structured logging with classification tag.
    const platform = uploadItem.platform || 'unknown';
    const logTag = `[PUBLISH][${classified.category}][${platform}]`;
    if (classified.category === 'NON_RETRYABLE') {
      console.error(
        `${logTag} ${classified.reason}\n` +
        `  uploadId=${uploadItem.id} queueId=${uploadItem.id} retry=${currentRetries}\n` +
        `  originalError: ${classified.originalMessage}`
      );
    } else if (classified.category === 'RETRYABLE') {
      console.warn(
        `${logTag} ${classified.reason}\n` +
        `  uploadId=${uploadItem.id} retry=${currentRetries}\n` +
        `  originalError: ${classified.originalMessage}`
      );
    } else {
      console.error(
        `${logTag} ${classified.reason}\n` +
        `  uploadId=${uploadItem.id} retry=${currentRetries}\n` +
        `  originalError: ${classified.originalMessage}`
      );
    }

    // Decide whether to stop retrying immediately or allow re-queue.
    // NON_RETRYABLE: mark failed immediately regardless of retry count.
    // RETRYABLE: existing behavior — re-queue up to maxRetries.
    // UNKNOWN: existing behavior — re-queue up to maxRetries.
    const isPermanentFailure =
      classified.category === 'NON_RETRYABLE' || currentRetries >= maxRetries;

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

  // 1. Probe the video for dimensions + duration so we can log them and check
  //    Shorts eligibility before we hand the file to YouTube. If we can't probe
  //    (non-MP4 host, timeout, etc.) we just continue and let YouTube classify.
  let probe: VideoProbe | null = null;
  if (typeof item.video_url === 'string' && item.video_url.startsWith('http')) {
    probe = await probeVideoFromUrl(item.video_url);
  }
  const eligibility = isShortsEligible(probe);
  console.log(
    `[PUBLISH] [YouTube] ${item.id} probe -> ` +
      `width=${probe?.width ?? 'unknown'}, height=${probe?.height ?? 'unknown'}, ` +
      `duration=${probe?.durationSeconds !== undefined ? probe.durationSeconds.toFixed(2) + 's' : 'unknown'}, ` +
      `shortsEligible=${eligibility === null ? 'unknown' : eligibility}`
  );

  // 2. Build a Shorts-friendly snippet. Putting #Shorts in BOTH title and
  //    description is the strongest signal we can give without forcing a
  //    standard-video-only field. We also keep categoryId 22 (People & Blogs)
  //    which is the long-standing Shorts-compatible default; nothing else in
  //    requestBody.snippet should imply long-form behavior.
  const SHORTS_TAG = '#Shorts';
  const baseTitle = (item.title || 'Untitled').toString();
  const titleHasTag = /#shorts\b/i.test(baseTitle);
  // YouTube enforces a 100-char title limit; leave room for ' #Shorts'.
  const titleBudget = titleHasTag ? 100 : 100 - (SHORTS_TAG.length + 1);
  const trimmedTitle = baseTitle.slice(0, titleBudget).trimEnd();
  const finalTitle = titleHasTag ? trimmedTitle : `${trimmedTitle} ${SHORTS_TAG}`;

  const baseDescription = (item.description || '').toString();
  const descHasTag = /#shorts\b/i.test(baseDescription);
  const hashtagLine = item.hashtags?.length
    ? item.hashtags.map((h: string) => `#${h}`).join(' ')
    : '';
  const finalDescription = [
    baseDescription,
    descHasTag ? '' : SHORTS_TAG,
    hashtagLine,
  ]
    .filter(Boolean)
    .join('\n\n')
    .trim();

  // 3. Resolve the media body. For HTTP-hosted files we stream the response
  //    body straight into the YouTube SDK; for local file paths we open a
  //    read stream. This branch matches the previous behavior.
  let mediaBody: any;
  if (item.video_url.startsWith('http')) {
    try {
      const response = await fetch(item.video_url);
      if (!response.ok) throw new Error(`Failed to fetch video from URL: ${item.video_url}`);
      // node-fetch v2's response.body is a Node Readable stream.
      mediaBody = response.body;
    } catch (e) {
      console.error('[PUBLISH] Fetching remote video failed, trying local fallback logic...');
      // Defense-in-depth: PR #11's publishContent guard rejects simulated URLs
      // before we ever get here, but if anything bypasses it we still refuse
      // to push a fake URL to YouTube.
      if (item.video_url.includes('clipforge.ai')) {
        console.warn('[PUBLISH] Simulated video URL detected. Refusing to upload.');
        throw new Error(
          'Cannot publish simulated video URL. Please upload a real video file first.'
        );
      }
      throw e;
    }
  } else {
    mediaBody = fs.createReadStream(item.video_url);
  }

  // 4. Hand off to YouTube. We deliberately do NOT set fields like
  //    notifySubscribers, embeddable, license, etc. — leaving them at YouTube's
  //    defaults keeps the upload eligible for Shorts classification. The final
  //    short-vs-long-form decision is made by YouTube based on the bytes.
  const response = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: finalTitle,
        description: finalDescription,
        categoryId: '22',
      },
      status: {
        privacyStatus: 'public',
        selfDeclaredMadeForKids: false,
      },
    },
    media: { body: mediaBody },
  });

  const videoId = response.data.id;
  console.log(
    `[PUBLISH] [YouTube] ${item.id} upload OK -> videoId=${videoId}, ` +
      `uploadStatus=${response.data.status?.uploadStatus ?? 'unknown'}, ` +
      `privacyStatus=${response.data.status?.privacyStatus ?? 'unknown'}`
  );

  // 5. Build the result we persist into scheduled_uploads.publish_result.
  //    When the probe said the file isn't Shorts-shaped we attach a warning
  //    here rather than to last_error, because last_error is what the queue
  //    UI surfaces as a failure and publishContent() resets it to null on
  //    success.
  const result: Record<string, any> = {
    videoId,
    videoUrl: `https://youtube.com/shorts/${videoId}`,
    probe: probe
      ? {
          width: probe.width,
          height: probe.height,
          durationSeconds:
            probe.durationSeconds !== undefined
              ? Number(probe.durationSeconds.toFixed(2))
              : undefined,
        }
      : null,
    shortsEligible: eligibility,
  };
  if (eligibility === false) {
    const warning = 'Video may not qualify as a YouTube Short.';
    result.warnings = [warning];
    console.warn(`[PUBLISH] [YouTube] ${item.id} -> ${warning}`);
  }
  return result;
}

// --- Real TikTok publish via the Content Posting API (Direct Post) ----------
//
// We use TikTok's Direct Post flow — the video is published straight to the
// connected creator's profile, NOT routed through the Inbox/drafts. This
// requires the 'video.publish' OAuth scope (see /api/auth/tiktok where we
// request it). Tokens issued before that scope was added will fail at the
// /v2/post/publish/creator_info/query/ step with an auth/scope error; we
// detect that and surface a clear "please reconnect" message instead of
// silently falling back to inbox-style behavior.
//
// Media transfer: FILE_UPLOAD (server-side binary push) — NOT PULL_FROM_URL.
// PULL_FROM_URL requires the source domain to host a TikTok verification
// signature file at its root. Our videos live on a SHARED Supabase Storage
// domain (https://<project>.supabase.co/...), where we can't drop arbitrary
// files at the apex, so url_ownership_unverified was unfixable in this
// architecture. The server now downloads the bytes from Supabase Storage
// and PUTs them directly to TikTok's signed upload URL, so no domain
// verification is involved at all.
//
// Flow:
//   1. creator_info/query   -> validates scope, returns allowed
//                              privacy_level_options + posting limits.
//   2. fetch bytes          -> internal HTTPS GET from Supabase Storage
//                              into a Buffer. The bucket is public per
//                              PR #12, but this is a server-to-server
//                              fetch; no end-user network or Storage RLS
//                              is involved.
//   3. video/init           -> Direct Post init with
//                              source_info={source:'FILE_UPLOAD',
//                              video_size, chunk_size, total_chunk_count}.
//                              Response carries publish_id + upload_url.
//   4. PUT upload_url       -> single PUT for files <= 64MB, chunked PUTs
//                              with Content-Range: bytes start-end/total
//                              for larger files. TikTok's documented
//                              chunk_size bounds are 5MB..64MB.
//   5. status/fetch (poll)  -> success only on PUBLISH_COMPLETE. FAILED
//                              throws. Timeout while still processing
//                              also throws, so publishContent() does NOT
//                              mark the row 'published' prematurely; the
//                              operator can re-run Publish Now to
//                              reconcile against the persisted publish_id.

interface TikTokAccountRow {
  id: string;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  external_id?: string | null;
}

async function getValidTikTokAccessToken(account: TikTokAccountRow): Promise<string> {
  // Refresh ~60s before the recorded expiry to absorb clock skew. If we have no
  // expires_at we trust whatever's on the row.
  const expiresAtMs = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  const needsRefresh = expiresAtMs > 0 && expiresAtMs - Date.now() < 60_000;
  if (!needsRefresh || !account.refresh_token) return account.access_token;

  if (!TIKTOK_CLIENT_KEY || !TIKTOK_CLIENT_SECRET) {
    // Without server credentials we can't refresh; fall back to the stored
    // token and let the API surface the auth error if it's expired.
    return account.access_token;
  }

  console.log(`[PUBLISH] [TikTok] ${account.id} access token near expiry, refreshing...`);
  const refreshRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: TIKTOK_CLIENT_KEY,
      client_secret: TIKTOK_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: account.refresh_token,
    }),
  });
  const refreshData: any = await refreshRes.json().catch(() => ({}));
  if (!refreshRes.ok || !refreshData?.access_token) {
    console.warn('[PUBLISH] [TikTok] refresh failed, falling back to stored token:', refreshData?.error || refreshRes.status);
    return account.access_token;
  }

  // Persist the refreshed credentials so subsequent publishes don't refresh
  // again. Keep refresh_token intact if TikTok didn't return a new one.
  if (supabase) {
    await supabase.from('connected_accounts').update({
      access_token: refreshData.access_token,
      refresh_token: refreshData.refresh_token || account.refresh_token,
      expires_at: refreshData.expires_in
        ? new Date(Date.now() + refreshData.expires_in * 1000).toISOString()
        : account.expires_at,
    }).eq('id', account.id);
  }
  return refreshData.access_token as string;
}

// TikTok 'scope_not_authorized' / 'access_token_invalid' surface the exact
// problem the operator needs to fix: the connected account's token does not
// include the 'video.publish' scope (because it was issued before this PR, or
// the user revoked it). We translate those into a single actionable message.
const RECONNECT_MESSAGE =
  "Please reconnect TikTok account to grant the 'video.publish' scope (Direct Post is required).";

function tiktokScopeFailure(err: any): boolean {
  const code = (err?.code || '').toString().toLowerCase();
  if (!code) return false;
  return (
    code === 'scope_not_authorized' ||
    code === 'access_token_invalid' ||
    code === 'unauthorized_user' ||
    code.includes('permission')
  );
}

// Build a plain-text caption from the queued item. TikTok caps captions at
// ~2200 chars including hashtags; we trim defensively.
function buildTikTokCaption(item: any): string {
  const title = (item.title || '').toString().trim();
  const description = (item.description || '').toString().trim();
  const tags: string[] = Array.isArray(item.hashtags) ? item.hashtags : [];
  const tagLine = tags
    .map((t) => `#${String(t).trim().replace(/^#+/, '')}`)
    .filter(Boolean)
    .join(' ');
  const parts = [title, description, tagLine].filter(Boolean);
  const caption = parts.join('\n\n').trim();
  return caption.length > 2150 ? caption.slice(0, 2150) : caption;
}

// TikTok's documented FILE_UPLOAD chunk_size bounds for the Content Posting
// API. The minimum is 5MB and the maximum is 64MB; a single-chunk upload
// (total_chunk_count = 1) requires chunk_size === video_size and is itself
// capped at 64MB. The final chunk in a multi-chunk upload may be larger than
// chunk_size (it absorbs the remainder), but is capped at 2 * chunk_size - 1.
const TIKTOK_MIN_CHUNK_SIZE = 5 * 1024 * 1024;       // 5,242,880
const TIKTOK_MAX_CHUNK_SIZE = 64 * 1024 * 1024;      // 67,108,864
// Hard ceiling we enforce client-side. The UploadCenter UI already caps
// uploads at 500MB, but we re-check here so a misbehaving client can't make
// the server buffer something obscene.
const TIKTOK_MAX_VIDEO_SIZE = 500 * 1024 * 1024;

interface TikTokChunkPlan {
  videoSize: number;
  chunkSize: number;
  totalChunkCount: number;
}

/**
 * Pick chunk_size and total_chunk_count for FILE_UPLOAD. Mirrors TikTok's
 * documented contract:
 *   - videoSize <= 64MB        -> single chunk (chunk_size = video_size,
 *                                 total_chunk_count = 1)
 *   - videoSize  > 64MB        -> chunk_size = 64MB, total_chunk_count =
 *                                 floor(video_size / chunk_size). The last
 *                                 chunk we PUT will then be (chunk_size +
 *                                 remainder), which is <= 2 * chunk_size - 1
 *                                 as required.
 */
function planTikTokChunks(videoSize: number): TikTokChunkPlan {
  if (videoSize <= TIKTOK_MAX_CHUNK_SIZE) {
    return { videoSize, chunkSize: videoSize, totalChunkCount: 1 };
  }
  const chunkSize = TIKTOK_MAX_CHUNK_SIZE;
  // floor() so the final chunk absorbs the remainder; never 0.
  const totalChunkCount = Math.max(1, Math.floor(videoSize / chunkSize));
  return { videoSize, chunkSize, totalChunkCount };
}

/**
 * Download a video from Supabase Storage (or any HTTPS URL) into memory.
 * Returns the full bytes plus the resolved Content-Type. We use this for
 * the FILE_UPLOAD push to TikTok — the server is the only party that ever
 * touches the bytes, so TikTok never resolves the source URL and no domain
 * ownership is ever checked. Fails fast if the response isn't 2xx, isn't
 * a video MIME, exceeds the configured ceiling, or the body is missing.
 */
async function downloadVideoBytes(
  url: string,
  itemId: string
): Promise<{ bytes: Buffer; contentType: string }> {
  console.log(`[PUBLISH] [TikTok] ${itemId} downloading source bytes from ${url}`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Failed to fetch video bytes from storage: HTTP ${res.status} ${res.statusText || ''}`.trim()
    );
  }
  const declaredLen = Number(res.headers.get('content-length') || '0');
  if (declaredLen && declaredLen > TIKTOK_MAX_VIDEO_SIZE) {
    throw new Error(
      `Video too large for TikTok upload: ${declaredLen} bytes (limit ${TIKTOK_MAX_VIDEO_SIZE}).`
    );
  }
  const arrayBuf = await res.arrayBuffer();
  const bytes = Buffer.from(arrayBuf);
  if (bytes.length === 0) {
    throw new Error('Fetched video from storage but body was empty');
  }
  if (bytes.length > TIKTOK_MAX_VIDEO_SIZE) {
    throw new Error(
      `Video too large for TikTok upload: ${bytes.length} bytes (limit ${TIKTOK_MAX_VIDEO_SIZE}).`
    );
  }
  // TikTok's FILE_UPLOAD requires Content-Type: video/mp4 on each PUT.
  // Supabase Storage typically returns video/mp4 for our pipeline (PR #12),
  // but if it doesn't we override since the queue only ever stores .mp4 from
  // the upload route.
  const declared = (res.headers.get('content-type') || '').toLowerCase();
  const contentType = declared.startsWith('video/') ? declared : 'video/mp4';
  console.log(
    `[PUBLISH] [TikTok] ${itemId} fetched ${bytes.length} bytes (Content-Type: ${contentType})`
  );
  return { bytes, contentType };
}

/**
 * PUT all chunks of the video buffer to TikTok's signed upload_url. Performs
 * a single PUT for total_chunk_count === 1, otherwise iterates per-chunk
 * with the required Content-Range header. Throws on any non-2xx response so
 * the caller surfaces the failure into last_error rather than silently
 * marking the queue row published.
 */
async function uploadBytesToTikTok(
  uploadUrl: string,
  bytes: Buffer,
  contentType: string,
  plan: TikTokChunkPlan,
  itemId: string
): Promise<void> {
  const { videoSize, chunkSize, totalChunkCount } = plan;

  // Single-chunk fast path: one PUT, no Content-Range bookkeeping needed.
  if (totalChunkCount === 1) {
    console.log(
      `[PUBLISH] [TikTok] ${itemId} PUT 1/1 -> ${videoSize} bytes (single chunk)`
    );
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(videoSize),
        'Content-Range': `bytes 0-${videoSize - 1}/${videoSize}`,
      },
      body: bytes,
    });
    if (!putRes.ok) {
      const text = await putRes.text().catch(() => '');
      throw new Error(
        `TikTok chunk upload failed: HTTP ${putRes.status} ${putRes.statusText || ''} ${text}`.trim()
      );
    }
    return;
  }

  // Multi-chunk path. Each chunk except the last is exactly chunkSize bytes;
  // the final chunk absorbs the remainder so it can be larger than chunkSize
  // (TikTok allows up to 2*chunkSize - 1 on the final chunk).
  for (let i = 0; i < totalChunkCount; i++) {
    const isLast = i === totalChunkCount - 1;
    const start = i * chunkSize;
    const end = isLast ? videoSize - 1 : start + chunkSize - 1;
    const slice = bytes.subarray(start, end + 1);
    console.log(
      `[PUBLISH] [TikTok] ${itemId} PUT ${i + 1}/${totalChunkCount} -> ` +
        `bytes ${start}-${end}/${videoSize} (${slice.length} bytes)`
    );
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(slice.length),
        'Content-Range': `bytes ${start}-${end}/${videoSize}`,
      },
      body: slice,
    });
    if (!putRes.ok) {
      const text = await putRes.text().catch(() => '');
      throw new Error(
        `TikTok chunk upload failed at chunk ${i + 1}/${totalChunkCount}: ` +
          `HTTP ${putRes.status} ${putRes.statusText || ''} ${text}`.trim()
      );
    }
  }
}

async function publishToTikTok(item: any) {
  if (!supabase) throw new Error('Supabase is not initialized');
  if (!item.account_id) throw new Error('No TikTok account_id on scheduled upload');

  // 1. Validate the source URL. PR #11's guard in publishContent() already
  //    rejects assets.clipforge.ai/v/* mock URLs; we re-check shape here so
  //    we never hand TikTok an http: or local-path string.
  const videoUrl: unknown = item.video_url;
  if (typeof videoUrl !== 'string' || !videoUrl.startsWith('https://')) {
    throw new Error('TikTok publish requires a public https:// video URL');
  }

  // 2. Load the connected TikTok account and refresh the token if needed.
  const { data: account, error: accErr } = await supabase
    .from('connected_accounts')
    .select('id, platform, access_token, refresh_token, expires_at, external_id')
    .eq('id', item.account_id)
    .single();
  if (accErr || !account) throw new Error('TikTok account not found');
  if (account.platform !== 'tiktok') {
    throw new Error(`Expected TikTok account, found platform=${account.platform}`);
  }
  const accessToken = await getValidTikTokAccessToken(account as TikTokAccountRow);
  console.log(`[PUBLISH] [TikTok] ${item.id} starting Direct Post for ${videoUrl}`);

  // 3. creator_info/query - validates that the token has the 'video.publish'
  //    scope and tells us which privacy_level values the creator is allowed
  //    to use. If this fails with a scope-related error we ask the operator
  //    to reconnect; OAuth has already been updated to request video.publish.
  const creatorRes = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
  });
  const creatorData: any = await creatorRes.json().catch(() => ({}));
  console.log(`[PUBLISH] [TikTok] ${item.id} creator_info response:`, JSON.stringify(creatorData));
  const creatorErr = creatorData?.error;
  if (!creatorRes.ok || (creatorErr?.code && creatorErr.code !== 'ok')) {
    if (tiktokScopeFailure(creatorErr)) {
      throw new Error(RECONNECT_MESSAGE);
    }
    const code = creatorErr?.code || `http_${creatorRes.status}`;
    const message = creatorErr?.message || 'Unknown creator_info error';
    throw new Error(`TikTok publish failed: ${code} - ${message}`);
  }

  // TikTok's Content Posting API rule for unaudited apps:
  // `unaudited_client_can_only_post_to_private_accounts` is returned unless
  // privacy_level === 'SELF_ONLY' (regardless of which options
  // creator_info/query reports as available). We're still pre-audit, so we
  // hardcode SELF_ONLY here — the post is a real Direct Post visible to the
  // creator on their own profile, just not to the public.
  // We still log creator_info's privacy_level_options for diagnostics, but
  // we deliberately do NOT use them to pick the level. Once the app passes
  // TikTok review, this can be relaxed back to negotiating against `allowed`.
  const allowed: string[] = Array.isArray(creatorData?.data?.privacy_level_options)
    ? creatorData.data.privacy_level_options
    : [];
  const privacyLevel = 'SELF_ONLY';
  console.log(
    `[PUBLISH] [TikTok] ${item.id} privacy_level=${privacyLevel} ` +
      `(forced for unaudited app; creator_info reported allowed=${JSON.stringify(allowed)})`
  );

  // 4. video/init  -- this is the DIRECT POST endpoint. NOT /inbox/video/init.
  //    Source mode is FILE_UPLOAD: we tell TikTok how many bytes/chunks we
  //    will push, they hand us back an upload_url, and we PUT the binary
  //    directly. No PULL_FROM_URL, so no source-domain ownership check is
  //    triggered (the previous PULL_FROM_URL path failed at runtime with
  //    url_ownership_unverified because Supabase Storage's shared apex
  //    cannot host the TikTok verification signature file).
  const caption = buildTikTokCaption(item);

  // 4a. Pull the bytes from Supabase Storage into memory before we init,
  //     so we know the exact video_size to declare. Supabase Storage URLs
  //     are public per PR #12; this is a server-to-server fetch.
  const { bytes: videoBytes, contentType: videoContentType } = await downloadVideoBytes(
    videoUrl,
    item.id
  );
  const plan = planTikTokChunks(videoBytes.length);
  console.log(
    `[PUBLISH] [TikTok] ${item.id} chunk plan -> video_size=${plan.videoSize}, ` +
      `chunk_size=${plan.chunkSize}, total_chunk_count=${plan.totalChunkCount}`
  );

  const initBody = {
    post_info: {
      title: caption,
      privacy_level: privacyLevel,
      // disable_duet / disable_stitch are forced true to satisfy TikTok's
      // unaudited-client posting rules (these features aren't relevant for
      // SELF_ONLY posts anyway). disable_comment is left false so the
      // creator can still see comments on their own private post.
      disable_duet: true,
      disable_comment: false,
      disable_stitch: true,
      video_cover_timestamp_ms: 1000,
    },
    source_info: {
      source: 'FILE_UPLOAD',
      video_size: plan.videoSize,
      chunk_size: plan.chunkSize,
      total_chunk_count: plan.totalChunkCount,
    },
  };
  const initRes = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(initBody),
  });
  const initData: any = await initRes.json().catch(() => ({}));
  console.log(`[PUBLISH] [TikTok] ${item.id} init response:`, JSON.stringify(initData));

  const initErr = initData?.error;
  if (!initRes.ok || (initErr?.code && initErr.code !== 'ok')) {
    if (tiktokScopeFailure(initErr)) {
      throw new Error(RECONNECT_MESSAGE);
    }
    // Common error codes operators will see and what they mean:
    //   - spam_risk_*               : TikTok rate-limited this account
    //   - invalid_param / video_*   : video format or duration not accepted
    //   - file_format_check_failed  : bytes weren't a TikTok-acceptable mp4
    // Note: url_ownership_unverified is no longer reachable here — that
    // error code only fires for source=PULL_FROM_URL, which we no longer use.
    const code = initErr?.code || `http_${initRes.status}`;
    const message = initErr?.message || 'Unknown TikTok init error';
    throw new Error(`TikTok publish failed: ${code} - ${message}`);
  }

  const publishId: string | undefined = initData?.data?.publish_id;
  const uploadUrl: string | undefined = initData?.data?.upload_url;
  if (!publishId) {
    throw new Error('TikTok publish failed: no publish_id returned');
  }
  if (!uploadUrl) {
    throw new Error('TikTok publish failed: no upload_url returned for FILE_UPLOAD');
  }

  // 4b. PUT the bytes directly to TikTok. On any non-2xx, throw — we never
  //     mark the row published if the bytes didn't reach TikTok.
  try {
    await uploadBytesToTikTok(uploadUrl, videoBytes, videoContentType, plan, item.id);
  } catch (uploadErr: any) {
    console.error(
      `[PUBLISH] [TikTok] ${item.id} FILE_UPLOAD PUT failed (publish_id=${publishId}):`,
      uploadErr?.message || uploadErr
    );
    throw uploadErr;
  }
  console.log(
    `[PUBLISH] [TikTok] ${item.id} FILE_UPLOAD complete -> publish_id=${publishId}, ` +
      `chunks=${plan.totalChunkCount}`
  );

  // 5. Poll status. Only PUBLISH_COMPLETE counts as success — we do NOT
  //    treat SEND_TO_USER_INBOX as published (that's the legacy inbox
  //    flow and would mean the post is sitting in drafts). If we time
  //    out while still processing, we throw so the dispatcher keeps
  //    status != published and stores publishId in last_error so the
  //    operator can re-run Publish Now to reconcile.
  let status: string | undefined;
  let failReason: string | undefined;
  let lastStatusPayload: any = null;
  const POLL_DEADLINE = Date.now() + 90_000;
  const POLL_INTERVAL = 3000;
  while (Date.now() < POLL_DEADLINE) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
    const statusRes = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const statusData: any = await statusRes.json().catch(() => ({}));
    lastStatusPayload = statusData;
    status = statusData?.data?.status;
    failReason = statusData?.data?.fail_reason;
    console.log(
      `[PUBLISH] [TikTok] ${item.id} status poll: status=${status || 'unknown'}, fail_reason=${failReason || 'none'}`
    );
    if (status === 'PUBLISH_COMPLETE') break;
    if (status === 'FAILED') {
      throw new Error(`TikTok publish failed: ${failReason || 'unknown reason'}`);
    }
  }

  if (status !== 'PUBLISH_COMPLETE') {
    // We never mark "published" until TikTok confirms it. Preserve the
    // publish_id in the thrown message so the operator can re-run Publish
    // Now and reconcile against the same TikTok publish session.
    console.warn(
      `[PUBLISH] [TikTok] ${item.id} timed out while status=${status || 'unknown'} (publish_id=${publishId})`
    );
    throw new Error(
      `TikTok still processing after 90s (status=${status || 'PROCESSING'}, publish_id=${publishId}). Re-run Publish Now to recheck.`
    );
  }

  console.log(`[PUBLISH] [TikTok] ${item.id} final -> publish_id=${publishId}, status=PUBLISH_COMPLETE`);

  return {
    publishId,
    status: 'PUBLISH_COMPLETE',
    note: 'Published directly to TikTok via FILE_UPLOAD',
    raw: lastStatusPayload?.data ?? null,
  };
}

async function publishToInstagram(item: any) {
  if (!supabase) throw new Error('Supabase is not initialized');
  if (!item.account_id) throw new Error('No Instagram account_id on scheduled upload');

  // 1. Validate the video URL. Instagram Graph API requires a publicly
  //    accessible HTTPS URL that Meta's servers can fetch. Localhost, private
  //    Supabase URLs, or signed temporary URLs will be rejected.
  const videoUrl: unknown = item.video_url;
  if (typeof videoUrl !== 'string' || !videoUrl.startsWith('https://')) {
    throw new Error('Instagram requires a public https:// video URL accessible by Meta Graph API.');
  }
  if (videoUrl.includes('localhost') || videoUrl.includes('127.0.0.1')) {
    throw new Error('Instagram requires a public video_url accessible by Meta Graph API. Localhost URLs are not supported.');
  }

  // 2. Load the connected Instagram account.
  const { data: account, error: accErr } = await supabase
    .from('connected_accounts')
    .select('id, platform, access_token, external_id, expires_at')
    .eq('id', item.account_id)
    .single();
  if (accErr || !account) throw new Error('Instagram account not found');
  if (account.platform !== 'instagram') {
    throw new Error(`Expected Instagram account, found platform=${account.platform}`);
  }
  if (!account.access_token) {
    throw new Error('Instagram account has no access token. Please reconnect.');
  }

  const igUserId = account.external_id;
  if (!igUserId) {
    throw new Error('Instagram account missing external_id (IG User ID). Please reconnect.');
  }

  const accessToken = account.access_token;

  // Check if token might be expired
  if (account.expires_at) {
    const expiresAt = new Date(account.expires_at).getTime();
    if (expiresAt > 0 && expiresAt < Date.now()) {
      throw new Error('Instagram access token is expired. Please reconnect or refresh the token.');
    }
  }

  console.log(`[PUBLISH] [Instagram] ${item.id} starting Reels publish for IG user ${igUserId}`);

  // 3. Build caption from title, description, and hashtags.
  const title = (item.title || '').toString().trim();
  const description = (item.description || '').toString().trim();
  const tags: string[] = Array.isArray(item.hashtags) ? item.hashtags : [];
  const tagLine = tags
    .map((t: string) => `#${String(t).trim().replace(/^#+/, '')}`)
    .filter(Boolean)
    .join(' ');
  const captionParts = [title, description, tagLine].filter(Boolean);
  const caption = captionParts.join('\n\n').trim().slice(0, 2200); // Instagram caption limit

  // 4. Create media container (Reels).
  //    POST /{ig-user-id}/media with media_type=REELS
  console.log(`[PUBLISH] [Instagram] ${item.id} creating media container...`);
  const containerParams = new URLSearchParams({
    media_type: 'REELS',
    video_url: videoUrl,
    caption: caption,
    share_to_feed: 'true',
    access_token: accessToken,
  });

  const containerRes = await fetch(
    `https://graph.facebook.com/v23.0/${igUserId}/media`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: containerParams,
    }
  );
  const containerData: any = await containerRes.json().catch(() => ({}));

  if (!containerRes.ok || containerData.error) {
    const errMsg = containerData?.error?.message || `HTTP ${containerRes.status}`;
    const errCode = containerData?.error?.code || 'unknown';
    const errSubcode = containerData?.error?.error_subcode || '';
    console.error(
      `[PUBLISH] [Instagram] ${item.id} container creation failed:\n` +
      `  code=${errCode}, subcode=${errSubcode}\n` +
      `  message: ${errMsg}`
    );
    throw new Error(`Instagram container creation failed: ${errMsg}`);
  }

  const creationId = containerData?.id;
  if (!creationId) {
    console.error(`[PUBLISH] [Instagram] ${item.id} no creation_id in response:`, JSON.stringify(containerData));
    throw new Error('Instagram container creation returned no creation_id');
  }
  console.log(`[PUBLISH] [Instagram] ${item.id} container created -> creation_id=${creationId}`);

  // 5. Poll container processing status.
  //    Instagram processes uploaded video asynchronously. We poll until
  //    status_code is FINISHED (ready to publish) or ERROR (failed).
  const POLL_DEADLINE = Date.now() + 120_000; // 2 minutes max
  const POLL_INTERVAL = 5000; // 5 seconds between polls
  let statusCode: string | undefined;
  let statusMessage: string | undefined;

  while (Date.now() < POLL_DEADLINE) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));

    const statusRes = await fetch(
      `https://graph.facebook.com/v23.0/${creationId}?fields=status_code,status&access_token=${accessToken}`,
      { method: 'GET' }
    );
    const statusData: any = await statusRes.json().catch(() => ({}));

    if (statusData.error) {
      console.warn(`[PUBLISH] [Instagram] ${item.id} status poll error:`, statusData.error.message || JSON.stringify(statusData.error));
      // Don't throw immediately - may be transient
    }

    statusCode = statusData?.status_code;
    statusMessage = statusData?.status || '';
    console.log(
      `[PUBLISH] [Instagram] ${item.id} poll: status_code=${statusCode || 'unknown'}, status=${statusMessage || 'none'}`
    );

    if (statusCode === 'FINISHED') break;
    if (statusCode === 'ERROR') {
      throw new Error(`Instagram media processing failed: ${statusMessage || 'unknown error'}`);
    }
    // IN_PROGRESS or other statuses: keep polling
  }

  if (statusCode !== 'FINISHED') {
    console.warn(
      `[PUBLISH] [Instagram] ${item.id} timed out waiting for processing (status_code=${statusCode || 'unknown'})`
    );
    throw new Error(
      `Instagram still processing after 120s (status_code=${statusCode || 'IN_PROGRESS'}, creation_id=${creationId}). Re-run Publish Now to recheck.`
    );
  }

  // 6. Publish the Reel.
  //    POST /{ig-user-id}/media_publish with creation_id
  console.log(`[PUBLISH] [Instagram] ${item.id} publishing reel (creation_id=${creationId})...`);
  const publishParams = new URLSearchParams({
    creation_id: creationId,
    access_token: accessToken,
  });

  const publishRes = await fetch(
    `https://graph.facebook.com/v23.0/${igUserId}/media_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: publishParams,
    }
  );
  const publishData: any = await publishRes.json().catch(() => ({}));

  if (!publishRes.ok || publishData.error) {
    const errMsg = publishData?.error?.message || `HTTP ${publishRes.status}`;
    const errCode = publishData?.error?.code || 'unknown';
    console.error(
      `[PUBLISH] [Instagram] ${item.id} media_publish failed:\n` +
      `  code=${errCode}\n` +
      `  message: ${errMsg}`
    );
    throw new Error(`Instagram publish failed: ${errMsg}`);
  }

  const mediaId = publishData?.id;
  console.log(`[PUBLISH] [Instagram] ${item.id} published successfully -> media_id=${mediaId || 'unknown'}`);

  // Fetch permalink for the published Reel so the UI can show "View Live".
  let permalink: string | null = null;
  if (mediaId) {
    try {
      const permalinkRes = await fetch(
        `https://graph.facebook.com/v23.0/${mediaId}?fields=permalink&access_token=${accessToken}`,
        { method: 'GET' }
      );
      const permalinkData: any = await permalinkRes.json().catch(() => ({}));
      if (permalinkData.permalink) {
        permalink = permalinkData.permalink;
        console.log(`[PUBLISH] [Instagram] ${item.id} permalink resolved: ${permalink}`);
      } else {
        console.warn(`[PUBLISH] [Instagram] ${item.id} permalink not returned:`, JSON.stringify(permalinkData));
      }
    } catch (e: any) {
      console.warn(`[PUBLISH] [Instagram] ${item.id} permalink fetch failed (non-fatal):`, e.message || 'unknown');
    }
  }

  return {
    mediaId: mediaId || null,
    permalink_url: permalink,
    creationId,
    igUserId,
    status: 'PUBLISHED',
    note: 'Published as Instagram Reel via Graph API',
  };
}

// --- Real Facebook Reels publish via Meta Graph API (video_reels) -----------
//
// Facebook Reels use the video_reels edge on Pages. The flow is:
//   1. Start upload session: POST /{page-id}/video_reels?upload_phase=start
//   2. Upload binary:        POST to the upload_url returned by step 1, with
//                            headers Authorization: OAuth <token>, offset: 0,
//                            file_size: <bytes>, body = raw video bytes
//   3. Finish/publish:       POST /{page-id}/video_reels?upload_phase=finish
//
// The binary phase MUST be POST (Meta's resumable rupload host returns
// HTTP 404 for PUT), and authentication is via the `Authorization: OAuth`
// header, NOT a query string token.
//
// This is independent from Instagram Reels. The connected_accounts row uses
// platform='facebook_reels', external_id=Facebook Page ID, and the Page
// access token (not the user token).

async function publishToFacebookReels(item: any) {
  if (!supabase) throw new Error('Supabase is not initialized');
  if (!item.account_id) throw new Error('No Facebook Reels account_id on scheduled upload');

  // 1. Validate video URL
  const videoUrl: unknown = item.video_url;
  if (typeof videoUrl !== 'string' || !videoUrl.startsWith('https://')) {
    throw new Error('Facebook Reels requires a public https:// video URL.');
  }
  if (videoUrl.includes('localhost') || videoUrl.includes('127.0.0.1')) {
    throw new Error('Facebook Reels requires a public video_url accessible by Meta Graph API. Localhost URLs are not supported.');
  }

  // 2. Load the connected Facebook Reels account (Page ID + Page access token)
  const { data: account, error: accErr } = await supabase
    .from('connected_accounts')
    .select('id, platform, access_token, external_id, expires_at')
    .eq('id', item.account_id)
    .single();
  if (accErr || !account) throw new Error('Facebook Reels account not found');
  if (account.platform !== 'facebook_reels') {
    throw new Error(`Expected facebook_reels account, found platform=${account.platform}`);
  }
  if (!account.access_token) {
    throw new Error('Facebook Reels account has no access token. Please reconnect.');
  }

  const pageId = account.external_id;
  if (!pageId) {
    throw new Error('Facebook Reels account missing external_id (Page ID). Please reconnect.');
  }

  const pageAccessToken = account.access_token;

  // Check if token might be expired
  if (account.expires_at) {
    const expiresAt = new Date(account.expires_at).getTime();
    if (expiresAt > 0 && expiresAt < Date.now()) {
      throw new Error('Facebook Reels page access token is expired. Please reconnect.');
    }
  }

  console.log(`[PUBLISH] [FacebookReels] ${item.id} starting Reels publish for Page ${pageId}`);

  // 3. Build description from title, description, and hashtags
  const title = (item.title || '').toString().trim();
  const description = (item.description || '').toString().trim();
  const tags: string[] = Array.isArray(item.hashtags) ? item.hashtags : [];
  const tagLine = tags
    .map((t: string) => `#${String(t).trim().replace(/^#+/, '')}`)
    .filter(Boolean)
    .join(' ');
  const captionParts = [title, description, tagLine].filter(Boolean);
  const caption = captionParts.join('\n\n').trim().slice(0, 2200);

  // 4. Download the video bytes from Supabase Storage (or any public URL)
  console.log(`[PUBLISH] [FacebookReels] ${item.id} downloading video from ${videoUrl}`);
  const videoRes = await fetch(videoUrl);
  if (!videoRes.ok) {
    throw new Error(`Failed to fetch video from storage: HTTP ${videoRes.status}`);
  }
  const videoBuffer = Buffer.from(await videoRes.arrayBuffer());
  if (videoBuffer.length === 0) {
    throw new Error('Fetched video from storage but body was empty');
  }
  console.log(`[PUBLISH] [FacebookReels] ${item.id} downloaded ${videoBuffer.length} bytes`);

  // 5. Start upload session
  //    POST /{page-id}/video_reels?upload_phase=start
  console.log(`[PUBLISH] [FacebookReels] ${item.id} starting upload session...`);
  const startParams = new URLSearchParams({
    upload_phase: 'start',
    access_token: pageAccessToken,
  });
  const startRes = await fetch(
    `https://graph.facebook.com/v23.0/${pageId}/video_reels`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: startParams,
    }
  );
  const startData: any = await startRes.json().catch(() => ({}));

  if (!startRes.ok || startData.error) {
    const errMsg = startData?.error?.message || `HTTP ${startRes.status}`;
    console.error(`[PUBLISH] [FacebookReels] ${item.id} start upload failed: ${errMsg}`);
    throw new Error(`Facebook Reels start upload failed: ${errMsg}`);
  }

  const videoId = startData?.video_id;
  const uploadUrl = startData?.upload_url;
  if (!videoId || !uploadUrl) {
    console.error(`[PUBLISH] [FacebookReels] ${item.id} start response missing fields:`, JSON.stringify(startData));
    throw new Error('Facebook Reels start upload returned no video_id or upload_url');
  }
  console.log(`[PUBLISH] [FacebookReels] ${item.id} upload session started -> video_id=${videoId}`);

  // 6. Upload video binary to the upload_url returned by the start phase.
  //
  //    Per Meta's Resumable Upload API (used by /video_reels):
  //      - HTTP method:   POST   (NOT PUT — PUT yields HTTP 404 from rupload)
  //      - Required headers:
  //          Authorization: OAuth <page_access_token>
  //          offset:        0           (start byte for this chunk)
  //          file_size:     <total>     (total file size in bytes)
  //      - Body: raw video bytes (application/octet-stream)
  //    On success Meta responds with {"success": true}.
  //
  //    We log host/path only (never the token), the HTTP method, the
  //    response status, and the response body so any failure surfaces the
  //    actual Graph API error instead of a bare "HTTP 404".
  let uploadHostPath = '(unparseable)';
  try {
    const parsed = new URL(uploadUrl);
    uploadHostPath = `${parsed.host}${parsed.pathname}`;
  } catch {
    /* ignore parse errors, fall back to placeholder */
  }
  console.log(
    `[PUBLISH] [FacebookReels] ${item.id} POST ${uploadHostPath} ` +
    `bytes=${videoBuffer.length} (Meta resumable upload)`
  );

  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `OAuth ${pageAccessToken}`,
      'offset': '0',
      'file_size': String(videoBuffer.length),
      'Content-Type': 'application/octet-stream',
    },
    body: videoBuffer,
  });

  const uploadBodyText = await uploadRes.text().catch(() => '');
  let uploadBodyJson: any = null;
  try {
    uploadBodyJson = uploadBodyText ? JSON.parse(uploadBodyText) : null;
  } catch {
    /* response body is not JSON, keep raw text */
  }

  if (!uploadRes.ok || uploadBodyJson?.error) {
    const metaErr = uploadBodyJson?.error;
    const metaMsg = metaErr?.message || uploadBodyText || '(empty body)';
    const metaCode = metaErr?.code ?? 'unknown';
    const metaSubcode = metaErr?.error_subcode ?? 'unknown';
    const metaType = metaErr?.type ?? 'unknown';
    console.error(
      `[PUBLISH] [FacebookReels] ${item.id} binary upload failed:\n` +
      `  method=POST host=${uploadHostPath}\n` +
      `  status=${uploadRes.status}\n` +
      `  size=${videoBuffer.length} bytes\n` +
      `  meta_error_type=${metaType}\n` +
      `  meta_error_code=${metaCode}\n` +
      `  meta_error_subcode=${metaSubcode}\n` +
      `  meta_error_message=${metaMsg}\n` +
      `  raw_body=${uploadBodyText.slice(0, 1000)}`
    );
    throw new Error(
      `Facebook Reels video upload failed: HTTP ${uploadRes.status} ` +
      `(code=${metaCode}, type=${metaType}): ${metaMsg}`
    );
  }

  if (uploadBodyJson && uploadBodyJson.success !== true) {
    console.warn(
      `[PUBLISH] [FacebookReels] ${item.id} upload 2xx but unexpected body: ` +
      uploadBodyText.slice(0, 500)
    );
  }
  console.log(
    `[PUBLISH] [FacebookReels] ${item.id} binary upload complete ` +
    `(status=${uploadRes.status}, body=${uploadBodyText.slice(0, 200) || '(empty)'})`
  );

  // 7. Finish/publish the Reel
  //    POST /{page-id}/video_reels?upload_phase=finish
  //    IMPORTANT: video_state=PUBLISHED is required — without it the Reel
  //    stays as a draft and never appears in the Page Reels tab.
  console.log(`[PUBLISH] [FacebookReels] ${item.id} finishing publish (video_id=${videoId})...`);
  const finishParams = new URLSearchParams({
    upload_phase: 'finish',
    video_id: videoId,
    video_state: 'PUBLISHED',
    title: title.slice(0, 255) || 'Reel',
    description: caption,
    access_token: pageAccessToken,
  });
  const finishRes = await fetch(
    `https://graph.facebook.com/v23.0/${pageId}/video_reels`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: finishParams,
    }
  );
  const finishData: any = await finishRes.json().catch(() => ({}));

  if (!finishRes.ok || finishData.error) {
    const errMsg = finishData?.error?.message || `HTTP ${finishRes.status}`;
    const errCode = finishData?.error?.code || 'unknown';
    console.error(
      `[PUBLISH] [FacebookReels] ${item.id} finish publish failed:\n` +
      `  code=${errCode}\n` +
      `  message: ${errMsg}`
    );
    throw new Error(`Facebook Reels publish failed: ${errMsg}`);
  }

  const finishSuccess = finishData?.success === true;
  console.log(
    `[PUBLISH] [FacebookReels] ${item.id} finish call ${finishSuccess ? 'succeeded' : 'response received'} -> video_id=${videoId}`
  );

  // 8. Post-publish verification: poll the video_id until Meta confirms
  //    it is processed and has a live permalink. Without this step we would
  //    mark "published" even if the Reel is still being transcoded or was
  //    rejected by Meta's content pipeline.
  const FB_VERIFY_DEADLINE = Date.now() + 180_000; // 3 minutes
  const FB_VERIFY_INTERVAL = 10_000; // 10 seconds between polls
  let verifiedPermalink: string | null = null;
  let verifiedStatus: any = null;
  let verifiedCreatedTime: string | null = null;
  let lastPollBody: any = null;

  console.log(`[PUBLISH] [FacebookReels] ${item.id} starting post-publish verification (video_id=${videoId})...`);

  while (Date.now() < FB_VERIFY_DEADLINE) {
    await new Promise((r) => setTimeout(r, FB_VERIFY_INTERVAL));

    const verifyRes = await fetch(
      `https://graph.facebook.com/v23.0/${videoId}?fields=id,status,permalink_url,created_time,description&access_token=${pageAccessToken}`,
      { method: 'GET' }
    );
    const verifyData: any = await verifyRes.json().catch(() => ({}));
    lastPollBody = verifyData;

    if (verifyData.error) {
      // Transient errors are expected while video is still processing
      console.warn(
        `[PUBLISH] [FacebookReels] ${item.id} verify poll error: ` +
        `code=${verifyData.error.code || 'unknown'}, message=${verifyData.error.message || 'unknown'}`
      );
      continue;
    }

    const videoStatus = verifyData?.status?.video_status;
    const processingPhase = verifyData?.status?.processing_phase;
    const permalink = verifyData?.permalink_url;
    const createdTime = verifyData?.created_time;

    console.log(
      `[PUBLISH] [FacebookReels] ${item.id} verify poll: ` +
      `video_status=${videoStatus || 'unknown'}, ` +
      `processing_phase=${processingPhase || 'unknown'}, ` +
      `permalink_url=${permalink || 'none'}, ` +
      `created_time=${createdTime || 'none'}`
    );

    // Meta reports video_status as "ready" once fully processed.
    // Some videos also show "complete" or "published" depending on the edge.
    // We accept any of these as confirmation, BUT only if permalink_url is present.
    const isReady = (
      videoStatus === 'ready' ||
      videoStatus === 'complete' ||
      videoStatus === 'published'
    );

    if (isReady && permalink) {
      verifiedPermalink = permalink;
      verifiedStatus = verifyData.status;
      verifiedCreatedTime = createdTime || null;
      break;
    }

    // If we have a permalink even without a recognized status, accept it
    if (permalink) {
      verifiedPermalink = permalink;
      verifiedStatus = verifyData.status;
      verifiedCreatedTime = createdTime || null;
      console.log(
        `[PUBLISH] [FacebookReels] ${item.id} permalink present (status=${videoStatus}), accepting as live`
      );
      break;
    }

    // If video_status indicates a terminal failure, bail early
    if (videoStatus === 'error' || videoStatus === 'failed') {
      const statusMsg = JSON.stringify(verifyData.status || {});
      console.error(
        `[PUBLISH] [FacebookReels] ${item.id} video processing failed: ${statusMsg}`
      );
      throw new Error(
        `Facebook Reels processing failed (video_status=${videoStatus}). ` +
        `Meta may have rejected the video content.`
      );
    }
  }

  // 9. Final verification result
  if (verifiedPermalink) {
    console.log(
      `[PUBLISH] [FacebookReels] ${item.id} VERIFIED LIVE:\n` +
      `  video_id=${videoId}\n` +
      `  permalink_url=${verifiedPermalink}\n` +
      `  created_time=${verifiedCreatedTime || 'unknown'}\n` +
      `  video_status=${JSON.stringify(verifiedStatus || {})}`
    );
    return {
      videoId,
      pageId,
      permalink_url: verifiedPermalink,
      created_time: verifiedCreatedTime,
      status: 'PUBLISHED',
      note: 'Verified live on Facebook Page Reels tab',
    };
  }

  // Verification timed out — the Reel may still be processing but we refuse
  // to mark it as published without a permalink.
  const lastStatusStr = JSON.stringify(lastPollBody?.status || lastPollBody || {}).slice(0, 500);
  console.warn(
    `[PUBLISH] [FacebookReels] ${item.id} verification timed out after 180s:\n` +
    `  video_id=${videoId}\n` +
    `  last_poll_status=${lastStatusStr}`
  );
  throw new Error(
    `Facebook accepted the Reel upload but did not return a live permalink yet. ` +
    `video_id=${videoId}. Re-run Publish Now to recheck.`
  );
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

// --- Instagram Analytics Fetch Helper ---
// Uses Facebook Graph API to fetch real Instagram analytics
async function fetchInstagramAnalytics(account: any): Promise<{ success: boolean; error?: string; dataStatus?: string }> {
    if (!supabase) {
        return { success: false, error: 'Supabase offline', dataStatus: 'not-connected' };
    }

    const accessToken = account.access_token;
    const igUserId = account.external_id; // The Instagram Business/Creator account ID

    if (!accessToken || !igUserId) {
        console.warn(`[Instagram] Missing credentials for account ${account.id}`);
        return { success: false, error: 'Missing access token or user ID', dataStatus: 'not-connected' };
    }

    console.log(`[Instagram] Analytics fetch started for account ${account.id}, platform=instagram`);

    try {
        // Step 1: Fetch account-level metrics (followers_count, media_count)
        const accountUrl = `https://graph.facebook.com/v23.0/${igUserId}?fields=followers_count,media_count`;
        const accountRes = await fetch(accountUrl, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const accountData = await accountRes.json() as any;

        console.log(`[Instagram] Account metrics response status=${accountRes.status}, hasFollowers=${!!accountData.followers_count}`);

        if (accountData.error) {
            const errorCode = accountData.error.code;
            const errorMessage = accountData.error.message || 'Unknown error';
            console.error(`[Instagram] API error for account ${account.id}: code=${errorCode}, message=${errorMessage}`);

            // Determine data status based on error type
            let dataStatus = 'expired';
            if (errorCode === 190 || errorMessage.includes('expired') || errorMessage.includes('invalid')) {
                dataStatus = 'expired';
            } else if (errorCode === 10 || errorCode === 200 || errorMessage.includes('permission')) {
                dataStatus = 'needs-permission';
            } else if (errorCode === 4 || errorMessage.includes('rate') || errorMessage.includes('limit')) {
                dataStatus = 'rate_limited';
            }

            // Insert snapshot with error status
            const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                platform: 'instagram',
                account_id: account.id,
                total_views: 0,
                total_followers: 0,
                data_status: dataStatus
            });
            if (snapshotInsertError) {
                console.warn(`[Instagram] Supabase insert failed: ${snapshotInsertError.message}`);
            }

            return { success: false, error: errorMessage, dataStatus };
        }

        // Insert successful account-level snapshot
        const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
            platform: 'instagram',
            account_id: account.id,
            total_followers: accountData.followers_count || 0,
            total_views: 0, // Instagram doesn't provide total views at account level
            data_status: 'real'
        });
        if (snapshotInsertError) {
            console.warn(`[Instagram] Supabase insert failed: ${snapshotInsertError.message}`);
        }

        console.log(`[Instagram] Account snapshot inserted: followers=${accountData.followers_count}, media_count=${accountData.media_count}`);

        // Step 2: Fetch recent media content
        const mediaUrl = `https://graph.facebook.com/v23.0/${igUserId}/media?fields=id,media_type,timestamp,caption,thumbnail_url,permalink,like_count,comments_count&limit=25`;
        const mediaRes = await fetch(mediaUrl, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const mediaData = await mediaRes.json() as any;

        console.log(`[Instagram] Media fetch response status=${mediaRes.status}, itemCount=${mediaData.data?.length || 0}`);

        if (mediaData.error) {
            console.warn(`[Instagram] Media fetch error: ${mediaData.error.message}`);
            // Account snapshot was successful, media fetch failed - still partial success
            return { success: true, dataStatus: 'real' };
        }

        const mediaItems = mediaData.data || [];
        let contentUpsertCount = 0;

        for (const media of mediaItems) {
            let views = 0;

            // Step 3: For REELS or VIDEO, fetch insights for play count
            if (media.media_type === 'REELS' || media.media_type === 'VIDEO') {
                try {
                    const insightsUrl = `https://graph.facebook.com/v23.0/${media.id}/insights?metric=plays,reach`;
                    const insightsRes = await fetch(insightsUrl, {
                        headers: { 'Authorization': `Bearer ${accessToken}` }
                    });
                    const insightsData = await insightsRes.json() as any;

                    if (insightsData.data && Array.isArray(insightsData.data)) {
                        for (const insight of insightsData.data) {
                            if (insight.name === 'plays' && insight.values?.[0]?.value !== undefined) {
                                views = insight.values[0].value;
                            }
                        }
                    }
                    // Don't log insight fetch failures per-item to avoid noise
                } catch (insightErr) {
                    // Some media types don't support all metrics, continue without views
                }
            }

            // Truncate caption for title (first 100 chars)
            const title = media.caption ? media.caption.substring(0, 100) : null;

            // Upsert content analytics
            const { error: upsertError } = await supabase.from("content_platform_analytics").upsert({
                platform: 'instagram',
                account_id: account.id,
                external_content_id: media.id,
                title: title,
                thumbnail_url: media.thumbnail_url || null,
                posted_at: media.timestamp,
                views: views,
                likes: media.like_count || 0,
                comments: media.comments_count || 0,
                data_status: 'real'
            }, { onConflict: 'account_id,external_content_id' });

            if (upsertError) {
                console.warn(`[Instagram] Supabase insert failed: ${upsertError.message}`);
            } else {
                contentUpsertCount++;
            }
        }

        console.log(`[Instagram] Content analytics upserted: ${contentUpsertCount}/${mediaItems.length} items for account ${account.id}`);

        return { success: true, dataStatus: 'real' };

    } catch (e: any) {
        const errorMsg = e.message || 'Unknown exception';
        console.error(`[Instagram] Exception during analytics fetch for account ${account.id}: ${errorMsg}`);

        // Insert snapshot with error status
        const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
            platform: 'instagram',
            account_id: account.id,
            total_views: 0,
            total_followers: 0,
            data_status: 'expired'
        });
        if (snapshotInsertError) {
            console.warn(`[Instagram] Supabase insert failed: ${snapshotInsertError.message}`);
        }

        return { success: false, error: errorMsg, dataStatus: 'expired' };
    }
}

// --- Facebook Reels Analytics Fetch Helper ---
// Uses Facebook Graph API to fetch real Facebook Reels analytics from Pages
async function fetchFacebookReelsAnalytics(account: any): Promise<{ success: boolean; error?: string; dataStatus?: string }> {
    if (!supabase) {
        return { success: false, error: 'Supabase offline', dataStatus: 'not-connected' };
    }

    const accessToken = account.access_token;
    const pageId = account.external_id; // The Facebook Page ID

    if (!accessToken || !pageId) {
        console.warn(`[Facebook Reels] Missing credentials for account ${account.id}`);
        return { success: false, error: 'Missing access token or page ID', dataStatus: 'not-connected' };
    }

    console.log(`[Facebook Reels] Analytics fetch started for account ${account.id}, platform=facebook_reels`);

    try {
        // Step 1: Fetch page-level metrics (followers_count)
        const pageUrl = `https://graph.facebook.com/v23.0/${pageId}?fields=followers_count`;
        const pageRes = await fetch(pageUrl, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const pageData = await pageRes.json() as any;

        console.log(`[Facebook Reels] Page metrics response status=${pageRes.status}, hasFollowers=${!!pageData.followers_count}`);

        if (pageData.error) {
            const errorCode = pageData.error.code;
            const errorMessage = pageData.error.message || 'Unknown error';
            console.error(`[Facebook Reels] API error for account ${account.id}: code=${errorCode}, message=${errorMessage}`);

            // Determine data status based on error type
            let dataStatus = 'expired';
            if (errorCode === 190 || errorMessage.includes('expired') || errorMessage.includes('invalid')) {
                dataStatus = 'expired';
            } else if (errorCode === 10 || errorCode === 200 || errorMessage.includes('permission')) {
                dataStatus = 'needs-permission';
            } else if (errorCode === 4 || errorMessage.includes('rate') || errorMessage.includes('limit')) {
                dataStatus = 'rate_limited';
            }

            // Insert snapshot with error status
            const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                platform: 'facebook_reels',
                account_id: account.id,
                total_views: 0,
                total_followers: 0,
                data_status: dataStatus
            });
            if (snapshotInsertError) {
                console.warn(`[Facebook Reels] Supabase insert failed: ${snapshotInsertError.message}`);
            }

            return { success: false, error: errorMessage, dataStatus };
        }

        // Insert successful account-level snapshot
        const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
            platform: 'facebook_reels',
            account_id: account.id,
            total_followers: pageData.followers_count || 0,
            total_views: 0, // Facebook doesn't provide total views at page level
            data_status: 'real'
        });
        if (snapshotInsertError) {
            console.warn(`[Facebook Reels] Supabase insert failed: ${snapshotInsertError.message}`);
        }

        console.log(`[Facebook Reels] Page snapshot inserted: followers=${pageData.followers_count}`);

        // Step 2: Fetch Facebook Reels content via video_reels edge
        const reelsUrl = `https://graph.facebook.com/v23.0/${pageId}/video_reels?fields=id,title,description,created_time,thumbnail_url,length,permalink_url&limit=25`;
        const reelsRes = await fetch(reelsUrl, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const reelsData = await reelsRes.json() as any;

        console.log(`[Facebook Reels] Reels fetch response status=${reelsRes.status}, itemCount=${reelsData.data?.length || 0}`);

        if (reelsData.error) {
            console.warn(`[Facebook Reels] Reels fetch error: ${reelsData.error.message}`);
            // Page snapshot was successful, reels fetch failed - still partial success
            return { success: true, dataStatus: 'real' };
        }

        const reelItems = reelsData.data || [];
        let contentUpsertCount = 0;

        for (const reel of reelItems) {
            let views = 0;
            let likes = 0;
            let comments = 0;

            // Step 3: Fetch video insights for each reel
            try {
                const insightsUrl = `https://graph.facebook.com/v23.0/${reel.id}/video_insights?metric=total_video_views,total_video_reactions,total_video_comments`;
                const insightsRes = await fetch(insightsUrl, {
                    headers: { 'Authorization': `Bearer ${accessToken}` }
                });
                const insightsData = await insightsRes.json() as any;

                if (insightsData.data && Array.isArray(insightsData.data)) {
                    for (const insight of insightsData.data) {
                        if (insight.name === 'total_video_views' && insight.values?.[0]?.value !== undefined) {
                            views = insight.values[0].value;
                        }
                        if (insight.name === 'total_video_reactions' && insight.values?.[0]?.value !== undefined) {
                            likes = insight.values[0].value;
                        }
                        if (insight.name === 'total_video_comments' && insight.values?.[0]?.value !== undefined) {
                            comments = insight.values[0].value;
                        }
                    }
                }
                // Don't log insight fetch failures per-item to avoid noise
            } catch (insightErr) {
                // Some videos may not support all metrics, continue without detailed insights
            }

            // Use title if available, otherwise truncate description (first 100 chars)
            const title = reel.title || (reel.description ? reel.description.substring(0, 100) : null);

            // Upsert content analytics
            const { error: upsertError } = await supabase.from("content_platform_analytics").upsert({
                platform: 'facebook_reels',
                account_id: account.id,
                external_content_id: reel.id,
                title: title,
                thumbnail_url: reel.thumbnail_url || null,
                posted_at: reel.created_time,
                views: views,
                likes: likes,
                comments: comments,
                data_status: 'real'
            }, { onConflict: 'account_id,external_content_id' });

            if (upsertError) {
                console.warn(`[Facebook Reels] Supabase insert failed: ${upsertError.message}`);
            } else {
                contentUpsertCount++;
            }
        }

        console.log(`[Facebook Reels] Content analytics upserted: ${contentUpsertCount}/${reelItems.length} items for account ${account.id}`);

        return { success: true, dataStatus: 'real' };

    } catch (e: any) {
        const errorMsg = e.message || 'Unknown exception';
        console.error(`[Facebook Reels] Exception during analytics fetch for account ${account.id}: ${errorMsg}`);

        // Insert snapshot with error status
        const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
            platform: 'facebook_reels',
            account_id: account.id,
            total_views: 0,
            total_followers: 0,
            data_status: 'expired'
        });
        if (snapshotInsertError) {
            console.warn(`[Facebook Reels] Supabase insert failed: ${snapshotInsertError.message}`);
        }

        return { success: false, error: errorMsg, dataStatus: 'expired' };
    }
}

// --- TikTok Analytics Fetch Helper ---
// Uses TikTok Creator Tools API to fetch real TikTok analytics
// Note: TikTok's Creator Tools API has restricted analytics for unaudited apps
async function fetchTikTokAnalytics(account: any): Promise<{ success: boolean; error?: string; dataStatus?: string }> {
    if (!supabase) {
        return { success: false, error: 'Supabase offline', dataStatus: 'not-connected' };
    }

    const accessToken = account.access_token;
    const openId = account.external_id; // The TikTok open_id

    if (!accessToken || !openId) {
        console.warn(`[TikTok] Missing credentials for account ${account.id}`);
        return { success: false, error: 'Missing access token or open_id', dataStatus: 'not-connected' };
    }

    console.log(`[TikTok] Analytics fetch started for account ${account.id}, platform=tiktok`);

    try {
        // Step 1: Fetch user info including follower_count (requires user.info.stats scope)
        const userInfoUrl = `https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url,follower_count`;
        const userInfoRes = await fetch(userInfoUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });
        const userInfoData = await userInfoRes.json() as any;

        console.log(`[TikTok] User info response status=${userInfoRes.status}`);

        // Check for TikTok API errors
        if (userInfoData.error) {
            const errorCode = userInfoData.error.code || '';
            const errorMessage = userInfoData.error.message || 'Unknown error';
            console.error(`[TikTok] API error for account ${account.id}: code=${errorCode}, message=${errorMessage}`);

            // Handle unaudited app access restriction
            if (errorCode === 'unaudited_client_can_not_access_api' || errorMessage.includes('unaudited')) {
                console.warn(`[TikTok] Unaudited app restriction for account ${account.id} - analytics not available yet`);
                const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                    platform: 'tiktok',
                    account_id: account.id,
                    total_views: 0,
                    total_followers: 0,
                    data_status: 'not-supported-yet'
                });
                if (snapshotInsertError) {
                    console.warn(`[TikTok] Supabase insert failed: ${snapshotInsertError.message}`);
                }
                return { success: true, dataStatus: 'not-supported-yet' };
            }

            // Handle scope not authorized
            if (errorCode === 'scope_not_authorized' || errorMessage.includes('scope')) {
                console.warn(`[TikTok] Scope not authorized for account ${account.id}`);
                const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                    platform: 'tiktok',
                    account_id: account.id,
                    total_views: 0,
                    total_followers: 0,
                    data_status: 'needs-permission'
                });
                if (snapshotInsertError) {
                    console.warn(`[TikTok] Supabase insert failed: ${snapshotInsertError.message}`);
                }
                return { success: true, dataStatus: 'needs-permission' };
            }

            // Handle expired/invalid token
            if (errorCode === 'access_token_invalid' || errorMessage.includes('expired') || errorMessage.includes('invalid')) {
                const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                    platform: 'tiktok',
                    account_id: account.id,
                    total_views: 0,
                    total_followers: 0,
                    data_status: 'expired'
                });
                if (snapshotInsertError) {
                    console.warn(`[TikTok] Supabase insert failed: ${snapshotInsertError.message}`);
                }
                return { success: false, error: errorMessage, dataStatus: 'expired' };
            }

            // Generic error
            const { error: genericSnapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                platform: 'tiktok',
                account_id: account.id,
                total_views: 0,
                total_followers: 0,
                data_status: 'expired'
            });
            if (genericSnapshotInsertError) {
                console.warn(`[TikTok] Supabase insert failed: ${genericSnapshotInsertError.message}`);
            }
            return { success: false, error: errorMessage, dataStatus: 'expired' };
        }

        // Extract user data from response
        const userData = userInfoData.data?.user || {};
        const followerCount = userData.follower_count;
        const hasFollowerCount = followerCount !== undefined && followerCount !== null;

        console.log(`[TikTok] User info: hasFollowerCount=${hasFollowerCount}, display_name=${userData.display_name || 'unknown'}`);

        // Insert snapshot - if follower_count is available, it's real data; otherwise needs-permission
        if (hasFollowerCount) {
            const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                platform: 'tiktok',
                account_id: account.id,
                total_followers: followerCount,
                total_views: 0,
                data_status: 'real'
            });
            if (snapshotInsertError) {
                console.warn(`[TikTok] Supabase insert failed: ${snapshotInsertError.message}`);
            }
            console.log(`[TikTok] Account snapshot inserted: followers=${followerCount}`);
        } else {
            // follower_count not returned - user.info.stats scope may not be authorized
            console.warn(`[TikTok] follower_count not available for account ${account.id} - user.info.stats scope may be required`);
            const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
                platform: 'tiktok',
                account_id: account.id,
                total_followers: 0,
                total_views: 0,
                data_status: 'needs-permission'
            });
            if (snapshotInsertError) {
                console.warn(`[TikTok] Supabase insert failed: ${snapshotInsertError.message}`);
            }
        }

        // Step 2: Attempt to fetch video list (requires video.list scope)
        let videoListData: any = null;
        try {
            const videoListUrl = `https://open.tiktokapis.com/v2/video/list/?fields=id,title,cover_image_url,create_time,video_description`;
            const videoListRes = await fetch(videoListUrl, {
                method: 'POST', // TikTok video/list uses POST
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    max_count: 20
                })
            });
            videoListData = await videoListRes.json() as any;

            console.log(`[TikTok] Video list response status=${videoListRes.status}, hasData=${!!videoListData.data?.videos}`);

            // Check for unaudited app error on video list
            if (videoListData.error) {
                const vErrorCode = videoListData.error.code || '';
                const vErrorMessage = videoListData.error.message || '';
                console.warn(`[TikTok] Video list error: code=${vErrorCode}, message=${vErrorMessage}`);

                if (vErrorCode === 'unaudited_client_can_not_access_api' || vErrorMessage.includes('unaudited')) {
                    // Video list not available for unaudited apps - this is expected
                    console.warn(`[TikTok] Video list restricted for unaudited app - content analytics not available`);
                    videoListData = null;
                } else if (vErrorCode === 'scope_not_authorized') {
                    console.warn(`[TikTok] video.list scope not authorized for account ${account.id}`);
                    videoListData = null;
                }
            }
        } catch (videoListErr: any) {
            console.warn(`[TikTok] Video list fetch exception: ${videoListErr.message || 'Unknown error'}`);
            videoListData = null;
        }

        // Step 3: Process videos if available
        if (videoListData?.data?.videos && Array.isArray(videoListData.data.videos)) {
            const videos = videoListData.data.videos;
            let contentUpsertCount = 0;

            console.log(`[TikTok] Processing ${videos.length} videos for content analytics`);

            for (const video of videos) {
                let views = 0;
                let likes = 0;
                let comments = 0;
                let shares = 0;
                let contentDataStatus = 'real';

                // Step 4: Attempt to fetch video metrics (may require additional scopes)
                try {
                    const videoQueryUrl = `https://open.tiktokapis.com/v2/video/query/?fields=id,title,view_count,like_count,comment_count,share_count`;
                    const videoQueryRes = await fetch(videoQueryUrl, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            filters: {
                                video_ids: [video.id]
                            }
                        })
                    });
                    const videoQueryData = await videoQueryRes.json() as any;

                    if (videoQueryData.data?.videos?.[0]) {
                        const videoMetrics = videoQueryData.data.videos[0];
                        views = videoMetrics.view_count || 0;
                        likes = videoMetrics.like_count || 0;
                        comments = videoMetrics.comment_count || 0;
                        shares = videoMetrics.share_count || 0;
                    } else if (videoQueryData.error) {
                        // Metrics not available - mark as partial
                        contentDataStatus = 'partial';
                    }
                } catch (metricsErr) {
                    // Metrics fetch failed - still insert with basic info
                    contentDataStatus = 'partial';
                }

                // Use title if available, otherwise truncate description
                const title = video.title || (video.video_description ? video.video_description.substring(0, 100) : null);

                // Convert create_time (unix timestamp) to ISO string if present
                let postedAt = null;
                if (video.create_time) {
                    postedAt = new Date(video.create_time * 1000).toISOString();
                }

                // Upsert content analytics
                const { error: upsertError } = await supabase.from("content_platform_analytics").upsert({
                    platform: 'tiktok',
                    account_id: account.id,
                    external_content_id: video.id,
                    title: title,
                    thumbnail_url: video.cover_image_url || null,
                    posted_at: postedAt,
                    views: views,
                    likes: likes,
                    comments: comments,
                    data_status: contentDataStatus
                }, { onConflict: 'account_id,external_content_id' });

                if (upsertError) {
                    console.warn(`[TikTok] Supabase insert failed: ${upsertError.message}`);
                } else {
                    contentUpsertCount++;
                }
            }

            console.log(`[TikTok] Content analytics upserted: ${contentUpsertCount}/${videos.length} items for account ${account.id}`);
        }

        return { success: true, dataStatus: hasFollowerCount ? 'real' : 'needs-permission' };

    } catch (e: any) {
        const errorMsg = e.message || 'Unknown exception';
        console.error(`[TikTok] Exception during analytics fetch for account ${account.id}: ${errorMsg}`);

        // Insert snapshot with error status
        const { error: snapshotInsertError } = await supabase.from("platform_analytics_snapshots").insert({
            platform: 'tiktok',
            account_id: account.id,
            total_views: 0,
            total_followers: 0,
            data_status: 'expired'
        });
        if (snapshotInsertError) {
            console.warn(`[TikTok] Supabase insert failed: ${snapshotInsertError.message}`);
        }

        return { success: false, error: errorMsg, dataStatus: 'expired' };
    }
}

app.post("/api/analytics/refresh", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const { data: accounts } = await supabase.from("connected_accounts").select("*").eq("status", "active");
        
        if (!accounts || accounts.length === 0) {
            return res.json({ message: "No active accounts connected", refreshed: 0 });
        }

        let refreshCount = 0;
        let errors: string[] = [];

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
            } else if (account.platform === 'instagram') {
                // Instagram: Use Facebook Graph API for real analytics
                const result = await fetchInstagramAnalytics(account);
                if (result.success) {
                    refreshCount++;
                } else if (result.error) {
                    errors.push(`Instagram Error: ${result.error}`);
                }
            } else if (account.platform === 'facebook_reels') {
                // Facebook Reels: Use Facebook Graph API for real analytics
                const result = await fetchFacebookReelsAnalytics(account);
                if (result.success) {
                    refreshCount++;
                } else if (result.error) {
                    errors.push(`Facebook Reels Error: ${result.error}`);
                }
            } else if (account.platform === 'tiktok') {
                // TikTok: Use TikTok Creator Tools API for real analytics
                // Note: Limited analytics available for unaudited apps
                const result = await fetchTikTokAnalytics(account);
                if (result.success) {
                    refreshCount++;
                } else if (result.error) {
                    errors.push(`TikTok Error: ${result.error}`);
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

// --- Real Video Upload to Supabase Storage ---
//
// Replaces the previous client-only simulated upload. The frontend posts the
// raw video file here; we stream it into the Supabase Storage 'videos'
// bucket using the service-role admin client (bypasses RLS), then return the
// resulting public URL. UploadCenter -> store -> scheduled_uploads.video_url
// then carries that real URL through the existing publish pipeline, and the
// PR #11 simulated-URL guard correctly lets it through because it no longer
// matches assets.clipforge.ai/v/*.
const VIDEO_BUCKET = "videos";
let videoBucketReady = false;

async function ensureVideoBucket() {
  if (videoBucketReady || !supabase) return;
  try {
    const { data: existing } = await supabase.storage.getBucket(VIDEO_BUCKET);
    if (existing) {
      videoBucketReady = true;
      return;
    }
    const { error } = await supabase.storage.createBucket(VIDEO_BUCKET, {
      public: true,
      fileSizeLimit: 524288000, // 500MB, matches client cap
    });
    // 'already exists' is fine here — happens when two requests race.
    if (error && !/already exists|duplicate/i.test(error.message || "")) {
      throw error;
    }
    videoBucketReady = true;
  } catch (e: any) {
    console.error("[STORAGE] Failed to ensure video bucket:", e?.message || e);
    throw e;
  }
}

const videoUpload = multer({
  dest: "uploads/",
  limits: { fileSize: 500 * 1024 * 1024 },
});

app.post("/api/storage/upload", videoUpload.single("video"), async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const file = req.file;
  if (!file) return res.status(400).json({ error: "No video file provided" });

  const cleanup = () => {
    try { fs.unlinkSync(file.path); } catch { /* best effort */ }
  };

  try {
    await ensureVideoBucket();

    const ext = (file.originalname.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
    const objectPath = `v/${uniqueId}.${ext}`;

    const buffer = fs.readFileSync(file.path);
    const { error: uploadError } = await supabase.storage
      .from(VIDEO_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.mimetype || "video/mp4",
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { data: pub } = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(objectPath);
    cleanup();

    if (!pub?.publicUrl) {
      return res.status(500).json({ error: "Upload succeeded but public URL was not returned" });
    }
    res.json({ url: pub.publicUrl, path: objectPath });
  } catch (e: any) {
    cleanup();
    console.error("[STORAGE] Upload error:", e?.message || e);
    res.status(500).json({ error: e?.message || "Upload failed" });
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
    // Block deletion only while actively uploading to avoid orphaned state.
    // Published/failed/queued rows can be safely removed from the web app
    // queue — this does NOT unpublish anything from YouTube/TikTok/IG.
    const { data: current } = await supabase.from("scheduled_uploads").select("status").eq("id", req.params.id).single();
    if (current?.status === 'uploading') {
      return res.status(400).json({ error: "Cannot remove while upload is in progress. Please wait until it completes or fails." });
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

// --- Instagram/Meta OAuth Configuration ---
const META_APP_ID = process.env.META_APP_ID;
const META_APP_SECRET = process.env.META_APP_SECRET;
const INSTAGRAM_REDIRECT_URI = process.env.INSTAGRAM_REDIRECT_URI;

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
    // 'video.publish' is required for the Direct Post flow used by
    // publishToTikTok() — it lets the post land directly on the creator's
    // profile instead of in the TikTok Inbox / drafts. Existing tokens that
    // were issued before this change won't have it; the publish path detects
    // that and asks the operator to reconnect.
    url += "&scope=user.info.basic,video.list,video.publish";
    url += "&response_type=code";
    url += `&redirect_uri=${encodeURIComponent(TIKTOK_REDIRECT_URI || "")}`;
    url += `&state=${csrfState}`;
    
    res.redirect(url);
});

app.get("/api/auth/tiktok/callback", async (req, res) => {
    const { code, state } = req.query;
    
    if (!code) {
        return res.redirect("/app/accounts?error=tiktok_auth_failed");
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
            return res.redirect("/app/accounts?error=tiktok_token_failed");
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
            return res.redirect("/app/accounts?error=tiktok_profile_failed");
        }

        if (!supabase) {
            console.error("TikTok save skipped: supabase client not initialized");
            return res.redirect("/app/accounts?error=tiktok_save_failed");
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
            return res.redirect("/app/accounts?error=tiktok_save_failed");
        }
        console.log("TikTok Supabase upsert result:", upsertResult);

        res.redirect("/app/accounts?success=tiktok_connected");
    } catch (e) {
        console.error("TikTok Auth Error:", e);
        res.redirect("/app/accounts?error=tiktok_exception");
    }
});

// --- Instagram/Meta Auth Endpoints ---

app.get("/api/auth/instagram", (req, res) => {
    if (!META_APP_ID || !INSTAGRAM_REDIRECT_URI) {
        console.error("[Instagram] OAuth not configured: META_APP_ID or INSTAGRAM_REDIRECT_URI missing");
        return res.redirect("/app/accounts?error=instagram_not_configured");
    }

    // Instagram OAuth uses the Facebook/Meta authorization dialog
    // Required scopes for Instagram Reels: instagram_basic, instagram_content_publish, pages_show_list
    const scopes = "instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement";
    const state = Math.random().toString(36).substring(2) + Date.now().toString(36);

    const authUrl = `https://www.facebook.com/v21.0/dialog/oauth`
        + `?client_id=${META_APP_ID}`
        + `&redirect_uri=${encodeURIComponent(INSTAGRAM_REDIRECT_URI)}`
        + `&scope=${encodeURIComponent(scopes)}`
        + `&response_type=code`
        + `&state=${state}`;

    console.log("[Instagram] Redirecting to Meta OAuth:", authUrl);
    res.redirect(authUrl);
});

app.get("/api/auth/instagram/callback", async (req, res) => {
    const { code, error: oauthError, error_description } = req.query;

    if (oauthError || !code) {
        console.error("[Instagram] OAuth denied or no code:", oauthError, error_description);
        return res.redirect(`/app/accounts?error=instagram_auth_denied&detail=${encodeURIComponent(String(error_description || oauthError || 'unknown'))}`);
    }

    if (!META_APP_ID || !META_APP_SECRET || !INSTAGRAM_REDIRECT_URI) {
        console.error("[Instagram] Missing env vars for token exchange");
        return res.redirect("/app/accounts?error=instagram_not_configured");
    }

    try {
        // 1. Exchange code for short-lived access token
        console.log("[Instagram] Exchanging code for access token...");
        const tokenRes = await fetch(
            `https://graph.facebook.com/v21.0/oauth/access_token`
            + `?client_id=${META_APP_ID}`
            + `&redirect_uri=${encodeURIComponent(INSTAGRAM_REDIRECT_URI)}`
            + `&client_secret=${META_APP_SECRET}`
            + `&code=${code}`,
            { method: "GET" }
        );
        const tokenData: any = await tokenRes.json();

        if (tokenData.error || !tokenData.access_token) {
            console.error("[Instagram] Token exchange failed:", tokenData.error || tokenData);
            return res.redirect(`/app/accounts?error=instagram_token_failed&detail=${encodeURIComponent(tokenData.error?.message || 'Token exchange failed')}`);
        }

        const shortLivedToken = tokenData.access_token;
        console.log("[Instagram] Short-lived token obtained successfully");

        // 2. Exchange for long-lived token (60 days)
        console.log("[Instagram] Exchanging for long-lived token...");
        const longLivedRes = await fetch(
            `https://graph.facebook.com/v21.0/oauth/access_token`
            + `?grant_type=fb_exchange_token`
            + `&client_id=${META_APP_ID}`
            + `&client_secret=${META_APP_SECRET}`
            + `&fb_exchange_token=${shortLivedToken}`,
            { method: "GET" }
        );
        const longLivedData: any = await longLivedRes.json();

        let accessToken = shortLivedToken;
        let expiresIn = 3600; // default 1 hour for short-lived
        if (longLivedData.access_token) {
            accessToken = longLivedData.access_token;
            expiresIn = longLivedData.expires_in || 5184000; // 60 days default
            console.log("[Instagram] Long-lived token obtained, expires in", expiresIn, "seconds");
        } else {
            console.warn("[Instagram] Long-lived token exchange failed, using short-lived token:", longLivedData.error);
        }

        // 3. Get user's Facebook Pages to find linked Instagram account
        console.log("[Instagram] Fetching Facebook Pages...");
        const pagesRes = await fetch(
            `https://graph.facebook.com/v21.0/me/accounts?access_token=${accessToken}`,
            { method: "GET" }
        );
        const pagesData: any = await pagesRes.json();

        if (!pagesData.data || pagesData.data.length === 0) {
            console.error("[Instagram] No Facebook Pages found for this user");
            return res.redirect("/app/accounts?error=instagram_no_pages&detail=" + encodeURIComponent("No Facebook Pages found. Instagram Business/Creator accounts must be linked to a Facebook Page."));
        }

        // 4. Find the Instagram Business/Creator Account linked to Facebook Pages
        // We check both `instagram_business_account` and `connected_instagram_account`
        // fields. The former covers Business accounts, the latter covers Creator accounts
        // that may not expose the business field.
        let igAccountId: string | null = null;
        let igUsername: string | null = null;
        let igProfilePic: string | null = null;
        let linkedPageId: string | null = null;
        let discoveryField: string | null = null;
        let pageAccessTokenUsed: string | null = null;
        const checkedPageNames: string[] = [];
        let graphApiErrors: string[] = [];

        for (const page of pagesData.data) {
            checkedPageNames.push(page.name || page.id);
            // Use the page access token if available from /me/accounts, fall back to user token
            const pageToken = page.access_token || accessToken;
            const hasPageToken = !!page.access_token;
            console.log(`[Instagram] Checking page: ${page.name} (${page.id}), has page access_token: ${hasPageToken}`);

            try {
                const igRes = await fetch(
                    `https://graph.facebook.com/v23.0/${page.id}?fields=name,instagram_business_account,connected_instagram_account&access_token=${pageToken}`,
                    { method: "GET" }
                );
                const igData: any = await igRes.json();

                // Log the full response excluding access tokens for debugging
                const safeLog = { ...igData };
                if (safeLog.access_token) safeLog.access_token = '[REDACTED]';
                console.log(`[Instagram] Graph API response for page ${page.name} (${page.id}):`, JSON.stringify(safeLog));
                console.log(`[Instagram]   instagram_business_account exists: ${!!igData.instagram_business_account?.id}`);
                console.log(`[Instagram]   connected_instagram_account exists: ${!!igData.connected_instagram_account?.id}`);

                if (igData.error) {
                    const errMsg = `Page "${page.name}": ${igData.error.message || JSON.stringify(igData.error)}`;
                    graphApiErrors.push(errMsg);
                    console.warn(`[Instagram] Graph API error for page ${page.name}:`, igData.error);
                    continue;
                }

                // Primary: check instagram_business_account
                if (igData.instagram_business_account?.id) {
                    igAccountId = igData.instagram_business_account.id;
                    linkedPageId = page.id;
                    discoveryField = 'instagram_business_account';
                    pageAccessTokenUsed = pageToken;
                    console.log(`[Instagram] Found IG account via instagram_business_account: ${igAccountId} on page ${page.name}`);
                    break;
                }

                // Fallback: check connected_instagram_account
                if (igData.connected_instagram_account?.id) {
                    igAccountId = igData.connected_instagram_account.id;
                    linkedPageId = page.id;
                    discoveryField = 'connected_instagram_account';
                    pageAccessTokenUsed = pageToken;
                    console.log(`[Instagram] Found IG account via connected_instagram_account: ${igAccountId} on page ${page.name}`);
                    break;
                }
            } catch (pageErr: any) {
                const errMsg = `Page "${page.name}": fetch error - ${pageErr.message || 'unknown'}`;
                graphApiErrors.push(errMsg);
                console.error(`[Instagram] Error fetching IG account for page ${page.name}:`, pageErr.message);
                continue;
            }
        }

        if (!igAccountId) {
            const pageCount = pagesData.data.length;
            const pageNamesList = checkedPageNames.join(', ');
            const errorSummary = graphApiErrors.length > 0
                ? ` Graph API errors: ${graphApiErrors.join('; ')}`
                : '';
            const detailMessage = `Facebook Pages found (${pageCount}): ${pageNamesList}, but no instagram_business_account or connected_instagram_account was returned by Meta Graph API.${errorSummary}`;
            console.error(`[Instagram] ${detailMessage}`);
            return res.redirect("/app/accounts?error=instagram_no_business_account&detail=" + encodeURIComponent(detailMessage));
        }

        console.log(`[Instagram] Discovery complete: IG account ${igAccountId} found via '${discoveryField}' on page ${linkedPageId}`);

        // 5. Fetch Instagram account info using the page access token
        //    This step is optional — if it fails we still save with fallback values.
        const tokenForIgInfo = pageAccessTokenUsed || accessToken;
        console.log("[Instagram] Fetching Instagram account info...");
        try {
            const igInfoRes = await fetch(
                `https://graph.facebook.com/v23.0/${igAccountId}?fields=id,username,name,profile_picture_url&access_token=${tokenForIgInfo}`,
                { method: "GET" }
            );
            const igInfo: any = await igInfoRes.json();

            if (igInfo.error) {
                console.warn("[Instagram] Profile fetch returned error (non-fatal):", igInfo.error.message || JSON.stringify(igInfo.error));
            } else {
                igUsername = igInfo.username || igInfo.name || "Instagram Account";
                igProfilePic = igInfo.profile_picture_url || null;
            }
        } catch (profileErr: any) {
            console.warn("[Instagram] Profile fetch failed (non-fatal), using fallback values:", profileErr.message || 'unknown');
        }
        // Ensure fallback values
        if (!igUsername) igUsername = "Instagram Account";
        console.log(`[Instagram] Account info: @${igUsername}, profilePic: ${igProfilePic ? 'yes' : 'none'}`);

        // 6. Save to Supabase
        if (!supabase) {
            console.error("[Instagram] Supabase not initialized, cannot save account");
            return res.redirect("/app/accounts?error=instagram_save_failed");
        }

        // Clean up any placeholder rows
        await supabase
            .from("connected_accounts")
            .delete()
            .eq("platform", "instagram")
            .is("access_token", null);

        // Use only columns that exist in connected_accounts (matching YouTube/TikTok schema):
        // platform, account_name, access_token, refresh_token, expires_at, status, external_id
        const upsertPayload = {
            platform: "instagram",
            account_name: `@${igUsername}`,
            access_token: accessToken,
            refresh_token: null, // Meta long-lived tokens don't use refresh_token; they get refreshed via endpoint
            expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
            status: "active",
            external_id: igAccountId,
        };

        console.log("[Instagram] Upsert payload keys:", Object.keys(upsertPayload).join(', '));

        const upsertResult = await supabase
            .from("connected_accounts")
            .upsert(upsertPayload, { onConflict: "external_id" });

        if (upsertResult.error) {
            console.error("[Instagram] Supabase upsert failed:");
            console.error("[Instagram]   message:", upsertResult.error.message);
            console.error("[Instagram]   code:", upsertResult.error.code || 'none');
            console.error("[Instagram]   details:", upsertResult.error.details || 'none');
            console.error("[Instagram]   hint:", upsertResult.error.hint || 'none');
            console.error("[Instagram]   payload keys sent:", Object.keys(upsertPayload).join(', '));
            return res.redirect("/app/accounts?error=instagram_save_failed&detail=" + encodeURIComponent(upsertResult.error.message));
        }

        console.log("[Instagram] Account saved successfully");
        res.redirect("/app/accounts?success=instagram_connected");
    } catch (e: any) {
        console.error("[Instagram] Auth Error:", e);
        res.redirect(`/app/accounts?error=instagram_exception&detail=${encodeURIComponent(e.message || 'Unknown error')}`);
    }
});

// --- Instagram Token Refresh Endpoint ---
// Meta long-lived tokens can be refreshed (valid tokens that are at least 24h old and not expired)
app.post("/api/auth/instagram/refresh", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase not initialized" });

    try {
        const { data: account, error } = await supabase
            .from("connected_accounts")
            .select("*")
            .eq("platform", "instagram")
            .single();

        if (error || !account) {
            return res.status(404).json({ error: "No Instagram account found" });
        }

        if (!account.access_token) {
            return res.status(400).json({ error: "No access token to refresh" });
        }

        // Check if token is expired
        const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
        const isExpired = expiresAt > 0 && expiresAt < Date.now();

        if (isExpired) {
            // Token is expired, user must re-authenticate
            await supabase
                .from("connected_accounts")
                .update({ status: "expired" })
                .eq("id", account.id);
            return res.status(401).json({ error: "Token expired. Please reconnect your Instagram account.", needsReconnect: true });
        }

        // Refresh the long-lived token
        const refreshRes = await fetch(
            `https://graph.facebook.com/v21.0/oauth/access_token`
            + `?grant_type=fb_exchange_token`
            + `&client_id=${META_APP_ID}`
            + `&client_secret=${META_APP_SECRET}`
            + `&fb_exchange_token=${account.access_token}`,
            { method: "GET" }
        );
        const refreshData: any = await refreshRes.json();

        if (refreshData.error || !refreshData.access_token) {
            console.error("[Instagram] Token refresh failed:", refreshData.error);
            // Mark as expired if refresh fails
            await supabase
                .from("connected_accounts")
                .update({ status: "expired" })
                .eq("id", account.id);
            return res.status(401).json({ error: "Token refresh failed. Please reconnect.", needsReconnect: true });
        }

        // Update the token
        const newExpiresIn = refreshData.expires_in || 5184000;
        await supabase
            .from("connected_accounts")
            .update({
                access_token: refreshData.access_token,
                expires_at: new Date(Date.now() + newExpiresIn * 1000).toISOString(),
                status: "active",
            })
            .eq("id", account.id);

        console.log("[Instagram] Token refreshed successfully, new expiry:", newExpiresIn, "seconds");
        res.json({ success: true, expiresIn: newExpiresIn });
    } catch (e: any) {
        console.error("[Instagram] Token refresh error:", e);
        res.status(500).json({ error: e.message });
    }
});

// --- Facebook Reels Auth Endpoints ---
// Reuses the same Meta OAuth infrastructure but saves a SEPARATE connected_accounts
// row with platform='facebook_reels'. The external_id is the Facebook Page ID and
// the access_token is the Page access token (not the user token).
//
// Page selection rules (introduced in PR #40):
//   - 0 Pages          -> redirect with error
//   - exactly 1 Page   -> auto-connect, no UI prompt (backwards compatible)
//   - 2+ Pages         -> stash the user token + Pages list in
//                         pendingFacebookPageSelections under a short-lived
//                         selection token, redirect the browser to
//                         /app/accounts?facebook_reels_select_page=<token>, and
//                         let the frontend's FacebookPageSelectionModal call
//                         /api/auth/facebook-reels/finalize once the user
//                         picks a Page.
//
// We deliberately do NOT pick the first Page when there's more than one —
// that was the bug Pre-#40 (auto-connecting to whatever Page Meta returned
// first, which was usually the IG-linked Page rather than the operator's
// intended FB Reels Page).

interface PendingFacebookPage {
    id: string;
    name: string;
    access_token?: string;
}

interface PendingFacebookSelection {
    userAccessToken: string;
    pages: PendingFacebookPage[];
    expiresAt: number;
}

const pendingFacebookPageSelections = new Map<string, PendingFacebookSelection>();
const FB_PAGE_SELECTION_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Periodically purge expired entries so the map can't grow unbounded if a
// user starts an OAuth flow and never finishes it.
setInterval(() => {
    const now = Date.now();
    for (const [token, entry] of pendingFacebookPageSelections.entries()) {
        if (entry.expiresAt < now) pendingFacebookPageSelections.delete(token);
    }
}, 60_000).unref?.();

function generatePageSelectionToken(): string {
    // Concatenate two Math.random() segments + timestamp for a low-collision,
    // non-cryptographic token. The selection map is keyed by this string and
    // single-use, so this is acceptable for the 10-minute window.
    return (
        Math.random().toString(36).substring(2) +
        Math.random().toString(36).substring(2) +
        Date.now().toString(36)
    );
}

/**
 * Persist a Facebook Reels connected_accounts row using a Page object pulled
 * from /me/accounts. Used by both the auto-connect (single page) branch of
 * the OAuth callback AND the user-selected branch via /finalize, so the
 * persistence shape stays in lockstep across both paths.
 */
async function saveFacebookReelsAccount(
    page: PendingFacebookPage,
    userAccessTokenFallback: string
): Promise<{ pageId: string; pageName: string }> {
    if (!supabase) throw new Error("Supabase is not initialized");

    const pageId = page.id;
    const pageName = page.name || "Facebook Page";
    const pageAccessToken = page.access_token || userAccessTokenFallback;

    // Clean up old placeholder rows that never finalized a token. Keeps
    // the table tidy if the user retries OAuth multiple times.
    await supabase
        .from("connected_accounts")
        .delete()
        .eq("platform", "facebook_reels")
        .is("access_token", null);

    const upsertPayload = {
        platform: "facebook_reels",
        account_name: pageName,
        access_token: pageAccessToken,
        refresh_token: null,
        // Page tokens issued via /me/accounts are typically long-lived
        // (~60 days). We surface that as expires_at for parity with other
        // connected_accounts rows; the publisher refreshes lazily on use.
        expires_at: new Date(Date.now() + 5184000 * 1000).toISOString(),
        status: "active",
        external_id: pageId,
    };

    const upsertResult = await supabase
        .from("connected_accounts")
        .upsert(upsertPayload, { onConflict: "external_id" });

    if (upsertResult.error) {
        throw new Error(
            `Supabase upsert failed: ${upsertResult.error.message}`
        );
    }

    return { pageId, pageName };
}

app.get("/api/auth/facebook-reels", (req, res) => {
    if (!META_APP_ID || !INSTAGRAM_REDIRECT_URI) {
        console.error("[FacebookReels] OAuth not configured: META_APP_ID missing");
        return res.redirect("/app/accounts?error=facebook_reels_not_configured");
    }

    // We reuse the same Meta app but with a dedicated redirect URI path
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const host = req.get("host");
    const origin = process.env.APP_URL || `${protocol}://${host}`;
    const redirectUri = `${origin}/api/auth/facebook-reels/callback`;

    // Required scopes for Facebook Reels: pages_show_list, pages_read_engagement, pages_manage_posts
    // Note: publish_video was removed because it is invalid for this app configuration and blocks
    // the OAuth login entirely. If Meta rejects actual publishing due to missing permissions,
    // the Graph API error will surface during publishToFacebookReels() instead.
    const scopes = "pages_show_list,pages_read_engagement,pages_manage_posts";
    const state = Math.random().toString(36).substring(2) + Date.now().toString(36);

    const authUrl = `https://www.facebook.com/v23.0/dialog/oauth`
        + `?client_id=${META_APP_ID}`
        + `&redirect_uri=${encodeURIComponent(redirectUri)}`
        + `&scope=${encodeURIComponent(scopes)}`
        + `&response_type=code`
        + `&state=${state}`;

    console.log("[FacebookReels] Redirecting to Meta OAuth:", authUrl);
    res.redirect(authUrl);
});

app.get("/api/auth/facebook-reels/callback", async (req, res) => {
    const { code, error: oauthError, error_description } = req.query;

    if (oauthError || !code) {
        console.error("[FacebookReels] OAuth denied or no code:", oauthError, error_description);
        return res.redirect(`/app/accounts?error=facebook_reels_auth_denied`);
    }

    if (!META_APP_ID || !META_APP_SECRET) {
        return res.redirect("/app/accounts?error=facebook_reels_not_configured");
    }

    const protocol = req.headers["x-forwarded-proto"] || "https";
    const host = req.get("host");
    const origin = process.env.APP_URL || `${protocol}://${host}`;
    const redirectUri = `${origin}/api/auth/facebook-reels/callback`;

    try {
        // 1. Exchange code for short-lived token
        console.log("[FacebookReels] Exchanging code for access token...");
        const tokenRes = await fetch(
            `https://graph.facebook.com/v23.0/oauth/access_token`
            + `?client_id=${META_APP_ID}`
            + `&redirect_uri=${encodeURIComponent(redirectUri)}`
            + `&client_secret=${META_APP_SECRET}`
            + `&code=${code}`,
            { method: "GET" }
        );
        const tokenData: any = await tokenRes.json();

        if (tokenData.error || !tokenData.access_token) {
            console.error("[FacebookReels] Token exchange failed:", tokenData.error || tokenData);
            return res.redirect(`/app/accounts?error=facebook_reels_token_failed`);
        }

        const userAccessToken = tokenData.access_token;
        console.log("[FacebookReels] User access token obtained");

        // 2. Get user's Facebook Pages with page access tokens
        console.log("[FacebookReels] Fetching Facebook Pages...");
        const pagesRes = await fetch(
            `https://graph.facebook.com/v23.0/me/accounts?access_token=${userAccessToken}`,
            { method: "GET" }
        );
        const pagesData: any = await pagesRes.json();

        if (!pagesData.data || pagesData.data.length === 0) {
            console.error("[FacebookReels] No Facebook Pages found");
            return res.redirect("/app/accounts?error=facebook_reels_no_pages");
        }

        const pagesCount = pagesData.data.length;
        console.log(`[FacebookReels] Pages returned: ${pagesCount}`);

        // 3a. Single-page case: auto-connect (preserves the legacy single-Page UX
        //     so users with one Page never see a redundant selection prompt).
        if (pagesCount === 1) {
            const page = pagesData.data[0];
            try {
                const saved = await saveFacebookReelsAccount(
                    {
                        id: page.id,
                        name: page.name,
                        access_token: page.access_token,
                    },
                    userAccessToken
                );
                console.log(
                    `[FacebookReels] Auto-selected (only Page available): ` +
                    `${saved.pageName} (${saved.pageId}) [auto=true]`
                );
                return res.redirect("/app/accounts?success=facebook_reels_connected");
            } catch (saveErr: any) {
                console.error(
                    "[FacebookReels] Save failed during auto-connect:",
                    saveErr?.message || saveErr
                );
                return res.redirect("/app/accounts?error=facebook_reels_save_failed");
            }
        }

        // 3b. Multi-page case: stash a redacted view of the Pages list keyed
        //     by a short-lived selection token, then redirect the user to the
        //     Settings page with the token. The frontend's selection modal
        //     fetches /api/auth/facebook-reels/pending/:token to render the
        //     list and POSTs /api/auth/facebook-reels/finalize once the user
        //     picks a Page. We never expose Page access tokens to the
        //     frontend — those stay server-side and are only used by
        //     saveFacebookReelsAccount() during /finalize.
        const selectionToken = generatePageSelectionToken();
        const stashedPages: PendingFacebookPage[] = pagesData.data.map((p: any) => ({
            id: String(p.id),
            name: typeof p.name === "string" && p.name.length > 0 ? p.name : "Facebook Page",
            access_token: typeof p.access_token === "string" ? p.access_token : undefined,
        }));
        pendingFacebookPageSelections.set(selectionToken, {
            userAccessToken,
            pages: stashedPages,
            expiresAt: Date.now() + FB_PAGE_SELECTION_TTL_MS,
        });
        console.log(
            `[FacebookReels] ${pagesCount} Pages returned — awaiting user selection. ` +
            `tokenPrefix=${selectionToken.slice(0, 6)}... ttlMinutes=${
                FB_PAGE_SELECTION_TTL_MS / 60_000
            }`
        );
        return res.redirect(
            `/app/accounts?facebook_reels_select_page=${selectionToken}`
        );
    } catch (e: any) {
        console.error("[FacebookReels] Auth Error:", e);
        res.redirect(`/app/accounts?error=facebook_reels_exception`);
    }
});

// --- Facebook Reels: list Pages awaiting user selection -----------------
// Returns the pending Pages list (id + name only — never the Page access
// token). The frontend modal renders this so the user can pick which Page
// to connect for Facebook Reels publishing.
app.get("/api/auth/facebook-reels/pending/:token", (req, res) => {
    const { token } = req.params;
    const entry = token ? pendingFacebookPageSelections.get(token) : null;
    if (!entry) {
        return res.status(404).json({
            error: "Page selection has expired or was not found. Please reconnect Facebook Reels.",
        });
    }
    if (entry.expiresAt < Date.now()) {
        pendingFacebookPageSelections.delete(token);
        return res.status(410).json({
            error: "Page selection expired. Please reconnect Facebook Reels.",
        });
    }
    res.json({
        pages: entry.pages.map((p) => ({ id: p.id, name: p.name })),
        expiresAt: new Date(entry.expiresAt).toISOString(),
    });
});

// --- Facebook Reels: finalize manual Page selection ---------------------
// Body: { token: string, pageId: string }
// Persists the connected_accounts row using the Page access token already
// obtained during OAuth and consumes the pending selection (single-use).
app.post("/api/auth/facebook-reels/finalize", async (req, res) => {
    const { token, pageId } = req.body || {};
    if (typeof token !== "string" || typeof pageId !== "string") {
        return res.status(400).json({ error: "Missing token or pageId" });
    }

    const entry = pendingFacebookPageSelections.get(token);
    if (!entry) {
        return res.status(404).json({
            error: "Page selection has expired or was not found. Please reconnect Facebook Reels.",
        });
    }
    if (entry.expiresAt < Date.now()) {
        pendingFacebookPageSelections.delete(token);
        return res.status(410).json({
            error: "Page selection expired. Please reconnect Facebook Reels.",
        });
    }

    const page = entry.pages.find((p) => p.id === pageId);
    if (!page) {
        return res.status(400).json({
            error: "Selected Page not found in pending selection.",
        });
    }

    try {
        const saved = await saveFacebookReelsAccount(page, entry.userAccessToken);
        // Single-use: consume the entry whether or not the user reconnects.
        pendingFacebookPageSelections.delete(token);
        console.log(
            `[FacebookReels] User-selected Page saved: ` +
            `${saved.pageName} (${saved.pageId}) [auto=false] ` +
            `availablePages=${entry.pages.length}`
        );
        return res.json({
            success: true,
            pageId: saved.pageId,
            pageName: saved.pageName,
        });
    } catch (saveErr: any) {
        console.error(
            "[FacebookReels] Save failed during user-selected finalize:",
            saveErr?.message || saveErr
        );
        return res.status(500).json({
            error: "Failed to save selected Facebook Page. Please try again.",
        });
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

    // Instagram Readiness
    health.instagram = {
        status: !!META_APP_ID && !!META_APP_SECRET ? "auth_prepared" : "missing_config"
    };

    res.json(health);
});

async function startServer() {
  try {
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
