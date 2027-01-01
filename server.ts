/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import rateLimit from "express-rate-limit";
import dns from "dns/promises";
import net from "net";
import { Transform } from "stream";
import path from "path";
import { createServer as createViteServer } from "vite";
import { google } from "googleapis";
import { createClient } from "@supabase/supabase-js";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import multer from "multer";
import dotenv from "dotenv";
import fs from "fs";
import fetch from "node-fetch";
import { classifyPublishError } from "./src/lib/classifyPublishError";

dotenv.config();

const app = express();

// --- P1 (H1) upload validation: shared by both multer instances --------
// Defined up here because the multer instances below are created at
// module load and reference these (const TDZ — they must exist first).
const VIDEO_MAX_BYTES = 100 * 1024 * 1024; // 100 MB cap (multer + bucket)
const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);
const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov"]);

// Multer file filter: allowlist MIME + extension. Magic bytes are checked
// again after the file lands on disk (see checkVideoMagicBytes in the P1
// block below) because the MIME header is sender-controlled.
function videoFileFilter(_req: any, file: any, cb: any) {
  const mime = String(file.mimetype || "").toLowerCase();
  const ext = (String(file.originalname || "").split(".").pop() || "").toLowerCase();
  if (!ALLOWED_VIDEO_MIME_TYPES.has(mime) || !ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
    const err: any = new Error(
      `Unsupported video type (mime=${mime || "none"}, ext=${ext || "none"}). Allowed: mp4, webm, mov.`
    );
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
}

// FIX (free Fly.io redeploy): jangan hardcode 3000 — Fly/Railway/Render
// menyuntik port lewat env PORT dan healthcheck ke port itu. Kalau tetap
// 3000, healthcheck gagal dan deploy dianggap mati.
const PORT = Number(process.env.PORT || 3000);
// P1 (H5): Fly terminates TLS in front of the app, so the real client IP
// only arrives via X-Forwarded-For. Trust exactly one proxy hop so the
// rate limiters below key on the real IP instead of Fly's edge IP.
app.set("trust proxy", 1);
const upload = multer({
  dest: 'uploads/',
  // P1 (H1): the generic upload multer previously had NO size limit at all.
  // Same 100MB cap + video-only filter as the storage upload path.
  limits: { fileSize: VIDEO_MAX_BYTES },
  fileFilter: videoFileFilter,
});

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

app.disable("x-powered-by");

// v1.8.2: gzip compression for every response (static assets + API
// JSON). On slow connections the JS bundle was the main reason Chrome's
// loading placeholder hung before the boot splash could paint — gzip
// cuts text responses by ~70%. Placed before helmet/static/routes so it
// wraps everything; the `compression` filter skips already-compressed
// types (images/video) and tiny responses automatically. Brotli is NOT
// included: the `compression` package is gzip/deflate only, and a custom
// brotli layer is not worth the risk — gzip already covers the win.
app.use(compression());
// 2026-12-04 (v1.4.3, issues #4/#6): helmet()'s DEFAULT CSP is
// `img-src 'self' data:` and media falls back to `default-src 'self'`,
// so the browser blocked EVERY external image/video the app renders:
// YouTube avatars (yt3.ggpht.com) + video thumbnails (i.ytimg.com),
// TikTok/IG/FB avatars + covers, and Supabase Storage media. That is why
// Analytics avatars + Top-videos thumbnails showed broken-image icons and
// Library/Queue video previews stayed blank. Widen img-src/media-src to
// the hosts this app actually loads from; everything else keeps helmet's
// defaults (verified live: the old header was
// `img-src 'self' data:` on every response).
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "img-src": [
          "'self'",
          "data:",
          "blob:",
          "https://i.ytimg.com", // YouTube video thumbnails
          "https://yt3.ggpht.com", // YouTube channel avatars
          "https://*.supabase.co", // Supabase Storage (thumbnails)
          "https://*.tiktokcdn.com", // TikTok avatars + covers
          "https://*.cdninstagram.com", // Instagram media
          "https://*.fbcdn.net", // Facebook/Instagram CDN (incl. scontent)
          "https://graph.facebook.com", // Facebook Page pictures
          "https://platform-lookaside.fbsbx.com", // Facebook avatars
          "https://*.googleusercontent.com", // Google profile pictures
        ],
        // Cloudflare Web Analytics (automatic setup): beacon script +
        // RUM endpoint only, nothing else widened.
        "script-src": ["'self'", "https://static.cloudflareinsights.com", "'sha256-dpmRiYCFE/tWlC38OlRLyy5A60T9rC0JGQLLQsLcKNM='"], // hash = inline lang-init in landing.html
        "connect-src": ["'self'", "https://cloudflareinsights.com"],
        "media-src": [
          "'self'",
          "blob:",
          "data:",
          "https://*.supabase.co", // Supabase Storage video previews
        ],
      },
    },
  })
);

// P0 (C1/M1): CORS same-origin only — origin from env APP_URL
// (fallback: the Fly production URL), credentials allowed so the
// httpOnly session cookie is sent. In dev, localhost origins are allowed.
// Requests without an Origin header (curl, server-to-server bot) pass.
const APP_ORIGIN = process.env.APP_URL || "https://clipforge-ai.fly.dev";
// uploadin.id is the public host; browsers send Origin on font loads,
// so it must be allowlisted or every font request 500s (CORS error
// thrown as 500) and Lighthouse reports console errors.
const ALLOWED_ORIGINS = new Set([
  APP_ORIGIN,
  "https://uploadin.id",
  "https://www.uploadin.id",
  "https://clipforge-ai.fly.dev",
]);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (ALLOWED_ORIGINS.has(origin)) return cb(null, true);
      if (process.env.NODE_ENV !== "production") {
        try {
          const u = new URL(origin);
          if (u.hostname === "localhost" || u.hostname === "127.0.0.1") {
            return cb(null, true);
          }
        } catch {
          /* fall through to deny */
        }
      }
      // Deny without throwing: an Error here becomes HTTP 500 for
      // plain static requests that happen to carry an Origin header.
      cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' })); // 1mb safety net: captions + small thumbs must never 413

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

// --- Owner auth (P0, C2) ---------------------------------------------------
// Single-owner email+password login (user decision 2026-12-03 01:42 WIB:
// email + password only, NO WA, NO OTP). Session = JWT HS256 in an
// httpOnly cookie (SameSite=Lax, Secure in production, 7 days).
// AUTH_JWT_SECRET comes from env; if it is empty the auth endpoints and
// every protected endpoint fail closed with 503 — NEVER generate a random
// secret at runtime (the Fly trial restarts ~every 5 min and would kill
// all sessions). Users live in table `app_users` (see supabase-p0-auth.sql);
// the server reads/writes it with the service-role client (bypasses RLS).
// OAuth `state` verification lives in the P1 block below (audit H3):
// crypto-random single-use state, cookie + server-side, verified in
// every OAuth callback (Google, TikTok, Instagram, Facebook Reels).
const AUTH_JWT_SECRET = process.env.AUTH_JWT_SECRET || "";
const AUTH_COOKIE = "clipforge_session";
const SESSION_MAX_AGE_S = 7 * 24 * 3600; // 7 days
const OWNER_EMAIL = (process.env.OWNER_EMAIL || "sanhadsgn@gmail.com").toLowerCase();
// Dummy hash for constant-time login failure when the user does not exist
// (avoids user-enumeration via timing). Not a credential.
const DUMMY_HASH = bcrypt.hashSync("clipforge-dummy-password-never-used", 10);

function parseCookies(req: any): Record<string, string> {
  const out: Record<string, string> = {};
  const header = req.headers?.cookie;
  if (typeof header !== "string") return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function setAuthCookie(res: any, token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_S}${secure}`
  );
}

function clearAuthCookie(res: any) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`
  );
}

function signSession(user: { id: string; email: string }): string {
  return jwt.sign({ sub: user.id, email: user.email }, AUTH_JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: SESSION_MAX_AGE_S,
  });
}

function verifySession(token: string): { id: string; email: string } | null {
  try {
    const payload: any = jwt.verify(token, AUTH_JWT_SECRET, { algorithms: ["HS256"] });
    if (!payload || typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

// --- Server-side sessions (hacker fix #1, 2026-12-04) --------------------
// The JWT alone cannot be revoked: a stolen cookie stayed valid for its
// full 7 days even after the password was changed or reset. Login now
// also writes a row to `app_sessions` (see supabase-sessions.sql), and
// requireAuth checks the presented JWT against that table on every
// request. Changing or resetting the password deletes ALL rows for the
// user, which kills every other session immediately — including a stolen
// one. The 7-day lifetime and the httpOnly cookie are unchanged.
// PRE-MIGRATION: until supabase-sessions.sql has been run, the table
// does not exist and the check falls back to JWT-only verification (with
// a loud one-time warning per process) so the deploy never locks the
// owner out. Once the SQL is run, the hardening is active.
function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

// True when a Supabase error means "table does not exist" (pre-migration).
function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = typeof error.code === "string" ? error.code : "";
  const message = typeof error.message === "string" ? error.message : "";
  return code === "PGRST205" || code === "42P01" || /Could not find the table/i.test(message);
}

let sessionsTableMissingLogged = false;
function noteSessionsTableMissing(): void {
  if (sessionsTableMissingLogged) return;
  sessionsTableMissingLogged = true;
  console.error("[auth/sessions] app_sessions table missing — running JWT-only until supabase-sessions.sql is run; sessions cannot be revoked yet.");
}

// Write a session row for a fresh login. Best-effort: a failure never
// fails the login itself (the cookie is already set); pre-migration the
// table is missing and the row is simply skipped.
async function createSession(userId: string, token: string, req: any): Promise<void> {
  if (!supabase) return;
  try {
    // Opportunistic cleanup: drop expired rows so the table stays small.
    await supabase.from("app_sessions").delete().lt("expires_at", new Date().toISOString());
    const { error } = await supabase.from("app_sessions").insert({
      user_id: userId,
      token_hash: hashSessionToken(token),
      expires_at: new Date(Date.now() + SESSION_MAX_AGE_S * 1000).toISOString(),
      last_seen_at: new Date().toISOString(),
      user_agent: typeof req?.headers?.["user-agent"] === "string" ? (req.headers["user-agent"] as string).slice(0, 255) : null,
      ip: auditActor(req).ip,
    });
    if (error) {
      if (isMissingTableError(error)) noteSessionsTableMissing();
      else console.error("[auth/sessions] create failed:", error.message);
    }
  } catch (e: any) {
    console.error("[auth/sessions] create error:", e?.message || e);
  }
}

// Check a verified JWT against the session store. Returns:
//   true  — row exists and is unexpired (session is live)
//   false — row missing or expired (session revoked or never stored)
//   null  — the table does not exist yet (pre-migration): caller falls
//           back to JWT-only verification.
async function isSessionLive(token: string): Promise<boolean | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from("app_sessions")
      .select("id, expires_at, last_seen_at")
      .eq("token_hash", hashSessionToken(token))
      .maybeSingle();
    if (error) {
      if (isMissingTableError(error)) { noteSessionsTableMissing(); return null; }
      console.error("[auth/sessions] lookup error:", error.message);
      return false;
    }
    if (!data) return false;
    if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) return false;
    // Throttled last-seen touch (at most once per hour per session),
    // fire-and-forget so the request path never waits on it.
    const lastSeen = data.last_seen_at ? new Date(data.last_seen_at).getTime() : 0;
    if (Date.now() - lastSeen > 3600 * 1000) {
      supabase.from("app_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id).then(() => {}).catch(() => {});
    }
    return true;
  } catch (e: any) {
    console.error("[auth/sessions] lookup exception:", e?.message || e);
    return false;
  }
}

// Delete every session row for a user. Called after a password change or
// reset — this is what makes the old password's sessions die. Best-effort
// (a failure is logged loudly, never thrown).
async function revokeAllSessions(userId: string): Promise<void> {
  if (!supabase) return;
  try {
    const { error } = await supabase.from("app_sessions").delete().eq("user_id", userId);
    if (error) {
      if (isMissingTableError(error)) noteSessionsTableMissing();
      else console.error("[auth/sessions] revoke-all failed:", error.message);
    }
  } catch (e: any) {
    console.error("[auth/sessions] revoke-all error:", e?.message || e);
  }
}

// Delete one session row (logout). Best-effort.
async function revokeSession(token: string): Promise<void> {
  if (!supabase || !token) return;
  try {
    const { error } = await supabase.from("app_sessions").delete().eq("token_hash", hashSessionToken(token));
    if (error && !isMissingTableError(error)) console.error("[auth/sessions] revoke failed:", error.message);
  } catch { /* logout never fails on a revoke error */ }
}

// --- Email verification (P3) ------------------------------------------------
// Register sends a single-use verification link via Resend (transactional
// email API — user choice 2026-12-03, "Gas P3 via Resend"; Gmail SMTP was
// rejected for SaaS: a personal account's sending limits + deliverability
// when emailing strangers). No new dependency: plain fetch (node-fetch,
// already in the bundle) to https://api.resend.com/emails.
// RESEND_API_KEY comes from env (Fly secret); if it is unset, register
// fails closed with 503 — never create an account nobody can verify. The
// token is crypto-random, stored only as a SHA-256 hash, single-use, 24h
// expiry, compared with timingSafeEqualStr (same helper as the API key).
// The token and the link are NEVER logged. Sender is the Resend sandbox
// verified domain uploadin.id (Resend DKIM/SPF/DMARC in DNS since
// 2026-12-26).
const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
const RESEND_FROM = "UploadIn <noreply@uploadin.id>";
const VERIFY_TOKEN_TTL_MS = 24 * 3600 * 1000; // 24h

function hashVerificationToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

// Sends one transactional email via Resend. Returns true on Resend 2xx.
// On failure returns false; logs only the HTTP status, never the
// recipient content, tokens, links, or the response body. `text` is the
// plain-text fallback, sent alongside the HTML part.
async function sendResendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
  if (!RESEND_API_KEY) return false;
  try {
    const res: any = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: RESEND_FROM, to: [to], subject, html, ...(text ? { text } : {}) }),
    });
    if (!res.ok) {
      console.error("[auth/email] Resend send failed: HTTP", res.status);
      return false;
    }
    return true;
  } catch (e: any) {
    console.error("[auth/email] Resend send error:", e?.message || e);
    return false;
  }
}

// Branded transactional email template (v1.8.0): professional HTML with
// the UploadIn logo header + wordmark, table layout + inline styles only
// (no external CSS/JS — email clients strip those). The logo is served
// by the app itself at {origin}/uploadin-logo.png (public/
// uploadin-logo.png, 256x256, ~5KB); the text wordmark next to it still
// brands the email when a client blocks images. Pure function — no
// module state — so it can be rendered in isolation for verification.
// Returns { html, text }: the plain-text fallback matches the HTML.
function uploadinEmailTemplate(opts: {
  origin: string;
  heading: string;
  intro: string;
  actionLabel: string;
  actionUrl: string;
  expiryNote: string;
  ignoreNote: string;
}): { html: string; text: string } {
  const { origin, heading, intro, actionLabel, actionUrl, expiryNote, ignoreNote } = opts;
  const logoUrl = `${origin}/uploadin-logo.png`;
  const html = `<div style="background-color:#f4f4f5;margin:0;padding:24px 0;font-family:Arial,Helvetica,sans-serif;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;"><tr><td align="center" style="padding:28px 32px 0;"><img src="${logoUrl}" width="56" height="56" alt="UploadIn" style="display:block;border-radius:12px;"><div style="font-size:24px;font-weight:800;color:#7c3aed;letter-spacing:-0.02em;margin-top:10px;">UploadIn</div><div style="font-size:12px;color:#71717a;letter-spacing:0.08em;text-transform:uppercase;margin-top:2px;">Upload once. Post everywhere.</div></td></tr><tr><td style="padding:24px 32px 8px;"><h1 style="font-size:20px;line-height:1.4;color:#18181b;margin:0 0 16px;">${heading}</h1><p style="font-size:15px;line-height:1.6;color:#3f3f46;margin:0 0 16px;">${intro}</p><p style="text-align:center;margin:24px 0;"><a href="${actionUrl}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 28px;border-radius:8px;">${actionLabel}</a></p><p style="font-size:13px;line-height:1.6;color:#71717a;margin:0 0 8px;">If the button doesn&rsquo;t work, copy and paste this link into your browser:<br><a href="${actionUrl}" style="color:#7c3aed;word-break:break-all;">${actionUrl}</a></p><p style="font-size:13px;line-height:1.6;color:#71717a;margin:0;">${expiryNote}</p></td></tr><tr><td align="center" style="padding:24px 32px 28px;font-size:12px;line-height:1.6;color:#a1a1aa;border-top:1px solid #f4f4f5;">${ignoreNote}<br>UploadIn</td></tr></table></div>`;
  const text = `${heading}\n\n${intro}\n\n${actionLabel}: ${actionUrl}\n\n${expiryNote}\n\n${ignoreNote}`;
  return { html, text };
}

// Sends the verification email. Returns true on Resend 2xx. On failure
// returns false (the caller rolls back the unverified account); logs only
// the HTTP status, never the token, the link, or the response body.
async function sendVerificationEmail(req: any, email: string, token: string): Promise<boolean> {
  const protocol = req.headers["x-forwarded-proto"] || "https";
  const host = req.get("host");
  const origin = process.env.APP_URL || `${protocol}://${host}`;
  const link = `${origin}/api/auth/verify-email?token=${token}`;
  const mail = uploadinEmailTemplate({
    origin,
    heading: "Verify your email address",
    intro: "Welcome to UploadIn! Click the button below to verify your email address and activate your account.",
    actionLabel: "Verify my email",
    actionUrl: link,
    expiryNote: "This link expires in 24 hours and can only be used once.",
    ignoreNote: "If you did not create this account, ignore this email.",
  });
  return sendResendEmail(email, "Verify your UploadIn email", mail.html, mail.text);
}

// --- Password policy (Secure SDLC, revision batch #10, v1.5.0) ----------
// Minimum 8 characters, maximum 128, and at least one uppercase letter,
// one lowercase letter, one digit, and one symbol. Enforced server-side
// on register, admin user creation, password reset, and password change —
// the client-side hints mirror this but the server is authoritative.
// Returns null when the password is acceptable, else a human-readable
// reason (safe to show: it describes the rule, never the stored hash).
function validatePassword(password: string): string | null {
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return "Password must be 8-128 characters";
  }
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter";
  if (!/[0-9]/.test(password)) return "Password must include a digit";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must include a symbol";
  return null;
}

// Password-reset token: single-use, 1h expiry, stored only as a SHA-256
// hash (same helper as the verification token), compared with
// timingSafeEqualStr. See supabase-password-reset.sql — until that SQL is
// run, forgot-password cannot store a token and sends nothing (generic
// response either way), and reset-password answers "invalid or expired".
const RESET_TOKEN_TTL_MS = 3600 * 1000; // 1h

// /api/* paths that do NOT need a session. Everything else under /api/*
// requires one. /api/v1/* is excluded here because it has its own auth
// (X-API-Key via requireApiKey, mounted below) — the clipper bot has no
// cookie and must keep working.
const PUBLIC_API_PATHS = new Set([
  "/api/health",
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/verify-email",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/change-password/confirm",
  "/api/auth/google/callback",
  "/api/auth/tiktok/callback",
  "/api/auth/instagram/callback",
  "/api/auth/instagram-direct/callback",
  "/api/auth/facebook-reels/callback",
  // POST /api/adminwok/backup only: the daily cron has no session cookie,
  // so it authenticates with X-API-Key instead — the handler enforces
  // owner-or-key auth itself before doing any work. The list/restore
  // endpoints stay session-only (not listed here).
  "/api/adminwok/backup",
  // Deleted route: let it fall through to the JSON 404 handler so it
  // answers 404 for everyone instead of leaking (via 401) that auth
  // would have applied here.
  "/api/diagnostics",
  // Public beta-tester waitlist form on the uploadin.id maintenance page.
  "/api/beta-join",
]);

async function requireAuth(req: any, res: any, next: any) {
  const p: string = req.path || "";
  if (!p.startsWith("/api/")) return next();
  if (p.startsWith("/api/v1/")) return next();
  if (PUBLIC_API_PATHS.has(p)) return next();
  if (!AUTH_JWT_SECRET) {
    return res.status(503).json({ error: "Auth is not configured" });
  }
  const token = parseCookies(req)[AUTH_COOKIE] || "";
  const session = verifySession(token);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  // Hacker fix #1: the JWT must also have a live server-side row — a
  // password change/reset revokes rows, so a stolen cookie dies with it.
  // Pre-migration (table missing) isSessionLive returns null and the JWT
  // alone is accepted; see the session block above verifySession.
  try {
    const live = await isSessionLive(token);
    if (live === false) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
  req.user = session;
  next();
}

app.use(requireAuth);

// --- P2 security hardening (audit 2026-12-02, item 10) ---------------------
// (a) Ownership (H4): every user-data row belongs to the owner in
// app_users. The server uses the service-role key (bypasses RLS), so
// ownership is enforced in the query itself, not by RLS policies:
// every read/update/delete on a user-data table filters
// `user_id = owner` — plus `OR user_id IS NULL` ONLY for the owner
// (hacker fix #6, 2026-12-04: a tester session must never match NULL
// rows, or an owner's legacy connected_accounts row would leak to the
// tester) — and every insert stamps `user_id = owner`. Legacy rows
// created before P2 have user_id NULL — they are the owner's (no
// second tenant ever existed), so the IS NULL arm keeps them visible
// to the owner until the P2 migration (supabase-p2-user-id.sql)
// backfills them. app_users holds exactly one row (the owner);
// getOwnerId() caches it for 60s so background jobs and the v1 API key
// (no session) resolve the same id the session carries in req.user.id.
let cachedOwnerId: string | null = null;
let cachedOwnerIdAt = 0;
async function getOwnerId(): Promise<string | null> {
  if (cachedOwnerId && Date.now() - cachedOwnerIdAt < 60_000) return cachedOwnerId;
  if (!supabase) return cachedOwnerId;
  try {
    const { data } = await supabase.from("app_users").select("id").order("created_at", { ascending: true }).limit(1).maybeSingle();
    if (data?.id) { cachedOwnerId = data.id as string; cachedOwnerIdAt = Date.now(); }
  } catch { /* keep the previous cached value; the ownership filter is skipped while unknown */ }
  return cachedOwnerId;
}
// Owner id for a request: the session is authoritative; the v1 API key
// and background jobs have no session, so they resolve the single owner.
async function ownerIdForReq(req: any): Promise<string | null> {
  const sessionId = req?.user?.id;
  if (typeof sessionId === "string" && sessionId) {
    // Warm the owner cache so owned() can tell an owner session from a
    // tester session (hacker fix #6) — getOwnerId() caches for 60s, so
    // this costs at most one extra lookup per minute per process.
    await getOwnerId();
    return sessionId;
  }
  return getOwnerId();
}
// Apply the ownership filter to a supabase-js query builder. Chainable:
// existing filters AND (user_id = owner OR user_id IS NULL — NULL only
// for the owner, hacker fix #6). No-op while the owner is unknown (no
// owner registered yet — nothing can be owned).
function owned(q: any, ownerId: string | null): any {
  if (!ownerId) return q;
  // Hacker fix #6 (2026-12-04): the `user_id IS NULL` arm exists for
  // legacy rows created before P2 stamped user_id — but it must only
  // apply to the OWNER. A tester session's id is not the owner id, so
  // a tester must never match NULL rows: an owner's legacy
  // connected_accounts row (OAuth tokens) would otherwise leak to the
  // tester. The owner id is the first app_users row (getOwnerId,
  // cached 60s, warmed by ownerIdForReq/getOwnerId before every call
  // here). While the cache is still cold/unknown, keep the old
  // behavior so the owner is never locked out of legacy rows by a
  // cold cache.
  if (cachedOwnerId && ownerId !== cachedOwnerId) {
    return q.eq("user_id", ownerId);
  }
  return q.or(`user_id.eq.${ownerId},user_id.is.null`);
}

// (b) Audit log (P2): append-only server-side record of auth-sensitive
// actions (login/register, account connect/disconnect, publishes, and
// mutating API-key calls). Fire-and-forget — a logging failure is a
// console.warn, never a failed request. Table: audit_log (see
// supabase-p2-audit-log.sql). No UI reads it in P2 scope; it is queried
// from the Supabase dashboard when investigating an incident. GET polls
// are deliberately NOT logged (the bot polls /api/v1/uploads/:id every
// few seconds — that would drown the log).
async function logAudit(
  actor: { userId?: string | null; ip?: string | null } | null,
  action: string,
  targetType?: string | null,
  targetId?: string | null,
  detail?: Record<string, any> | null,
  success: boolean = true
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from("audit_log").insert({
      user_id: actor?.userId ?? null,
      action,
      target_type: targetType ?? null,
      target_id: targetId ?? null,
      detail: detail ?? null,
      ip: actor?.ip ?? null,
      success,
    });
  } catch (e: any) {
    console.warn("[AUDIT] log failed:", e?.message || e);
  }
}
// Actor for an HTTP request: session user (when requireAuth set it) +
// client IP (first X-Forwarded-For hop — Fly terminates TLS in front).
function auditActor(req: any): { userId: string | null; ip: string | null } {
  const fwd = req?.headers?.["x-forwarded-for"];
  const ip = (typeof fwd === "string" ? fwd.split(",")[0].trim() : "") || req?.ip || req?.socket?.remoteAddress || null;
  return { userId: (req?.user?.id as string) || null, ip: typeof ip === "string" ? ip : null };
}


// --- P1 security hardening (audit 2026-12-02: H3, C3, H1, H2, H5, L3, L4) --
// All helpers in this block are used by routes defined further down; they
// only run at request time, so referencing module-level values declared
// later in this file (supabase, VIDEO_BUCKET, ...) is safe.

// (a) OAuth `state` (H3) -----------------------------------------------------
// state = crypto.randomBytes(32) hex, issued with an httpOnly cookie AND a
// row in Supabase `oauth_states`, and verified against EITHER in the
// callback (single-use: the cookie is cleared and the DB row deleted on
// use). Fly runs 2 machines that stop/restart every ~5 min, and phone
// Chrome can lose the state cookie (double-click issuing two states, a
// second dashboard tab starting another flow, >10 min between start and
// callback) — cookie-only verification failed real logins with
// state_mismatch (Google 2026-12-03 09:18 WIB), and the old in-memory map
// failed them whenever the callback landed on the other machine. The DB
// row survives all of that. If the table doesn't exist yet (SQL not run)
// the insert/lookup just logs and the cookie path still works — the flow
// never fails because the DB write failed.
// Covers Google (which previously had no state at all), TikTok, Instagram
// and Facebook Reels.
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const oauthStates = new Map<string, { platform: string; expiresAt: number }>();

function oauthStateCookieName(platform: string): string {
  return `clipforge_oauth_state_${platform}`;
}

function setOAuthStateCookie(res: any, platform: string, state: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${oauthStateCookieName(platform)}=${state}; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=600${secure}`
  );
}

function clearOAuthStateCookie(res: any, platform: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${oauthStateCookieName(platform)}=; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=0${secure}`
  );
}

// Best-effort DB persistence for one issued state. Fire-and-forget: the
// caller keeps the sync signature and the flow never waits/fails on it.
function persistOAuthStateRow(state: string, platform: string): void {
  if (!supabase) return;
  supabase
    .from("oauth_states")
    .insert({
      state,
      platform,
      expires_at: new Date(Date.now() + OAUTH_STATE_TTL_MS).toISOString(),
    })
    .then(({ error }: any) => {
      if (error) {
        console.error(
          "[OAuth] oauth_states insert failed (cookie still issued):",
          error.message
        );
      }
    })
    .catch((e: any) => {
      console.error(
        "[OAuth] oauth_states insert failed (cookie still issued):",
        e?.message || e
      );
    });
}

// Best-effort single-use marking of a DB state row: set used_at instead
// of deleting the row, so a replayed callback (reload / stale tab /
// bfcache re-request of the same ?state=...&code=... URL) can be
// recognised as "already consumed" instead of failing as a mismatch.
// Also opportunistically deletes long-expired rows so the table stays
// small. Fire-and-forget; never fails the flow.
function markOAuthStateRowUsed(state: string): void {
  if (!supabase || !state) return;
  supabase
    .from("oauth_states")
    .update({ used_at: new Date().toISOString() })
    .eq("state", state)
    .then(({ error }: any) => {
      if (error) {
        console.error("[OAuth] oauth_states mark-used failed:", error.message);
      }
    })
    .catch((e: any) => {
      console.error("[OAuth] oauth_states mark-used failed:", e?.message || e);
    });
  supabase
    .from("oauth_states")
    .delete()
    .lt("expires_at", new Date().toISOString())
    .then(() => undefined)
    .catch(() => undefined);
}

function issueOAuthState(res: any, platform: string): string {
  const state = crypto.randomBytes(32).toString("hex");
  oauthStates.set(state, { platform, expiresAt: Date.now() + OAUTH_STATE_TTL_MS });
  persistOAuthStateRow(state, platform);
  setOAuthStateCookie(res, platform, state);
  return state;
}

// Returns "ok" when the `state` query param matches EITHER the httpOnly
// cookie for this platform (timing-safe compare, fast path) OR a live,
// unexpired, unused row in `oauth_states` for this platform. Returns
// "replay" when the state was already consumed for this platform within
// its TTL — i.e. the same callback URL was hit a second time (user
// reloaded the Connected! tab, switched back to a stale callback tab, or
// the browser re-requested it from bfcache/history). On replay the
// account was already connected by the first hit and the provider's
// `code` is single-use/spent, so callers must NOT re-exchange it — they
// redirect to /app/accounts with a success indicator instead of showing
// a state_mismatch error for an account that is already linked.
// Returns "fail" for a state that never existed, is expired, or belongs
// to another platform.
//
// Why two sources: the cookie is crypto-random (32 bytes), HttpOnly,
// SameSite=Lax, 10-minute — sufficient CSRF protection on its own — but
// phones lose it (double-clicks, stale tabs, slow chooser flows past the
// 10-min cookie Max-Age). The DB row survives machine switches, restarts
// and lost cookies. Accepting either keeps legitimate logins working
// without weakening the check: an attacker would still need the exact
// 64-hex-char random state, which only ever existed in the victim's
// browser (cookie) or in the server-side DB row (never exposed). A
// consumed row is marked used_at (not deleted) so replays are
// recognisable; if the `used_at` column doesn't exist yet (migration not
// run) the DB lookup errors, is logged, and verification falls back to
// the cookie path — the flow never fails because of the DB.
async function verifyOAuthState(
  req: any,
  res: any,
  platform: string
): Promise<"ok" | "replay" | "fail"> {
  const returned = typeof req.query?.state === "string" ? req.query.state : "";
  const cookieVal = parseCookies(req)[oauthStateCookieName(platform)] || "";
  clearOAuthStateCookie(res, platform);
  // Best-effort: drop any server-side map entry so it can't be replayed.
  oauthStates.delete(returned);
  if (!returned) return "fail";
  // 1. Cookie match (fast path).
  if (cookieVal && timingSafeEqualStr(returned, cookieVal)) {
    markOAuthStateRowUsed(returned);
    return "ok";
  }
  // 2. DB row match — survives lost cookies, stale tabs, machine switches.
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("oauth_states")
        .select("state, platform, expires_at, used_at")
        .eq("state", returned)
        .maybeSingle();
      if (error) {
        console.error("[OAuth] oauth_states lookup failed (cookie already missed):", error.message);
      } else if (data && data.platform === platform) {
        const unexpired = new Date(data.expires_at).getTime() > Date.now();
        if (!unexpired) return "fail";
        if (data.used_at) return "replay";
        markOAuthStateRowUsed(returned);
        return "ok";
      }
    } catch (e: any) {
      console.error("[OAuth] oauth_states lookup failed (cookie already missed):", e?.message || e);
    }
  }
  return "fail";
}

// Purge expired states so the map can't grow unbounded.
setInterval(() => {
  const now = Date.now();
  for (const [state, entry] of oauthStates.entries()) {
    if (entry.expiresAt < now) oauthStates.delete(state);
  }
}, 60_000).unref?.();

// (b) Token encryption at rest — AES-256-GCM (C3) ---------------------------
// Key: env TOKEN_ENCRYPTION_KEY, 32 bytes as base64 (44 chars) or hex
// (64 chars). Stored format: enc:v1:<base64 iv>:<base64 ciphertext>:<base64 tag>.
// Legacy plaintext tokens (stored before P1) are still readable as-is so a
// reconnect/migration can happen without a flag day — but every NEW token
// is always encrypted. In production, a missing/invalid key FAILS CLOSED:
// saving a token throws instead of silently storing plaintext.
function getTokenEncryptionKey(): Buffer | null {
  const raw = (process.env.TOKEN_ENCRYPTION_KEY || "").trim();
  if (!raw) return null;
  try {
    const fromB64 = Buffer.from(raw, "base64");
    if (fromB64.length === 32) return fromB64;
  } catch {
    /* fall through to hex */
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return null;
}

function encryptTokenValue(plaintext: string | null | undefined): string | null | undefined {
  if (plaintext == null) return plaintext;
  const key = getTokenEncryptionKey();
  if (!key) {
    if (process.env.NODE_ENV === "production") {
      console.error("[TOKEN-ENC] TOKEN_ENCRYPTION_KEY missing/invalid in production — refusing to store token (fail-closed)");
      throw new Error("Token encryption is not configured");
    }
    console.warn("[TOKEN-ENC] TOKEN_ENCRYPTION_KEY not set — storing token UNENCRYPTED (dev only, never in production)");
    return plaintext;
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64")}:${ciphertext.toString("base64")}:${tag.toString("base64")}`;
}

function decryptTokenValue(stored: string | null | undefined): string | null | undefined {
  if (stored == null) return stored;
  if (!stored.startsWith("enc:v1:")) return stored; // legacy plaintext token
  const key = getTokenEncryptionKey();
  if (!key) {
    throw new Error("Token encryption key is not configured — cannot decrypt stored token");
  }
  const parts = stored.split(":");
  if (parts.length !== 5) throw new Error("Stored token has an invalid encrypted format");
  const iv = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");
  const tag = Buffer.from(parts[4], "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

// Decrypt both tokens of a connected_accounts row. Callers in the publish
// paths use this — the raw row values must never be handed to an API.
function decryptAccountTokens(account: any): { accessToken: string | null; refreshToken: string | null } {
  return {
    accessToken: (decryptTokenValue(account?.access_token) as string | null) ?? null,
    refreshToken: (decryptTokenValue(account?.refresh_token) as string | null) ?? null,
  };
}

// (c) Supabase Storage helpers: signed URLs + path extraction (H1) --------
// Bucket `videos` is PRIVATE since P1. The publish pipeline must therefore
// never fetch the old public URL: any video_url pointing at this project's
// own Supabase Storage is converted to a fresh 1-hour signed URL first.
const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour

function supabaseStoragePathFromUrl(videoUrl: string): string | null {
  try {
    const base = process.env.VITE_SUPABASE_URL || "";
    if (!base) return null;
    const parsed = new URL(videoUrl);
    const baseParsed = new URL(base);
    if (parsed.hostname !== baseParsed.hostname) return null;
    const prefixes = [
      `/storage/v1/object/public/${VIDEO_BUCKET}/`,
      `/storage/v1/object/sign/${VIDEO_BUCKET}/`,
      `/storage/v1/object/${VIDEO_BUCKET}/`,
    ];
    for (const prefix of prefixes) {
      if (parsed.pathname.startsWith(prefix)) {
        const objectPath = parsed.pathname.slice(prefix.length);
        if (!objectPath || objectPath.startsWith("/") || objectPath.includes("..")) return null;
        return objectPath;
      }
    }
    return null;
  } catch {
    return null;
  }
}

// Resolve a queue video_url to something fetchable: own-Supabase URLs get a
// fresh signed URL; anything else is returned unchanged (the SSRF allowlist
// in fetchVideoSafe will then reject it at fetch time).
async function resolvePublishVideoUrl(videoUrl: string): Promise<string> {
  const objectPath = supabaseStoragePathFromUrl(videoUrl);
  if (!objectPath || !supabase) return videoUrl;
  try {
    const { data, error } = await supabase.storage
      .from(VIDEO_BUCKET)
      .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      // DEF-10: never silently fall back to the stored URL — if the object
      // was deleted, createSignedUrl fails and the stored (expired) URL
      // only produces a misleading "Video fetch failed: HTTP 400" later.
      throw new Error(`Could not re-sign video URL (object may have been deleted): ${error?.message || "no URL"}`);
    }
    return data.signedUrl;
  } catch (e: any) {
    // DEF-10: same — a failed re-sign must fail fast with a clear reason.
    if (e?.message?.startsWith("Could not re-sign video URL")) throw e;
    throw new Error(`Could not re-sign video URL (object may have been deleted): ${e?.message || e}`);
  }
}

// (d) SSRF allowlist for video fetches (H2) ---------------------------------
// Publish-time video fetches may ONLY hit this project's own Supabase
// Storage over https:. http: is rejected, DNS is resolved and private /
// reserved / loopback / link-local IPs are rejected, and the check runs
// BEFORE the fetch AND after every redirect (max 5). Timeout 30s, size
// capped on every path.
const VIDEO_FETCH_TIMEOUT_MS = 30_000;
const VIDEO_FETCH_MAX_REDIRECTS = 5;

function supabaseStorageHost(): string {
  try {
    return new URL(process.env.VITE_SUPABASE_URL || "").hostname;
  } catch {
    return "";
  }
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split(".").map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true; // 0/8, 10/8, 127/8, multicast+reserved
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64/10 CGNAT
    if (a === 169 && b === 254) return true; // link-local (incl. cloud metadata 169.254.169.254)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12
    if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true; // 192.0.0/24, 192.0.2/24
    if (a === 192 && b === 168) return true; // 192.168/16
    // NOTE: 198.18/15 (benchmarking) is deliberately NOT blocked: some
    // egress NATs/proxies (including this dev sandbox, which resolves every
    // public host into 198.18.242.x) hand out addresses from it, and it is
    // not a range where internal services live. Blocking it would break
    // every legitimate fetch on such networks.
    if (a === 198 && b === 51 && parts[2] === 100) return true; // 198.51.100/24
    if (a === 203 && b === 0 && parts[2] === 113) return true; // 203.0.113/24
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true; // fe80::/10
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // fc00::/7 ULA
    if (lower.startsWith("::ffff:")) {
      // IPv4-mapped IPv6 — check the embedded IPv4 address.
      return isPrivateOrReservedIp(lower.slice("::ffff:".length));
    }
    if (lower.startsWith("2001:db8")) return true; // documentation
    if (lower.startsWith("ff")) return true; // multicast
    return false;
  }
  return true; // not a parseable IP — treat as unsafe
}

async function assertVideoFetchUrlAllowed(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid video URL: ${rawUrl}`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error("Video fetch requires https: (http: is rejected by the SSRF allowlist)");
  }
  const allowedHost = supabaseStorageHost();
  if (!allowedHost || parsed.hostname !== allowedHost) {
    throw new Error(`Video fetch host not allowlisted: ${parsed.hostname}`);
  }
  if (!parsed.pathname.startsWith("/storage/v1/object/")) {
    throw new Error("Video fetch path not allowlisted (must be this project's Supabase Storage object path)");
  }
  // Resolve DNS and reject private/reserved/loopback/link-local answers.
  // Supabase Storage is a public CDN hostname; a private answer means DNS
  // rebinding or a poisoned resolver.
  let addresses: { address: string }[];
  try {
    addresses = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
  } catch (e: any) {
    throw new Error(`Video fetch DNS lookup failed for ${parsed.hostname}: ${e?.message || e}`);
  }
  if (!addresses || addresses.length === 0) {
    throw new Error(`Video fetch DNS lookup returned no addresses for ${parsed.hostname}`);
  }
  for (const entry of addresses) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new Error(`Video fetch host ${parsed.hostname} resolves to a private/reserved IP (${entry.address})`);
    }
  }
  return parsed;
}

// Fetch a video URL through the SSRF allowlist with redirect re-validation,
// a 30s timeout and a size cap (declared Content-Length is checked up
// front; streaming callers must additionally count bytes — see
// downloadVideoToDisk). Throws on non-2xx so callers fail loudly instead
// of handing an error page to a platform API.
async function fetchVideoSafe(
  rawUrl: string,
  opts: { maxBytes: number; headers?: Record<string, string> }
): Promise<any> {
  let current = rawUrl;
  for (let hop = 0; hop <= VIDEO_FETCH_MAX_REDIRECTS; hop++) {
    const parsed = await assertVideoFetchUrlAllowed(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), VIDEO_FETCH_TIMEOUT_MS);
    let res: any;
    try {
      res = await fetch(parsed.toString(), {
        headers: opts.headers,
        redirect: "manual",
        signal: controller.signal as any,
      });
    } catch (e: any) {
      clearTimeout(timer);
      if (e?.name === "AbortError") {
        throw new Error(`Video fetch timed out after ${VIDEO_FETCH_TIMEOUT_MS / 1000}s: ${parsed.hostname}`);
      }
      throw e;
    }
    clearTimeout(timer);
    const status = res.status as number;
    if (status >= 300 && status < 400) {
      const location = res.headers?.get?.("location");
      if (!location) throw new Error(`Video fetch redirect without Location (HTTP ${status})`);
      if (hop === VIDEO_FETCH_MAX_REDIRECTS) {
        throw new Error(`Video fetch exceeded ${VIDEO_FETCH_MAX_REDIRECTS} redirects`);
      }
      current = new URL(location, parsed.toString()).toString();
      continue;
    }
    if (status < 200 || status >= 300) {
      // DEF-10: preserve Supabase's reason — it distinguishes an expired
      // token from a missing object instead of a bare HTTP status.
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Video fetch failed: HTTP ${status} ${bodyText.slice(0, 120)}`.trim());
    }
    const declaredLen = Number(res.headers?.get?.("content-length") || "0");
    if (declaredLen && declaredLen > opts.maxBytes) {
      throw new Error(`Video too large: ${declaredLen} bytes (limit ${opts.maxBytes}).`);
    }
    return res;
  }
  throw new Error(`Video fetch exceeded ${VIDEO_FETCH_MAX_REDIRECTS} redirects`);
}

// (c, cont.) Magic-bytes check for uploaded video files (H1) ---------------
// MP4/MOV: bytes 4..8 are 'ftyp'. WebM: EBML header 1A 45 DF A3. The MIME
// header is sender-controlled, so this runs on the bytes actually on disk.
function checkVideoMagicBytes(filePath: string, ext: string): void {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(12);
    const read = fs.readSync(fd, buf, 0, buf.length, 0);
    if (read < 12) {
      const err: any = new Error("Uploaded file is too small to be a video");
      err.statusCode = 400;
      throw err;
    }
    const isFtyp = buf.toString("latin1", 4, 8) === "ftyp";
    const isEbml = buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    const ok =
      (ext === "webm" && isEbml) ||
      ((ext === "mp4" || ext === "mov") && isFtyp);
    if (!ok) {
      const err: any = new Error(
        `Uploaded file content does not match its .${ext} extension (magic bytes mismatch — not a real video file)`
      );
      err.statusCode = 400;
      throw err;
    }
  } finally {
    fs.closeSync(fd);
  }
}

// (e) Rate limits (H5) -------------------------------------------------------
// General API limiter: 300 req / 15 min per IP on /api/* (health exempt —
// Fly's healthcheck must never 429). Login keeps its own 5-failures/15-min
// limiter from P0 and is NOT double-limited here.
// Strict limiter: 10 req / min per IP on the abuse-sensitive endpoints
// (publish, upload, scheduler-run, analytics-refresh).
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests", code: "RATE_LIMITED" },
  skip: (req: any) => req.path === "/api/health" || req.path === "/health",
});
const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests — slow down", code: "RATE_LIMITED" },
});
app.use("/api", apiLimiter);

// Public beta-tester waitlist (maintenance page form). Forwards to the
// owner's Google Form (formResponse, entry.* mapping verified from
// FB_PUBLIC_LOAD_DATA) and also stores a copy: beta_testers table when
// it exists (supabase-beta-testers.sql), else app_settings rows keyed
// beta_join:<email> so no signup is lost.
app.post("/api/beta-join", strictLimiter, async (req, res) => {
  const b = req.body || {};
  const str = (v: any, n: number) => String(v || "").trim().slice(0, n);
  const arr = (v: any, allowed: string[]) =>
    (Array.isArray(v) ? v : [v]).map((x) => String(x)).filter((x) => allowed.includes(x));
  const email = str(b.email, 200).toLowerCase();
  const whatsapp = str(b.whatsapp, 30);
  const nicheRaw = str(b.niche, 50);
  const niche = ["Podcast", "Streaming / Game", "Motion / Iklan", "Edukasi", "Klip Konten"].includes(nicheRaw) ? nicheRaw : "";
  const platform = arr(b.platform, ["YouTube Shorts", "TikTok", "Instagram Reels", "Facebook Reels"]);
  const videoRaw = str(b.videoPerMinggu, 10);
  const videoPerMinggu = ["1-3", "4-7", "8-14", "15+"].includes(videoRaw) ? videoRaw : "";
  const masalah = str(b.masalah, 1000);
  const fitur = arr(b.fitur, ["Auto-post ke 4 platform", "Scheduler / antrean", "Analytics", "Lainnya", "Auto Post Multiple Akun"]);
  const yaTidak = (v: any) => (["Ya", "Tidak"].includes(String(v)) ? String(v) : "");
  const laporBug = yaTidak(b.laporBug), feedback = yaTidak(b.feedback), grup = yaTidak(b.grup);
  const CONSENT = "Saya mengerti ini versi beta, masih bisa ada bug dan fitur bisa berubah, dan saya bersedia dihubungi untuk follow-up";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !whatsapp || !niche || !platform.length ||
      !videoPerMinggu || !masalah || !fitur.length || !laporBug || !feedback || !grup ||
      String(b.persetujuan || "") !== CONSENT) {
    return res.status(400).json({ error: "Lengkapi semua field wajib ya." });
  }
  const row = { email, whatsapp, niche, platform, video_per_minggu: videoPerMinggu, masalah, fitur,
    lapor_bug: laporBug, feedback, grup, persetujuan: CONSENT, created_at: new Date().toISOString() };
  // Forward to Google Form (best-effort; local copy below is the backup).
  try {
    const params = new URLSearchParams();
    params.set("entry.927326096", email);
    params.set("entry.2127983513", whatsapp);
    params.set("entry.1491747430", niche);
    platform.forEach((v) => params.append("entry.462092950", v));
    params.set("entry.1065709516", videoPerMinggu);
    params.set("entry.1257616446", masalah);
    fitur.forEach((v) => params.append("entry.1064733532", v));
    params.set("entry.1685584059", laporBug);
    params.set("entry.225234014", feedback);
    params.set("entry.1351681449", grup);
    params.set("entry.1828292878", CONSENT);
    const gf = await fetch("https://docs.google.com/forms/d/e/1FAIpQLSfJWmSaIB-_4JnEjZY-WYERRYERAYIFpUzgZYlZekj_9d5QkQ/formResponse", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    if (!gf.ok) console.error("[beta-join] google form HTTP", gf.status);
  } catch (e: any) {
    console.error("[beta-join] google form forward failed:", e?.message || e);
  }
  if (!supabase) return res.json({ ok: true });
  try {
    const { error } = await supabase.from("beta_testers").insert({
      nama: email, email, platform: platform.join(", "), link: whatsapp,
      alasan: masalah, invite_code: "", created_at: row.created_at,
    });
    if (!error) return res.json({ ok: true });
    if ((error as any).code === "23505") return res.json({ ok: true, already: true });
    const key = `beta_join:${email}`;
    const { data: existing } = await supabase.from("app_settings").select("key").eq("key", key).maybeSingle();
    if (existing) return res.json({ ok: true, already: true });
    const { error: fbError } = await supabase.from("app_settings").upsert({ key, value: row });
    if (fbError) throw fbError;
    return res.json({ ok: true });
  } catch (e: any) {
    console.error("[beta-join]", e?.message || e);
    return res.json({ ok: true }); // Google Form copy already accepted
  }
});

// (e, cont.) Publish concurrency (v1.8.10) -----------------------------------
// The worker pool in tryStartPublish() enforces "1 active publish per
// destination account" + max PUBLISH_WORKER_COUNT concurrent publishes.
// (The old per-platform set is gone: different accounts on the same
// platform may now publish concurrently.)

// (e, cont.) Persistent YouTube quota tracker (L4) ---------------------------
// The in-memory counter is still the fast path (trackQuota/isQuotaSafe stay
// synchronous), but every increment is persisted to Supabase table
// `quota_usage` (one row per UTC date; see supabase-quota-usage.sql) and
// re-loaded at boot + every 5 minutes, so Fly trial restarts no longer
// reset the guard to 0. If the table does not exist yet (SQL not run),
// everything keeps working in-memory and a single warning is logged.
let quotaDbAvailable: boolean | null = null; // null = unknown yet
let quotaDbWarned = false;
let lastQuotaPersistAt = 0;

function todayQuotaDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function loadQuotaFromDb(): Promise<void> {
  if (!supabase) return;
  try {
    const { data, error } = await supabase
      .from("quota_usage")
      .select("units_used")
      .eq("usage_date", todayQuotaDate())
      .maybeSingle();
    if (error) throw error;
    quotaDbAvailable = true;
    if (data && typeof (data as any).units_used === "number") {
      // Take the max — never lose in-memory increments made before the load.
      if ((data as any).units_used > estimatedQuotaUsedToday) {
        estimatedQuotaUsedToday = (data as any).units_used;
      }
    }
  } catch (e: any) {
    quotaDbAvailable = false;
    if (!quotaDbWarned) {
      quotaDbWarned = true;
      console.warn(
        "[QUOTA] quota_usage table unavailable — using in-memory tracker only. " +
          "Run supabase-quota-usage.sql. Reason:",
        e?.message || e
      );
    }
  }
}

async function persistQuotaToDb(force = false): Promise<void> {
  if (!supabase || quotaDbAvailable === false) return;
  const now = Date.now();
  if (!force && now - lastQuotaPersistAt < 30_000) return; // at most 1 write / 30s
  lastQuotaPersistAt = now;
  try {
    const { error } = await supabase.from("quota_usage").upsert(
      {
        usage_date: todayQuotaDate(),
        units_used: estimatedQuotaUsedToday,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "usage_date" }
    );
    if (error) throw error;
    quotaDbAvailable = true;
  } catch (e: any) {
    quotaDbAvailable = false;
    if (!quotaDbWarned) {
      quotaDbWarned = true;
      console.warn(
        "[QUOTA] Failed to persist quota to DB — in-memory fallback. " +
          "Run supabase-quota-usage.sql. Reason:",
        e?.message || e
      );
    }
  }
}

// --- Auth endpoints ---------------------------------------------------------

// POST /api/auth/register — first (and only) owner self-registers.
// Only the OWNER_EMAIL address may register, and only while no owner
// exists yet. No dummy password, no hardcoded password anywhere.
// P3: collects a WhatsApp number (marketing only, never used for login)
// and requires email verification via Resend before login works. Register
// does NOT log the owner in — it creates the account unverified, sends
// the link, and the owner logs in only after clicking it. If the email
// cannot be sent, the created row is rolled back so no account is left
// stranded unverified with no way to verify.
app.post("/api/auth/register", async (req, res) => {
  if (!AUTH_JWT_SECRET) {
    return res.status(503).json({ error: "Auth is not configured" });
  }
  const body: any = req.body || {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    await logAudit(auditActor(req), "auth.register", null, null, { reason: "invalid_email" }, false);
    return res.status(400).json({ error: "Invalid email address" });
  }
  // WhatsApp: loose check only (digits, +, spaces, parens, dashes);
  // stored as given. Required — it is the marketing contact for the owner.
  if (!/^[+0-9][0-9+ ()-]{5,30}$/.test(whatsapp)) {
    await logAudit(auditActor(req), "auth.register", null, null, { reason: "invalid_whatsapp" }, false);
    return res.status(400).json({ error: "Enter a valid WhatsApp number" });
  }
  // Secure-coding hardening (batch 2): a missing field must error
  // explicitly instead of falling into validatePassword("") and producing
  // the misleading "Password must be 8-128 characters" message.
  if (!password) {
    await logAudit(auditActor(req), "auth.register", null, null, { reason: "missing_password" }, false);
    return res.status(400).json({ error: "Password is required" });
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    await logAudit(auditActor(req), "auth.register", null, null, { reason: "invalid_password" }, false);
    return res.status(400).json({ error: passwordError });
  }
  if (email !== OWNER_EMAIL) {
    await logAudit(auditActor(req), "auth.register", null, null, { email, reason: "not_owner_email" }, false);
    return res.status(403).json({ error: "Registration is closed" });
  }
  if (!supabase) {
    return res.status(503).json({ error: "Auth storage unavailable" });
  }
  try {
    const { data: existing, error } = await supabase
      .from("app_users")
      .select("id")
      .limit(1);
    if (error) throw error;
    if (existing && existing.length > 0) {
      await logAudit(auditActor(req), "auth.register", null, null, { email, reason: "owner_exists" }, false);
      return res.status(403).json({ error: "Registration is closed" });
    }
    // Fail closed before creating anything: without the email service
    // there is no way for the owner to verify, so do not create the row.
    if (!RESEND_API_KEY) {
      await logAudit(auditActor(req), "auth.register", null, null, { email, reason: "email_service_not_configured" }, false);
      return res.status(503).json({ error: "Email service is not configured" });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS).toISOString();
    const { data: created, error: insertError } = await supabase
      .from("app_users")
      .insert({
        email,
        password_hash: passwordHash,
        whatsapp,
        email_verified: false,
        email_verification_token_hash: hashVerificationToken(token),
        email_verification_expires_at: expiresAt,
      })
      .select("id, email")
      .single();
    if (insertError) throw insertError;
    const sent = await sendVerificationEmail(req, created.email, token);
    if (!sent) {
      // Roll back: no stranded unverified account.
      await supabase.from("app_users").delete().eq("id", created.id);
      await logAudit(auditActor(req), "auth.verification_sent", "app_user", created.id, { email: created.email, reason: "send_failed" }, false);
      return res.status(503).json({ error: "Could not send the verification email. Please try again." });
    }
    await logAudit({ userId: created.id, ip: auditActor(req).ip }, "auth.register", "app_user", created.id, { email: created.email });
    await logAudit({ userId: created.id, ip: auditActor(req).ip }, "auth.verification_sent", "app_user", created.id, { email: created.email });
    res.status(201).json({ email: created.email, verification_sent: true });
  } catch (e: any) {
    console.error("[auth/register] storage error:", e?.message || e);
    res.status(503).json({ error: "Auth storage unavailable" });
  }
});

// GET /api/auth/verify-email?token=... — single-use email verification link.
// Public path (see PUBLIC_API_PATHS). On success marks email_verified=true,
// clears the token (single-use), and redirects to /login?verified=1. On
// any failure redirects to /login?verified=0 — the token is never echoed
// back and nothing about the account is revealed in the response.
app.get("/api/auth/verify-email", async (req, res) => {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const fail = () => res.redirect("/login?verified=0");
  if (!token || !supabase) return fail();
  try {
    const { data: user, error } = await supabase
      .from("app_users")
      .select("id, email, email_verified, email_verification_token_hash, email_verification_expires_at")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!user || user.email_verified) return fail();
    const storedHash = typeof user.email_verification_token_hash === "string" ? user.email_verification_token_hash : "";
    const expiresAt = user.email_verification_expires_at ? new Date(user.email_verification_expires_at).getTime() : 0;
    if (!storedHash || !timingSafeEqualStr(hashVerificationToken(token), storedHash)) {
      await logAudit(auditActor(req), "auth.email_verified", "app_user", user.id, { reason: "bad_token" }, false);
      return fail();
    }
    if (!expiresAt || Date.now() > expiresAt) {
      await logAudit(auditActor(req), "auth.email_verified", "app_user", user.id, { reason: "expired_token" }, false);
      return fail();
    }
    const { error: updateError } = await supabase
      .from("app_users")
      .update({ email_verified: true, email_verification_token_hash: null, email_verification_expires_at: null })
      .eq("id", user.id);
    if (updateError) throw updateError;
    await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.email_verified", "app_user", user.id, { email: user.email });
    return res.redirect("/login?verified=1");
  } catch (e: any) {
    console.error("[auth/verify-email] storage error:", e?.message || e);
    return fail();
  }
});

// Tiny in-memory per-IP rate limiter for the public password endpoints
// (same pattern as the login limiter below). Returns true when the call
// is allowed, false when the caller is over the limit.
const authRateLimits = new Map<string, { count: number; firstAt: number }>();
function checkAuthRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = authRateLimits.get(key);
  if (entry && now - entry.firstAt >= windowMs) authRateLimits.delete(key);
  const cur = authRateLimits.get(key);
  if (cur && cur.count >= max) return false;
  if (!cur) authRateLimits.set(key, { count: 1, firstAt: now });
  else cur.count += 1;
  return true;
}

// Hacker fix #7 (2026-12-04): pad the forgot-password response to a
// constant minimum time so response timing cannot leak whether the email
// is registered (registered = DB update + Resend send, unregistered =
// instant). Both paths take at least FORGOT_MIN_MS from handler start.
// The 429 rate-limit answer is NOT padded — it signals rate limiting,
// not account existence. Residual: a very slow Resend send (>2s) can
// still push the registered path past the floor; the signal is then
// dominated by Resend latency variance, not by existence.
const FORGOT_MIN_MS = 2000;
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function padForgotPassword(startedAt: number): Promise<void> {
  const elapsed = Date.now() - startedAt;
  if (elapsed < FORGOT_MIN_MS) await sleep(FORGOT_MIN_MS - elapsed);
}

// POST /api/auth/forgot-password — request a password-reset link by email.
// PUBLIC. Rate-limited per IP (5/hour). When the account exists, stores a
// single-use token hash (1h) and emails the link via Resend (same sender
// as verification). The answer is ALWAYS the plain generic { ok: true },
// whether the email is registered or not — never reveal which. Batch 2
// (#11, 2026-12-04) briefly answered { ok: true, registered: true/false }
// so the UI could show a "not registered" alert; the owner reversed that
// decision the same day (batch 3, #7): the flag is an account-enumeration
// oracle (an attacker tests random emails; no red alert = account exists),
// so the flag was removed from the response entirely — an attacker can
// read the JSON directly even if the UI hides it. When the email is
// invalid or the storage is unavailable the answer stays the plain
// generic { ok: true } (nothing can be verified). If the reset columns
// don't exist yet (supabase-password-reset.sql not run) the token cannot
// be stored: nothing is sent, the generic answer is still returned, and
// the failure is logged server-side.
app.post("/api/auth/forgot-password", async (req, res) => {
  const forgotStarted = Date.now();
  const body: any = req.body || {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!checkAuthRateLimit(`forgot:${req.ip || "unknown"}`, 5, 3600 * 1000)) {
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }
  if (!email || !supabase) {
    // Same generic answer even for a missing/invalid email or storage
    // outage — never reveal which. Padded (fix #7) so the fast path
    // does not leak "unregistered" by answering instantly.
    await padForgotPassword(forgotStarted);
    return res.json({ ok: true });
  }
  try {
    const { data: user, error } = await supabase
      .from("app_users")
      .select("id, email")
      .eq("email", email)
      .maybeSingle();
    if (error) throw error;
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
      const { error: updateError } = await supabase
        .from("app_users")
        .update({ password_reset_token_hash: hashVerificationToken(token), password_reset_expires_at: expiresAt })
        .eq("id", user.id);
      if (updateError) throw updateError;
      const protocol = req.headers["x-forwarded-proto"] || "https";
      const host = req.get("host");
      const origin = process.env.APP_URL || `${protocol}://${host}`;
      const link = `${origin}/reset-password?token=${token}`;
      const mail = uploadinEmailTemplate({
        origin,
        heading: "Reset your password",
        intro: "Click the button below to reset your UploadIn password.",
        actionLabel: "Reset my password",
        actionUrl: link,
        expiryNote: "This link expires in 1 hour and can only be used once.",
        ignoreNote: "If you did not request this, ignore this email — your password stays unchanged.",
      });
      const sent = await sendResendEmail(user.email, "Reset your UploadIn password", mail.html, mail.text);
      if (!sent) {
        console.error("[auth/forgot-password] reset email failed to send");
      }
      await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.password_reset_requested", "app_user", user.id, { email: user.email });
    }
    // Batch 3 (#7): the answer is the plain generic { ok: true } for
    // registered and unregistered addresses alike — the `registered`
    // flag (batch 2, #11) was an enumeration oracle and is gone.
    // Hacker fix #7 (2026-12-04): pad to the constant minimum so the
    // response time does not leak which path ran.
    await padForgotPassword(forgotStarted);
    return res.json({ ok: true });
  } catch (e: any) {
    console.error("[auth/forgot-password] error:", e?.message || e);
    await padForgotPassword(forgotStarted);
    return res.json({ ok: true });
  }
});

// POST /api/auth/reset-password — consume a reset link and set a new
// password. PUBLIC, rate-limited per IP. Token is single-use: it is
// cleared on success (and the login lockout counters are reset with it).
// Wrong/expired/used token answers with the same generic 400 — never
// reveals whether the token ever existed.
app.post("/api/auth/reset-password", async (req, res) => {
  const body: any = req.body || {};
  const token = typeof body.token === "string" ? body.token : "";
  // The client sends the new password as `newPassword` (ResetPassword.tsx);
  // accept `password` too for compatibility. Revision batch 2 (#12a): the
  // old code read only `body.password`, so it always validated an empty
  // string and EVERY reset failed with "Password must be 8-128 characters".
  const password =
    typeof body.newPassword === "string"
      ? body.newPassword
      : typeof body.password === "string"
        ? body.password
        : "";
  // Secure-coding hardening (batch 2): a missing field must error
  // explicitly instead of falling into validatePassword("") and producing
  // the misleading "Password must be 8-128 characters" message.
  if (!password) return res.status(400).json({ error: "New password is required" });
  if (!checkAuthRateLimit(`reset:${req.ip || "unknown"}`, 10, 3600 * 1000)) {
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }
  const invalid = () => res.status(400).json({ error: "This reset link is invalid or expired. Request a new one from the login page." });
  if (!token || !supabase) return invalid();
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ error: passwordError });
  try {
    const { data: user, error } = await supabase
      .from("app_users")
      .select("id, email, password_reset_token_hash, password_reset_expires_at")
      .eq("password_reset_token_hash", hashVerificationToken(token))
      .maybeSingle();
    if (error) throw error;
    if (!user) return invalid();
    const storedHash = typeof user.password_reset_token_hash === "string" ? user.password_reset_token_hash : "";
    const expiresAt = user.password_reset_expires_at ? new Date(user.password_reset_expires_at).getTime() : 0;
    if (!storedHash || !timingSafeEqualStr(hashVerificationToken(token), storedHash)) return invalid();
    if (!expiresAt || Date.now() > expiresAt) return invalid();
    const passwordHash = await bcrypt.hash(password, 12);
    const { error: updateError } = await supabase
      .from("app_users")
      .update({ password_hash: passwordHash, password_reset_token_hash: null, password_reset_expires_at: null, failed_login_attempts: 0, locked_until: null })
      .eq("id", user.id);
    if (updateError) throw updateError;
    // Hacker fix #1: a reset must kill every existing session — a stolen
    // cookie from before the reset dies here, not in 7 days.
    await revokeAllSessions(user.id);
    // Hacker fix #3: a reset also clears the login lockout for ALL IPs
    // (the owner may have been locked out by the attacker).
    await clearLoginLockout(user.id);
    await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.password_reset", "app_user", user.id, { email: user.email });
    return res.json({ ok: true });
  } catch (e: any) {
    console.error("[auth/reset-password] error:", e?.message || e);
    return invalid();
  }
});
// Login rate limit: 5 failed attempts / 15 min per IP+email, then 429.
// In-memory by design (single owner, single process); resets on success.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const loginFailures = new Map<string, { count: number; firstAt: number }>();

// --- Login lockout per account+IP (hacker fix #3, 2026-12-04) -------------
// The old DB lockout counted failures per ACCOUNT: 5 wrong passwords
// from ANYWHERE locked the account for 15 min, so anyone who knew the
// owner email could lock the owner out. The new table `login_lockouts`
// (supabase-login-lockouts.sql) keys counters by (user_id, ip): failures
// from one IP only lock that pair. Thresholds unchanged (5 / 15 min).
// Pre-migration the table is missing and the code falls back to the old
// per-account columns on app_users (previous protection level).
const LOCKOUT_MAX_FAILURES = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

async function readLoginLockout(userId: string, ip: string): Promise<{ attempts: number; lockedUntil: number }> {
  if (!supabase) return { attempts: 0, lockedUntil: 0 };
  try {
    const { data, error } = await supabase
      .from("login_lockouts")
      .select("failed_attempts, locked_until")
      .eq("user_id", userId)
      .eq("ip", ip)
      .maybeSingle();
    if (error) {
      if (!isMissingTableError(error)) throw error;
      // Pre-migration fallback: old per-account columns.
      const { data: row } = await supabase.from("app_users").select("failed_login_attempts, locked_until").eq("id", userId).single();
      if (!row) return { attempts: 0, lockedUntil: 0 };
      return { attempts: Number((row as any).failed_login_attempts) || 0, lockedUntil: (row as any).locked_until ? new Date((row as any).locked_until).getTime() : 0 };
    }
    if (!data) return { attempts: 0, lockedUntil: 0 };
    return { attempts: Number((data as any).failed_attempts) || 0, lockedUntil: (data as any).locked_until ? new Date((data as any).locked_until).getTime() : 0 };
  } catch { return { attempts: 0, lockedUntil: 0 }; }
}

async function bumpLoginLockout(userId: string, ip: string, attempts: number): Promise<void> {
  if (!supabase) return;
  try {
    const row: any = { user_id: userId, ip, failed_attempts: attempts, updated_at: new Date().toISOString() };
    if (attempts >= LOCKOUT_MAX_FAILURES) row.locked_until = new Date(Date.now() + LOCKOUT_WINDOW_MS).toISOString();
    const { error } = await supabase.from("login_lockouts").upsert(row, { onConflict: "user_id,ip" });
    if (error) {
      if (!isMissingTableError(error)) throw error;
      // Pre-migration fallback: old per-account columns.
      const legacy: any = { failed_login_attempts: attempts };
      if (attempts >= LOCKOUT_MAX_FAILURES) legacy.locked_until = new Date(Date.now() + LOCKOUT_WINDOW_MS).toISOString();
      await supabase.from("app_users").update(legacy).eq("id", userId);
    }
  } catch { /* best-effort: the in-memory limiter still applies */ }
}

// Clear lockout counters: one (account, IP) pair, or ALL pairs for the
// user when no IP is given (password reset / confirmed change). Also
// clears the legacy per-account columns, best-effort.
async function clearLoginLockout(userId: string, ip?: string): Promise<void> {
  if (!supabase) return;
  try {
    let q = supabase.from("login_lockouts").delete().eq("user_id", userId);
    if (ip) q = q.eq("ip", ip);
    const { error } = await q;
    if (error && !isMissingTableError(error)) throw error;
  } catch { /* best-effort */ }
  try {
    await supabase.from("app_users").update({ failed_login_attempts: 0, locked_until: null }).eq("id", userId);
  } catch { /* pre-migration: nothing to reset */ }
}

// POST /api/auth/login — email + password, bcrypt compare.
app.post("/api/auth/login", async (req, res) => {
  if (!AUTH_JWT_SECRET) {
    return res.status(503).json({ error: "Auth is not configured" });
  }
  const body: any = req.body || {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  const rateKey = `${req.ip || "unknown"}:${email}`;
  const now = Date.now();
  const entry = loginFailures.get(rateKey);
  if (entry && entry.count >= LOGIN_MAX_FAILURES && now - entry.firstAt < LOGIN_WINDOW_MS) {
    await logAudit(auditActor(req), "auth.login", null, null, { email, reason: "rate_limited" }, false);
    return res.status(429).json({ error: "Too many failed attempts. Try again later." });
  }
  if (entry && now - entry.firstAt >= LOGIN_WINDOW_MS) loginFailures.delete(rateKey);
  const recordFailure = () => {
    const cur = loginFailures.get(rateKey);
    if (!cur || now - cur.firstAt >= LOGIN_WINDOW_MS) {
      loginFailures.set(rateKey, { count: 1, firstAt: now });
    } else {
      cur.count += 1;
    }
  };
  if (!supabase) {
    return res.status(503).json({ error: "Auth storage unavailable" });
  }
  try {
    const { data: user, error } = await supabase
      .from("app_users")
      .select("id, email, password_hash, email_verified")
      .eq("email", email)
      .single();
    // PostgREST "no rows" for .single() is code PGRST116 — that is the
    // only error that means "unknown user" (→ 401, dummy compare). Any
    // other error is a storage failure (→ 503, fail closed), never a 401.
    if (error && error.code !== "PGRST116") throw error;
    if (error || !user) {
      await bcrypt.compare(password, DUMMY_HASH);
      recordFailure();
      await logAudit(auditActor(req), "auth.login", null, null, { email, reason: "unknown_user" }, false);
      return res.status(401).json({ error: "Invalid email or password" });
    }
    // DB-backed brute-force lockout (v1.5.0, #10; hacker fix #3,
    // 2026-12-04: keyed by account+IP, not account alone — see
    // readLoginLockout/bumpLoginLockout/clearLoginLockout above).
    // The 429 message is identical to the rate-limit one — no leak that
    // the account exists or is locked.
    const clientIp = req.ip || "unknown";
    const { attempts: lockAttempts, lockedUntil } = await readLoginLockout(user.id, clientIp);
    if (lockedUntil > Date.now()) {
      await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.login", "app_user", user.id, { email, reason: "account_locked" }, false);
      return res.status(429).json({ error: "Too many failed attempts. Try again later." });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      recordFailure();
      // Best-effort DB counter for this (account, IP) pair (falls back
      // to the legacy per-account columns pre-migration — the in-memory
      // limiter still applies either way).
      await bumpLoginLockout(user.id, clientIp, lockAttempts + 1);
      await logAudit(auditActor(req), "auth.login", "app_user", user.id, { email, reason: "wrong_password" }, false);
      return res.status(401).json({ error: "Invalid email or password" });
    }
    // P3: login requires a verified email. Checked AFTER the password so
    // a wrong password still answers with the generic 401 (no leak). The
    // strict `=== false` means a NULL value (legacy row, backfill skipped)
    // is treated as verified — the existing owner is never locked out.
    if (user.email_verified === false) {
      await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.login", "app_user", user.id, { email, reason: "email_not_verified" }, false);
      return res.status(403).json({ error: "Please verify your email first — click the verification link we sent to your inbox." });
    }
    loginFailures.delete(rateKey);
    // Clear the DB lockout counters for this (account, IP) pair — and
    // the legacy per-account columns, best-effort pre-migration.
    await clearLoginLockout(user.id, clientIp);
    const token = signSession({ id: user.id, email: user.email });
    setAuthCookie(res, token);
    // Hacker fix #1: store the session server-side so it can be revoked.
    await createSession(user.id, token, req);
    await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.login", "app_user", user.id, { email: user.email });
    res.json({ email: user.email });
  } catch (e: any) {
    console.error("[auth/login] storage error:", e?.message || e);
    res.status(503).json({ error: "Auth storage unavailable" });
  }
});

// POST /api/auth/logout — clears the session cookie.
app.post("/api/auth/logout", async (req, res) => {
  // P2: audit the logout with the session's user (logout is a public
  // path, so requireAuth did not set req.user — verify the cookie here).
  const session = verifySession(parseCookies(req)[AUTH_COOKIE] || "");
  // Hacker fix #1: also delete the server-side session row, so the
  // logged-out cookie cannot be replayed.
  await revokeSession(parseCookies(req)[AUTH_COOKIE] || "");
  await logAudit(
    { userId: session?.id ?? null, ip: auditActor(req).ip },
    "auth.logout",
    "app_user",
    session?.id ?? null
  );
  clearAuthCookie(res);
  res.json({ success: true });
});

// POST /api/auth/change-password — REQUEST step of the email-verified
// password change (revision batch 3, v1.7.0, #5). The new password is
// NOT applied here: it is hashed with bcrypt and stored pending, a
// single-use confirmation token (SHA-256, 1h, same pattern as
// forgot-password) is emailed to the REGISTERED account email via
// Resend, and the password only changes when POST
// /api/auth/change-password/confirm consumes the link. Requires the
// current password, enforces the Secure SDLC policy, and is rate-limited
// per IP+account (5/15 min). The pending columns live in
// supabase-password-change-verify.sql; until it is run this endpoint
// answers 503 (fail closed, nothing sent). Other sessions are NOT
// invalidated after a change — that needs server-side sessions (session
// hardening, deferred by the owner 2026-12-03) — flagged as follow-up.
app.post("/api/auth/change-password", async (req: any, res) => {
  const user = req.user as { id: string; email: string } | undefined;
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  const body: any = req.body || {};
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  // Secure-coding hardening (batch 2): missing fields must error
  // explicitly instead of falling into validatePassword("") and producing
  // the misleading "Password must be 8-128 characters" message (new
  // password), or into a bcrypt compare that answers "Invalid email or
  // password" (current password).
  if (!currentPassword) return res.status(400).json({ error: "Current password is required" });
  if (!newPassword) return res.status(400).json({ error: "New password is required" });
  if (!checkAuthRateLimit(`changepw:${req.ip || "unknown"}:${user.id}`, 5, 15 * 60 * 1000)) {
    return res.status(429).json({ error: "Too many attempts. Try again later." });
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) return res.status(400).json({ error: passwordError });
  if (newPassword === currentPassword) {
    return res.status(400).json({ error: "New password must be different from the current one" });
  }
  if (!supabase) return res.status(503).json({ error: "Auth storage unavailable" });
  try {
    const { data: row, error } = await supabase
      .from("app_users")
      .select("id, email, password_hash")
      .eq("id", user.id)
      .single();
    if (error || !row) return res.status(401).json({ error: "Invalid email or password" });
    const ok = await bcrypt.compare(currentPassword, row.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid email or password" });
    // Hash the NEW password now (bcrypt, same cost as login/reset) and
    // store only the hash pending — plaintext is never stored or logged.
    // A new request overwrites any earlier pending one (latest token
    // wins); the per-IP+account rate limiter above bounds email spam.
    const pendingHash = await bcrypt.hash(newPassword, 12);
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
    const { error: updateError } = await supabase
      .from("app_users")
      .update({
        pending_password_hash: pendingHash,
        pending_password_token_hash: hashVerificationToken(token),
        pending_password_expires_at: expiresAt,
      })
      .eq("id", user.id);
    if (updateError) throw updateError;
    // The link goes ONLY to the registered account email from the DB
    // row — never to a client-supplied address.
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const host = req.get("host");
    const origin = process.env.APP_URL || `${protocol}://${host}`;
    const link = `${origin}/confirm-password-change?token=${token}`;
    const mail = uploadinEmailTemplate({
      origin,
      heading: "Confirm your password change",
      intro: "Click the button below to confirm your UploadIn password change.",
      actionLabel: "Confirm password change",
      actionUrl: link,
      expiryNote: "This link expires in 1 hour and can only be used once.",
      ignoreNote: "If you did not request this, ignore this email — your password stays unchanged.",
    });
    const sent = await sendResendEmail(row.email, "Confirm your UploadIn password change", mail.html, mail.text);
    if (!sent) {
      console.error("[auth/change-password] confirmation email failed to send");
      // Roll back the pending change so a stale token never lingers.
      try {
        await supabase
          .from("app_users")
          .update({ pending_password_hash: null, pending_password_token_hash: null, pending_password_expires_at: null })
          .eq("id", user.id);
      } catch { /* best-effort rollback */ }
      return res.status(503).json({ error: "Could not send the confirmation email. Try again later." });
    }
    await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.password_change_requested", "app_user", user.id, { email: row.email });
    return res.json({ ok: true });
  } catch (e: any) {
    console.error("[auth/change-password] error:", e?.message || e);
    return res.status(503).json({ error: "Password change is unavailable right now. Try again later." });
  }
});

// POST /api/auth/change-password/confirm — CONFIRM step (batch 3, #5).
// PUBLIC, rate-limited per IP. Consumes the emailed link: the token is
// single-use (cleared on success), SHA-256 compared with
// timingSafeEqualStr, 1h expiry — same pattern as reset-password. On
// success the pending bcrypt hash becomes the account password and the
// login lockout counters are reset. Wrong/expired/used token answers
// with the same generic 400 — never reveals whether the token existed.
app.post("/api/auth/change-password/confirm", async (req, res) => {
  const body: any = req.body || {};
  const token = typeof body.token === "string" ? body.token : "";
  if (!checkAuthRateLimit(`changepw-confirm:${req.ip || "unknown"}`, 10, 3600 * 1000)) {
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }
  const invalid = () => res.status(400).json({ error: "This confirmation link is invalid or expired. Request a password change again from Settings." });
  if (!token || !supabase) return invalid();
  try {
    const { data: user, error } = await supabase
      .from("app_users")
      .select("id, email, pending_password_hash, pending_password_token_hash, pending_password_expires_at")
      .eq("pending_password_token_hash", hashVerificationToken(token))
      .maybeSingle();
    if (error) throw error;
    if (!user) return invalid();
    const storedHash = typeof user.pending_password_token_hash === "string" ? user.pending_password_token_hash : "";
    const pendingHash = typeof user.pending_password_hash === "string" ? user.pending_password_hash : "";
    const expiresAt = user.pending_password_expires_at ? new Date(user.pending_password_expires_at).getTime() : 0;
    if (!storedHash || !pendingHash || !timingSafeEqualStr(hashVerificationToken(token), storedHash)) return invalid();
    if (!expiresAt || Date.now() > expiresAt) return invalid();
    const { error: updateError } = await supabase
      .from("app_users")
      .update({ password_hash: pendingHash, pending_password_hash: null, pending_password_token_hash: null, pending_password_expires_at: null, failed_login_attempts: 0, locked_until: null })
      .eq("id", user.id);
    if (updateError) throw updateError;
    // Hacker fix #1: a confirmed password change must kill every
    // existing session — a stolen cookie from before the change dies
    // here, not in 7 days. The owner logs in again once; that is the
    // point of the fix.
    await revokeAllSessions(user.id);
    // Hacker fix #3: also clear the login lockout for ALL IPs.
    await clearLoginLockout(user.id);
    await logAudit({ userId: user.id, ip: auditActor(req).ip }, "auth.password_changed", "app_user", user.id, { email: user.email });
    return res.json({ ok: true });
  } catch (e: any) {
    console.error("[auth/change-password/confirm] error:", e?.message || e);
    return invalid();
  }
});

// GET /api/auth/me — session probe for the AppShell route guard.
// Returns the email + WhatsApp number (P3: Profile page), never the user
// id or anything else.
app.get("/api/auth/me", async (req: any, res) => {
  const user = req.user as { id: string; email: string } | undefined;
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  // is_owner: the AdminWok Dashboard (route + menu) is owner-only — the owner
  // is the session whose email is OWNER_EMAIL (the register-time owner
  // identity). No other admin account exists in v1.
  const isOwner = user.email.toLowerCase() === OWNER_EMAIL;
  if (supabase) {
    try {
      const { data } = await supabase.from("app_users").select("whatsapp").eq("id", user.id).single();
      if (data) return res.json({ email: user.email, whatsapp: data.whatsapp ?? null, is_owner: isOwner });
    } catch { /* fall through to email-only */ }
  }
  res.json({ email: user.email, whatsapp: null, is_owner: isOwner });
});

// --- Scheduler Logic ---

function isValidIsoDate(val: unknown): boolean {
  if (typeof val !== 'string' || !val) return false;
  const d = new Date(val);
  return Number.isFinite(d.getTime());
}

// --- Publish worker pool + stuck-row recovery ------------------------------
// HISTORY (2026-12-02, Fly logs): Fly.io trial machines stopped 5 min after
// start ("Trial machine stopping. To run for longer than 5m0s, add a credit
// card"). POST /api/v1/publish mode=now used to fire one publishContent
// worker per row concurrently — 6 workers for one 40+ MB video — and the
// machine SIGINT killed them all mid-publish, leaving rows stuck in
// 'uploading' forever (the scheduler only picks up 'queued' rows).
// The fix then was a single global promise chain (enqueuePublish):
// at most ONE publish at a time.
//
// 2026-12-09 the trial is OVER — the user added a card, the machine is
// always-on (no 5-minute kill). So the pool below replaces the chain:
// up to PUBLISH_WORKER_COUNT publishes run concurrently, at most ONE per
// destination account (different accounts publish in parallel; the same
// account never runs two publishes at once). The scheduler no longer
// awaits each publish — it dispatches what the pool can take and the
// next 1-minute tick dispatches more as slots free up.
//
// Guards that stay:
//   1. tryStartPublish() + staggered scheduled_at (user 2026-12-02
//      15:24 + 15:26 WIB): when the stagger is ON, publish STARTS are
//      still spaced STAGGER_MINUTES (10) apart. The pool only adds
//      concurrency on top of that spacing — it never overrides it.
//      mode=now never fires a publish directly: it creates rows with
//      staggered scheduled_at and the scheduler fires them through the
//      gate.
//   2. recoverStuckUploads(): each scheduler tick re-queues orphaned
//      'uploading' rows (orphaned by a deploy/restart now, not the trial
//      kill) so they get another chance instead of rotting forever.
//   3. The atomic claim inside publishContent(): only a queued/failed
//      row can start publishing. If another worker already claimed it,
//      the update touches 0 rows and we bail — the same video is never
//      published twice to the same account.
//
// REMOVED 2026-12-09 (v1.8.10): the machine-life check that refused to
// start a publish unless the machine had >= 2 min of life left
// (MACHINE_LIFE_SECONDS - process.uptime()). It existed ONLY because
// the trial machine died at 5 min. On an always-on machine
// process.uptime() grows without bound, so after 3 min of uptime the
// check would defer EVERY publish forever while the stagger is ON.
// The 10-minute stagger spacing above is the safety that stays; the
// trial-kill check is gone with the trial.
//
// NOTE on staleness: scheduled_uploads has NO updated_at column, so
// staleness is judged from scheduled_at. A row still 'uploading' 30+ min
// after its scheduled time cannot be a live publish: a deploy/restart
// kills the process within minutes, and the 1-min scheduler picks due
// rows up within ~1 min. The only theoretical overlap is a row
// publish-now'd long after its scheduled_at — that one is retried
// manually from the UI.

// One-video test scope (user 2026-12-02): only the designated test video
// may auto-post/recover. Stuck rows for any other video are LEFT ALONE
// here — the user deletes them by hand from the queue (mass delete), so
// recovery must not mark them failed (a failed row cannot be deleted
// through the API) and must not re-post them either.
const RECOVERY_DESIGNATED_TITLE = "Bang Upi emang legend!";
const RECOVERY_STALE_MINUTES = 30;
const RECOVERY_MAX_RETRIES = 3;

// 10-minute stagger between publish starts (user 2026-12-02 15:26 WIB:
// "gap must not be tight — 10 minutes is still fine", e.g. FB 10:00,
// TikTok 10:10, YouTube 10:20). The spacing is enforced in TWO places:
//   (a) scheduled_at — mode=now inserts rows 10 min apart and recovery
//       re-queues them 10 min apart. This survives machine restarts
//       (it lives in Supabase), so it is the primary enforcement.
//   (b) tryStartPublish() — an in-memory gate for rows that become due
//       together for other reasons (two videos scheduled at once, a
//       manual Publish Now). It resets on machine restart, so across a
//       restart two starts can land closer than 10 min apart — the
//       scheduled_at spacing in (a) is what keeps the gap honest.
//
// Stagger ON/OFF toggle (user 2026-12-03 10:22 WIB): the whole stagger
// can be switched off from Settings -> General (GET/POST
// /api/settings/stagger, stored in Supabase app_settings). ON is the
// default. OFF means no artificial delay anywhere — mode=now rows all
// get scheduled_at = now, Publish Now never 409s for stagger, and the
// gate below returns null (see publishGateReason). The user flips it
// off himself when he wants publishes to start immediately.
const STAGGER_MINUTES = 10;
const STAGGER_MS = STAGGER_MINUTES * 60 * 1000;
// Worker pool (v1.8.10): max publishes running at the same time.
// 3 is the starting value — the 256 MB machine streams each publish
// from disk (no buffering), and each publish holds one platform
// connection + one file stream; raise only if the machine shows
// headroom. The pool never overrides the stagger above: with the
// stagger ON, starts are still 10 min apart.
const PUBLISH_WORKER_COUNT = 3;
// Scheduler paging: max due rows read per 1-minute tick. The tick
// dispatches at most PUBLISH_WORKER_COUNT starts, so a page of 100 is
// far more than enough to find them; the bound only stops the query
// from loading an unbounded queue into memory.
const SCHEDULER_PAGE_SIZE = 100;
let lastPublishStartedAt = 0; // ms epoch of the last publishContent start

// Stagger setting (app_settings.stagger_enabled, JSON boolean).
// Cached 60s so the 1-minute scheduler tick doesn't hit the DB on every
// decision. FAIL-SAFE: any read error, missing table, or missing row
// reads as ON (current behavior) — a settings failure must never
// silently switch the app to no-delay mode.
const STAGGER_SETTING_KEY = "stagger_enabled";
const STAGGER_SETTING_CACHE_MS = 60 * 1000;
let staggerEnabledCache: { value: boolean; at: number } | null = null;

function parseStaggerSettingValue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (value && typeof value === "object" && typeof (value as any).enabled === "boolean") {
    return (value as any).enabled;
  }
  return true;
}

async function getStaggerEnabled(): Promise<boolean> {
  if (staggerEnabledCache && Date.now() - staggerEnabledCache.at < STAGGER_SETTING_CACHE_MS) {
    return staggerEnabledCache.value;
  }
  let value = true;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", STAGGER_SETTING_KEY)
        .single();
      if (error) {
        // Missing row (PGRST116) is the pre-migration state — silent ON.
        // Missing table (42P01/PGRST205) or any other error warns once
        // per cache window, then also defaults ON.
        if (error.code !== "PGRST116") {
          console.warn("[STAGGER] Setting read failed, defaulting ON:", error.message);
        }
      } else if (data) {
        value = parseStaggerSettingValue((data as any).value);
      }
    } catch (e: any) {
      console.warn("[STAGGER] Setting read threw, defaulting ON:", e?.message || e);
    }
  }
  staggerEnabledCache = { value, at: Date.now() };
  return value;
}

async function setStaggerEnabled(enabled: boolean): Promise<boolean> {
  if (!supabase) throw new Error("Storage offline");
  const { error } = await supabase
    .from("app_settings")
    .upsert(
      { key: STAGGER_SETTING_KEY, value: enabled, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
  if (error) throw error;
  staggerEnabledCache = { value: enabled, at: Date.now() };
  return enabled;
}

// --- 7-day Library retention setting (app_settings.library_retention_7d) --
// Same server-persisted pattern as the stagger toggle (user 2026-12-03
// 19:03 WIB). ON (default): a video's Supabase file is NOT deleted right
// after all its rows publish — it is kept 7 days so the Library
// repurpose flow can still reuse it, then deleted by the retention
// sweep. OFF: current behavior — delete as soon as all rows publish.
// FAIL-SAFE: any read error, missing table, or missing row reads as ON —
// a settings failure must never silently switch the app to immediate
// delete and strand Library repurposes.
const RETENTION_SETTING_KEY = "library_retention_7d";
const RETENTION_SETTING_CACHE_MS = 60 * 1000;
const RETENTION_DAYS = 7;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;
let libraryRetentionCache: { value: boolean; at: number } | null = null;

function parseRetentionSettingValue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (value && typeof value === "object" && typeof (value as any).enabled === "boolean") {
    return (value as any).enabled;
  }
  return true;
}

async function getLibraryRetentionEnabled(): Promise<boolean> {
  if (libraryRetentionCache && Date.now() - libraryRetentionCache.at < RETENTION_SETTING_CACHE_MS) {
    return libraryRetentionCache.value;
  }
  let value = true;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", RETENTION_SETTING_KEY)
        .single();
      if (error) {
        // Missing row (PGRST116) is the pre-migration state — silent ON.
        if (error.code !== "PGRST116") {
          console.warn("[RETENTION] Setting read failed, defaulting ON:", error.message);
        }
      } else if (data) {
        value = parseRetentionSettingValue((data as any).value);
      }
    } catch (e: any) {
      console.warn("[RETENTION] Setting read threw, defaulting ON:", e?.message || e);
    }
  }
  libraryRetentionCache = { value, at: Date.now() };
  return value;
}

async function setLibraryRetentionEnabled(enabled: boolean): Promise<boolean> {
  if (!supabase) throw new Error("Storage offline");
  const { error } = await supabase
    .from("app_settings")
    .upsert(
      { key: RETENTION_SETTING_KEY, value: enabled, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
  if (error) throw error;
  libraryRetentionCache = { value: enabled, at: Date.now() };
  return enabled;
}

// Returns null when a publish may start now, else the reason it must
// wait. Never blocks — callers leave the row queued and retry on a
// later scheduler tick. This gate only enforces the stagger spacing
// between starts; pool capacity and per-account serialization are
// enforced separately in tryStartPublishInner().
// (v1.8.10: the old machine-life check is gone — it refused starts
// unless the trial machine had >= 2 min of life left, and on the
// card-backed always-on machine it would defer every publish forever
// once process.uptime() passed 3 min. See the header comment above.)
async function publishGateReason(): Promise<string | null> {
  // Stagger OFF = no gate at all: the pool below decides purely on
  // capacity (PUBLISH_WORKER_COUNT) and per-account availability.
  if (!(await getStaggerEnabled())) return null;
  const now = Date.now();
  if (lastPublishStartedAt > 0) {
    const sinceLast = now - lastPublishStartedAt;
    if (sinceLast < STAGGER_MS) {
      const waitMin = Math.ceil((STAGGER_MS - sinceLast) / 60000);
      return `stagger: last publish started ${Math.floor(sinceLast / 60000)}m ago, next slot in ~${waitMin}m`;
    }
  }
  return null;
}

// --- Publish worker pool (v1.8.10) -----------------------------------------
// Replaces the old global promise chain (enqueuePublish): up to
// PUBLISH_WORKER_COUNT publishes run concurrently, at most ONE per
// destination account. State is in-process only — a machine restart
// resets it, and rows left 'uploading' by a restart are recovered by
// recoverStuckUploads() on the next tick.
const activePublishAccounts = new Set<string>(); // account_id with a live publish
let activePublishCount = 0; // live publishes (<= PUBLISH_WORKER_COUNT)

// Deferral kinds: 'gate' and 'pool' mean NO row can start this tick
// (the scheduler breaks); 'account' means only THIS row is blocked
// (the scheduler skips it and tries the next row).
type PublishDeferKind = "gate" | "pool" | "account";
type TryStartResult =
  | { run: Promise<void> }
  | { deferred: string; kind: PublishDeferKind };

// Serialize publish-start DECISIONS through one chain so two concurrent
// callers (scheduler tick and Publish Now) can never both pass the gate
// on the same stale lastPublishStartedAt. Only the decision is
// serialized — the publish itself runs in the background afterwards.
let publishGateChain: Promise<void> = Promise.resolve();

// Start a publish if the stagger gate allows it, a worker slot is free,
// and no publish to the same account is already running — else return
// { deferred, kind } (caller leaves the row queued). Sets the stagger
// clock at START so the 10-minute gap is measured between publish
// starts. The returned run is fire-and-forget: callers must NOT await
// it to start the next publish (the scheduler dispatches and moves on);
// the pool releases the slot in the run's finally, and a safety catch
// logs any unexpected rejection so a failed run can never crash the
// process as an unhandled rejection.
async function tryStartPublish(uploadItem: any): Promise<TryStartResult> {
  const task = publishGateChain.then(() => tryStartPublishInner(uploadItem));
  publishGateChain = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

async function tryStartPublishInner(uploadItem: any): Promise<TryStartResult> {
  const reason = await publishGateReason();
  if (reason !== null) {
    console.log(`[STAGGER] Deferring ${uploadItem.id} (${uploadItem.platform}): ${reason}.`);
    return { deferred: reason, kind: "gate" };
  }
  if (activePublishCount >= PUBLISH_WORKER_COUNT) {
    const msg = `pool full: ${activePublishCount}/${PUBLISH_WORKER_COUNT} publish workers busy`;
    console.log(`[POOL] Deferring ${uploadItem.id} (${uploadItem.platform}): ${msg}.`);
    return { deferred: msg, kind: "pool" };
  }
  const accountKey = String((uploadItem as any).account_id || "unknown");
  if (activePublishAccounts.has(accountKey)) {
    const msg = `account busy: another publish to this account is already running`;
    console.log(`[POOL] Deferring ${uploadItem.id} (${uploadItem.platform}): ${msg}.`);
    return { deferred: msg, kind: "account" };
  }
  // Claim the slot. Everything below is synchronous and the whole
  // decision runs serialized through publishGateChain, so two callers
  // can never claim the same account or the same worker slot — and the
  // atomic claim inside publishContent() still guards the same ROW.
  activePublishCount += 1;
  activePublishAccounts.add(accountKey);
  lastPublishStartedAt = Date.now();
  const run = publishContent(uploadItem).finally(() => {
    activePublishCount -= 1;
    activePublishAccounts.delete(accountKey);
  });
  // publishContent catches its own errors, but belt-and-braces: never
  // let a run rejection escape unobserved (Node crashes on unhandled
  // rejections, and the scheduler no longer awaits runs).
  run.catch((e: any) =>
    console.error(`[POOL] Publish run failed for ${uploadItem.id}:`, e?.message || e)
  );
  return { run };
}

// Shared staleness check for 'uploading' rows (recovery + delete): a row
// still 'uploading' 30+ min after its scheduled time cannot be a live
// publish (see the note above recoverStuckUploads). Used to decide
// whether a stuck row may be re-queued OR deleted. A row inside the
// window may still be actively publishing — never touch it.
function isStaleUploadRow(row: { status?: string; scheduled_at?: string }): boolean {
  if (row.status !== "uploading") return false;
  if (!isValidIsoDate(row.scheduled_at)) return false;
  return new Date(row.scheduled_at as string).getTime() < Date.now() - RECOVERY_STALE_MINUTES * 60 * 1000;
}

// (v1.8.10: the old global chain enqueuePublish()/publishChain was
// removed — the worker pool in tryStartPublish() replaces it.)

async function recoverStuckUploads(): Promise<void> {
  if (!supabase) return;
  const ownerId = await getOwnerId();
  const cutoff = new Date(Date.now() - RECOVERY_STALE_MINUTES * 60 * 1000).toISOString();
  const { data: stuck, error } = await owned(supabase
    .from("scheduled_uploads")
    .select("id, platform, account_id, title, video_url, status, retry_count, last_error, scheduled_at")
    .eq("status", "uploading")
    .lt("scheduled_at", cutoff), ownerId);
  if (error) {
    console.error("[RECOVERY] Stuck-row query failed:", error.message);
    return;
  }
  if (!stuck || stuck.length === 0) return;
  console.log(`[RECOVERY] Found ${stuck.length} stuck 'uploading' row(s) (scheduled >${RECOVERY_STALE_MINUTES}m ago).`);

  const { data: accounts } = await owned(supabase
    .from("connected_accounts")
    .select("id")
    .eq("status", "active"), ownerId);
  const activeIds = new Set(((accounts || []) as any[]).map((a: any) => a.id));

  // Deterministic slot order for the re-queue (user's example: FB, then
  // TikTok, then YouTube). Each re-queued row gets its own 10-minute
  // slot so the publish starts stay 10 minutes apart.
  const PLATFORM_ORDER = ["facebook_reels", "tiktok", "youtube", "instagram"];
  (stuck as any[]).sort(
    (a: any, b: any) => PLATFORM_ORDER.indexOf(a.platform) - PLATFORM_ORDER.indexOf(b.platform)
  );
  let slot = 0;

  for (const row of stuck as any[]) {
    try {
      // Not the designated test video: leave it alone. The user deletes
      // these by hand from the queue (mass delete); recovery neither
      // re-posts them nor marks them failed, so they stay deletable.
      if (row.title !== RECOVERY_DESIGNATED_TITLE) {
        console.log(`[RECOVERY] Leaving ${row.id} (${row.platform} — ${row.title}): not the designated test video.`);
        continue;
      }
      // Designated video, but the account was unbound: fail it, never retry.
      if (!activeIds.has(row.account_id)) {
        await owned(supabase.from("scheduled_uploads").update({
          status: "failed",
          last_error: "Account unbound — skipped by recovery",
        }).eq("id", row.id), ownerId);
        console.log(`[RECOVERY] Skipped ${row.id} (${row.platform}): account unbound.`);
        await handleVideoTerminalState(row.video_url).catch(() => {});
        continue;
      }
      // A previous attempt already failed permanently: leave it alone.
      if (row.last_error) {
        const classified = classifyPublishError(new Error(row.last_error));
        if (classified.category === "NON_RETRYABLE") {
          console.log(`[RECOVERY] Leaving ${row.id}: last error is non-retryable (${classified.reason}).`);
          continue;
        }
      }
      // Out of attempts: fail it so it stops cycling forever.
      if ((row.retry_count || 0) >= RECOVERY_MAX_RETRIES) {
        await owned(supabase.from("scheduled_uploads").update({
          status: "failed",
          last_error: `${row.last_error || "Publish timed out (server stopped mid-publish)"} — retries exhausted`,
        }).eq("id", row.id), ownerId);
        console.log(`[RECOVERY] Exhausted ${row.id} (${row.platform}): retries used up, marking failed.`);
        await handleVideoTerminalState(row.video_url).catch(() => {});
        continue;
      }
      // Recover: back to queued for the scheduler to pick up, in its own
      // 10-minute slot (slot 0 = now, slot 1 = +10m, slot 2 = +20m...)
      // when the stagger is ON. With the stagger OFF all rows go back
      // due now — same "no artificial delay" rule as mode=now.
      // retry_count is NOT bumped here — publishContent bumps it when it
      // actually runs, so the max-retries budget counts real attempts only.
      const staggerOn = await getStaggerEnabled();
      const slotAt = new Date(Date.now() + (staggerOn ? slot * STAGGER_MS : 0)).toISOString();
      slot++;
      await owned(supabase.from("scheduled_uploads").update({
        status: "queued",
        scheduled_at: slotAt,
      }).eq("id", row.id), ownerId);
      console.log(`[RECOVERY] Re-queued ${row.id} (${row.platform} — ${row.title}) for retry at ${slotAt}.`);
    } catch (e: any) {
      console.error(`[RECOVERY] Failed on row ${row.id}:`, e?.message || e);
    }
  }
}

async function processScheduledUploads() {
  if (!supabase) return;
  const ownerId = await getOwnerId();

  console.log(`[SCHEDULER] Checking for queued uploads at ${new Date().toISOString()}...`);

  // Self-heal rows orphaned by a dead machine before picking up new work.
  // Never throws — a recovery failure must not break the scheduler tick.
  await recoverStuckUploads().catch((e: any) =>
    console.error("[RECOVERY] Unexpected error:", e?.message || e)
  );

  // 7-day Library retention sweep (throttled internally to every 10
  // min): delete files whose videos fully published >7 days ago.
  // Never throws — a sweep failure must not break the scheduler tick.
  await sweepExpiredRetention().catch((e: any) =>
    console.error("[RETENTION] Sweep failed:", e?.message || e)
  );

  try {
    // Paged: at most SCHEDULER_PAGE_SIZE due rows per tick (oldest
    // first). The tick dispatches at most PUBLISH_WORKER_COUNT starts,
    // so one page is always enough to find them; started rows leave
    // 'queued', so the next tick's page naturally advances. Without
    // the bound, a big queue would load every due row into memory.
    const { data: uploads, error } = await owned(supabase
      .from("scheduled_uploads")
      .select("*")
      .eq("status", "queued")
      .lte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .range(0, SCHEDULER_PAGE_SIZE - 1), ownerId);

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
      // Dispatch through the worker pool — do NOT await the run: the
      // publish continues in the background and the next 1-minute tick
      // picks up more work as slots free. Deferral handling:
      //   'gate' (stagger spacing) / 'pool' (all workers busy): no row
      //   can start this tick — stop and leave the rest queued.
      //   'account' (this row's account is busy): skip this row and
      //   try the next one — a different account may still start.
      // Rows stay queued and are retried on later ticks; a failed row
      // never blocks the queue (publishContent marks it failed after
      // retries, and only 'queued' rows are selected here).
      const attempt = await tryStartPublish(upload);
      if ("deferred" in attempt) {
        if (attempt.kind === "account") continue;
        break;
      }
      // Started in the background — do not await.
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
    // P1 (H2): only this project's own Supabase Storage may be probed, via
    // a fresh signed URL, through the SSRF-safe fetch (allowlist + DNS
    // check + redirect re-validation + 30s timeout).
    const fetchUrl = await resolvePublishVideoUrl(url);
    const HEAD_BYTES = 8 * 1024 * 1024;
    const headRes = await fetchVideoSafe(fetchUrl, { maxBytes: HEAD_BYTES, headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } });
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
      const tailRes = await fetchVideoSafe(fetchUrl, { maxBytes: TAIL_BYTES, headers: { Range: `bytes=${start}-${totalLen - 1}` } });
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

  // P2 (H4): all row updates below are ownership-filtered. The row
  // object itself carries user_id (scheduler/publish-now select "*",
  // v1 inserts stamp it); fall back to the cached single owner.
  const ownerId = (uploadItem as any).user_id ?? (await getOwnerId());

  console.log(`[PUBLISH] Starting publish for: ${uploadItem.title} (${uploadItem.platform})`);

  // Guard: refuse to publish simulated/mock video URLs. Mark the queue row as
  // failed with a clear message and skip every platform API call. This runs
  // before status is flipped to 'uploading' so the row never visually
  // transitions through an in-progress state for a fundamentally bad input.
  if (isSimulatedVideoUrl(uploadItem.video_url)) {
    console.warn(
      `[PUBLISH] Refusing to publish ${uploadItem.id}: simulated video URL detected (${uploadItem.video_url}).`
    );
    await owned(supabase.from("scheduled_uploads").update({
      status: "failed",
      last_error: "Please upload a real video file first.",
    }).eq("id", uploadItem.id).in("status", ["queued", "failed"]), ownerId);

    if (uploadItem.content_id) {
      await owned(supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id), ownerId);
    }
    return;
  }

  // Atomically CLAIM the row before doing any work: only a queued/failed
  // row can start publishing. If another worker (the other machine's
  // scheduler, a queued Publish Now, an API mode=now call) already
  // claimed it, this update touches 0 rows and we bail — the same video
  // is never published twice to the same account. This also makes the
  // recovery safe: a row re-queued while a worker is mid-publish cannot
  // be claimed until that worker finishes.
  let claimed = false;
  try {
    const { data: claimedRows, error: claimError } = await owned(supabase.from("scheduled_uploads").update({
      status: "uploading",
      retry_count: (uploadItem.retry_count || 0) + 1
    }).eq("id", uploadItem.id).in("status", ["queued", "failed"]), ownerId).select("id");
    if (claimError) {
      console.error(`[PUBLISH] Claim query failed for ${uploadItem.id}:`, claimError.message);
      return;
    }
    claimed = Array.isArray(claimedRows) && claimedRows.length > 0;
  } catch (e: any) {
    console.error(`[PUBLISH] Claim failed for ${uploadItem.id}:`, e?.message || e);
    return;
  }
  if (!claimed) {
    console.log(`[PUBLISH] Skipping ${uploadItem.id}: row already claimed or terminal — not double-publishing.`);
    return;
  }

  // P2: audit the publish initiation. Scheduler, Publish Now and API
  // mode=now all funnel through here, so one hook covers every path.
  await logAudit(
    { userId: ownerId, ip: null },
    "publish",
    "scheduled_upload",
    uploadItem.id,
    { platform: uploadItem.platform, account_id: uploadItem.account_id }
  );

  try {
    let result;
    // Concurrency note (v1.8.10): per-account serialization lives in
    // tryStartPublish() (worker-pool claim) — two different accounts on
    // the SAME platform may now publish concurrently, so the old
    // per-platform set is gone. The atomic row claim above still
    // prevents the same row from publishing twice, and every caller
    // must go through tryStartPublish().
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
    await owned(supabase.from("scheduled_uploads").update({
      status: "published",
      publish_result: result,
      last_error: null
    }).eq("id", uploadItem.id), ownerId);

    // Best-effort: stamp the publish-completion time for the 7-day
    // Library retention clock (migration supabase-retention.sql).
    // Separate update so a missing column can never fail the publish.
    await markPublishedAt(uploadItem.id);

    // Terminal-state handler: one Telegram summary when all sibling rows
    // are done, plus storage auto-delete when all published. Best effort —
    // a failure here never fails the publish.
    await handleVideoTerminalState(uploadItem.video_url).catch((e: any) =>
      console.error("[PUBLISH] Terminal-state handler failed:", e?.message || e)
    );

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
      await owned(supabase.from("contents").update({ status: "posted" }).eq("id", uploadItem.content_id), ownerId);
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

    await owned(supabase.from("scheduled_uploads").update({
      status: isPermanentFailure ? "failed" : "queued",
      last_error: err.message,
      retry_count: currentRetries + 1
    }).eq("id", uploadItem.id), ownerId);

    // A permanently failed row can also be the last one for its video:
    // send the batched Telegram summary once every sibling row is terminal.
    if (isPermanentFailure) {
      await handleVideoTerminalState(uploadItem.video_url).catch((e: any) =>
        console.error("[PUBLISH] Terminal-state handler failed:", e?.message || e)
      );
    }

    if (uploadItem.content_id && isPermanentFailure) {
      await owned(supabase.from("contents").update({ status: "failed" }).eq("id", uploadItem.content_id), ownerId);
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
  //    read stream. P1 (H2): the fetch goes through the SSRF allowlist
  //    (own Supabase Storage only, via a fresh signed URL) with a 30s
  //    timeout and a 100MB cap — the old code fetched ANY http(s) URL.
  let mediaBody: any;
  if (item.video_url.startsWith('http')) {
    try {
      const fetchUrl = await resolvePublishVideoUrl(item.video_url);
      const response = await fetchVideoSafe(fetchUrl, { maxBytes: VIDEO_MAX_BYTES });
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
  // P1 (C3): tokens are stored encrypted — decrypt once here, in memory only.
  const { accessToken, refreshToken } = decryptAccountTokens(account);
  if (!accessToken) throw new Error("TikTok account has no access token. Please reconnect.");
  // Refresh ~60s before the recorded expiry to absorb clock skew. If we have no
  // expires_at we trust whatever's on the row.
  const expiresAtMs = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  const needsRefresh = expiresAtMs > 0 && expiresAtMs - Date.now() < 60_000;
  if (!needsRefresh || !refreshToken) return accessToken;

  if (!TIKTOK_CLIENT_KEY || !TIKTOK_CLIENT_SECRET) {
    // Without server credentials we can't refresh; fall back to the stored
    // token and let the API surface the auth error if it's expired.
    return accessToken;
  }

  console.log(`[PUBLISH] [TikTok] ${account.id} access token near expiry, refreshing...`);
  const refreshRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: TIKTOK_CLIENT_KEY,
      client_secret: TIKTOK_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });
  const refreshData: any = await refreshRes.json().catch(() => ({}));
  if (!refreshRes.ok || !refreshData?.access_token) {
    console.warn('[PUBLISH] [TikTok] refresh failed, falling back to stored token:', refreshData?.error || refreshRes.status);
    return accessToken;
  }

  // Persist the refreshed credentials so subsequent publishes don't refresh
  // again. Keep refresh_token intact if TikTok didn't return a new one.
  // P1 (C3): re-encrypt before storing.
  if (supabase) {
    await owned(supabase.from('connected_accounts').update({
      access_token: encryptTokenValue(refreshData.access_token),
      refresh_token: encryptTokenValue(refreshData.refresh_token || refreshToken),
      expires_at: refreshData.expires_in
        ? new Date(Date.now() + refreshData.expires_in * 1000).toISOString()
        : account.expires_at,
    }).eq('id', account.id), await getOwnerId());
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
// P1 (H1/H2): the old 500MB ceiling is gone — every fetch path caps at
// VIDEO_MAX_BYTES (100MB), matching the multer + bucket caps.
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
 * Download a video from this project's own Supabase Storage (only — the
 * SSRF allowlist rejects every other host) to a temp file on disk and
 * return the path + size + content type. We deliberately do NOT buffer the
 * bytes in RAM: on the free 256MB Fly machine a 24MB video held in a
 * Buffer (plus a second copy inside the uploader) OOM-killed node.
 * Callers MUST delete the returned filePath when done (finally block).
 * Used for the FILE_UPLOAD push to TikTok and the resumable upload to
 * Facebook Reels — the server is the only party that ever touches the
 * bytes, so TikTok never resolves the source URL and no domain ownership
 * is ever checked. Fails fast if the URL isn't our Supabase Storage, the
 * response isn't 2xx, exceeds the 100MB ceiling, or the body is missing.
 */
async function downloadVideoToDisk(
  url: string,
  itemId: string
): Promise<{ filePath: string; contentType: string; size: number }> {
  // P1 (H2/H1): only this project's own Supabase Storage may be fetched,
  // via a fresh signed URL, through the SSRF allowlist (https only, own
  // host only, DNS-checked, 30s timeout, 100MB cap). Bytes stream to disk
  // with a live byte count — the transfer aborts the moment the cap is
  // exceeded, so a missing Content-Length can't smuggle a giant file in.
  // Callers MUST delete the returned filePath when done (finally block).
  // Used for the FILE_UPLOAD push to TikTok and the resumable upload to
  // Facebook Reels — the server is the only party that ever touches the
  // bytes, so TikTok never resolves the source URL and no domain ownership
  // is ever checked.
  if (typeof url !== 'string' || !url) {
    throw new Error('Video download requires a video URL');
  }
  const fetchUrl = await resolvePublishVideoUrl(url);
  const safeId = String(itemId).replace(/[^a-zA-Z0-9-_]/g, '');
  const tmpPath = `uploads/dl-${safeId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.tmp`;
  console.log(`[PUBLISH] ${itemId} downloading source video to disk: ${tmpPath}`);
  const res = await fetchVideoSafe(fetchUrl, { maxBytes: VIDEO_MAX_BYTES });
  if (!res.body) {
    throw new Error('Fetched video from storage but body was missing');
  }
  let received = 0;
  await new Promise<void>((resolve, reject) => {
    const ws = fs.createWriteStream(tmpPath);
    const counter = new Transform({
      transform(chunk: any, _enc: any, cb: any) {
        received += chunk.length;
        if (received > VIDEO_MAX_BYTES) {
          cb(new Error(`Video too large: exceeds ${VIDEO_MAX_BYTES} bytes.`));
        } else {
          cb(null, chunk);
        }
      },
    });
    (res.body as any).pipe(counter).pipe(ws);
    ws.on('finish', resolve);
    ws.on('error', reject);
    counter.on('error', reject);
    (res.body as any).on('error', reject);
  }).catch((e: any) => {
    try { fs.unlinkSync(tmpPath); } catch { /* best effort */ }
    throw e;
  });
  const size = fs.statSync(tmpPath).size;
  if (size === 0) {
    try { fs.unlinkSync(tmpPath); } catch { /* best effort */ }
    throw new Error('Fetched video from storage but body was empty');
  }
  if (size > VIDEO_MAX_BYTES) {
    try { fs.unlinkSync(tmpPath); } catch { /* best effort */ }
    throw new Error(
      `Video too large: ${size} bytes (limit ${VIDEO_MAX_BYTES}).`
    );
  }
  // TikTok's FILE_UPLOAD requires Content-Type: video/mp4 on each PUT.
  // Supabase Storage typically returns video/mp4 for our pipeline (PR #12),
  // but if it doesn't we override since the queue only ever stores .mp4 from
  // the upload route.
  const declared = (res.headers.get('content-type') || '').toLowerCase();
  const contentType = declared.startsWith('video/') ? declared : 'video/mp4';
  console.log(
    `[PUBLISH] ${itemId} downloaded ${size} bytes to disk (Content-Type: ${contentType})`
  );
  return { filePath: tmpPath, contentType, size };
}

/**
 * PUT all chunks of the video file to TikTok's signed upload_url, streaming
 * each chunk straight from disk. Performs a single PUT for
 * total_chunk_count === 1, otherwise iterates per-chunk with the required
 * Content-Range header. Throws on any non-2xx response so the caller
 * surfaces the failure into last_error rather than silently marking the
 * queue row published. Never loads the file into RAM.
 */
async function uploadBytesToTikTok(
  uploadUrl: string,
  filePath: string,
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
      body: fs.createReadStream(filePath) as any,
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
    const chunkLen = end - start + 1;
    console.log(
      `[PUBLISH] [TikTok] ${itemId} PUT ${i + 1}/${totalChunkCount} -> ` +
        `bytes ${start}-${end}/${videoSize} (${chunkLen} bytes)`
    );
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(chunkLen),
        'Content-Range': `bytes ${start}-${end}/${videoSize}`,
      },
      body: fs.createReadStream(filePath, { start, end }) as any,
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
  const { data: account, error: accErr } = await owned(supabase
    .from('connected_accounts')
    .select('id, platform, access_token, refresh_token, expires_at, external_id')
    .eq('id', item.account_id), (item as any).user_id ?? (await getOwnerId()))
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
  // NOTE (JANGAN DIUBAH SEMBARANGAN): SELF_ONLY ini SENGAJA, bukan bug.
  // Sampai aplikasi TikTok lolos audit/review TikTok, video TIDAK BISA
  // publik — ganti ke PUBLIC_EVERYONE / FOLLOWERS sebelum audit lolos hanya
  // bikin publish gagal (error unaudited_client_can_only_post_to_private).
  // Setelah audit lolos, baru longgarkan ke negosiasi `allowed` di bawah.
  // Sambil menunggu audit, alternatif tanpa audit: pakai mode draft/inbox
  // (scope video.upload) — lihat FREE_DEPLOY_NOTES.md.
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

  // 4a. Download the video to a temp file on disk (NOT into RAM — a 24MB
  //     video buffered in memory OOM-killed the 256MB server) before we
  //     init, so we know the exact video_size to declare. Supabase Storage
  //     URLs are public per PR #12; this is a server-to-server fetch.
  //     The temp file is deleted right after the PUT in 4b (finally).
  const { filePath: videoFilePath, contentType: videoContentType, size: videoSize } = await downloadVideoToDisk(
    videoUrl,
    item.id
  );
  const plan = planTikTokChunks(videoSize);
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
    if (code === 'unaudited_client_can_only_post_to_private_accounts') {
      throw new Error(
        `TikTok publish failed: ${code} - App TikTok belum lolos audit dan akun tujuan masih publik. ` +
        `Solusi: set akun TikTok ke Private sementara (Profile > Settings > Privacy > Private account), lalu Retry — ` +
        `video ter-post sebagai private dan bisa diubah ke Public di aplikasi TikTok. Atau tunggu audit production lolos.`
      );
    }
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
  //     The temp file is deleted afterwards either way — the status poll
  //     in step 5 doesn't need the bytes.
  try {
    await uploadBytesToTikTok(uploadUrl, videoFilePath, videoContentType, plan, item.id);
  } catch (uploadErr: any) {
    console.error(
      `[PUBLISH] [TikTok] ${item.id} FILE_UPLOAD PUT failed (publish_id=${publishId}):`,
      uploadErr?.message || uploadErr
    );
    throw uploadErr;
  } finally {
    try { fs.unlinkSync(videoFilePath); } catch { /* best effort */ }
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
  //    accessible HTTPS URL that Meta's servers can fetch. P1 (H1/H2): the
  //    bucket is private, so an own-Supabase URL is converted to a fresh
  //    1-hour signed URL first — a signed URL is still a plain public
  //    https URL Meta can fetch; the old "signed URLs are rejected"
  //    assumption no longer applies. Anything outside our own Supabase
  //    Storage is rejected by the allowlist in resolve/fetch time.
  const videoUrl: unknown = item.video_url;
  if (typeof videoUrl !== 'string' || !videoUrl.startsWith('https://')) {
    throw new Error('Instagram requires a public https:// video URL accessible by Meta Graph API.');
  }
  if (videoUrl.includes('localhost') || videoUrl.includes('127.0.0.1')) {
    throw new Error('Instagram requires a public video_url accessible by Meta Graph API. Localhost URLs are not supported.');
  }
  const resolvedVideoUrl = await resolvePublishVideoUrl(videoUrl);

  // 2. Load the connected Instagram account.
  const { data: account, error: accErr } = await owned(supabase
    .from('connected_accounts')
    .select('id, platform, access_token, external_id, expires_at, payload')
    .eq('id', item.account_id), (item as any).user_id ?? (await getOwnerId()))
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

  // P1 (C3): stored token is encrypted — decrypt once here, in memory only.
  const accessToken = decryptAccountTokens(account).accessToken;
  if (!accessToken) {
    throw new Error('Instagram account has no access token. Please reconnect.');
  }

  // Check if token might be expired
  if (account.expires_at) {
    const expiresAt = new Date(account.expires_at).getTime();
    if (expiresAt > 0 && expiresAt < Date.now()) {
      throw new Error('Instagram access token is expired. Please reconnect or refresh the token.');
    }
  }

  console.log(`[PUBLISH] [Instagram] ${item.id} starting Reels publish for IG user ${igUserId}`);

  // Instagram direct-login accounts (payload.auth_method =
  // "instagram_direct") publish against graph.instagram.com; Facebook-
  // Page-linked accounts — and all legacy rows, which carry no marker —
  // keep graph.facebook.com. The container/publish endpoints are the same
  // paths on both hosts, so this is a host switch only: one function,
  // shared poll + media_publish + permalink logic.
  const igGraphHost = (account as any)?.payload?.auth_method === 'instagram_direct'
    ? 'graph.instagram.com'
    : 'graph.facebook.com';
  console.log(`[PUBLISH] [Instagram] ${item.id} Graph host: ${igGraphHost}`);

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
    video_url: resolvedVideoUrl,
    caption: caption,
    share_to_feed: 'true',
    access_token: accessToken,
  });

  const containerRes = await fetch(
    `https://${igGraphHost}/v23.0/${igUserId}/media`,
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
      `https://${igGraphHost}/v23.0/${creationId}?fields=status_code,status&access_token=${accessToken}`,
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
    `https://${igGraphHost}/v23.0/${igUserId}/media_publish`,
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
        `https://${igGraphHost}/v23.0/${mediaId}?fields=permalink&access_token=${accessToken}`,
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
  const { data: account, error: accErr } = await owned(supabase
    .from('connected_accounts')
    .select('id, platform, access_token, external_id, expires_at')
    .eq('id', item.account_id), (item as any).user_id ?? (await getOwnerId()))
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

  // P1 (C3): stored token is encrypted — decrypt once here, in memory only.
  const pageAccessToken = decryptAccountTokens(account).accessToken;
  if (!pageAccessToken) {
    throw new Error('Facebook Reels account has no access token. Please reconnect.');
  }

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

  // 4. Download the video to a temp file on disk (NOT into RAM — a 24MB
  //    video buffered in memory OOM-killed the 256MB server). Deleted via
  //    cleanupVideo() at every exit after this point.
  console.log(`[PUBLISH] [FacebookReels] ${item.id} downloading video from ${videoUrl}`);
  const { filePath: videoFilePath, size: videoSize } = await downloadVideoToDisk(videoUrl, item.id);
  const cleanupVideo = () => { try { fs.unlinkSync(videoFilePath); } catch { /* best effort */ } };
  console.log(`[PUBLISH] [FacebookReels] ${item.id} downloaded ${videoSize} bytes to disk`);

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
    cleanupVideo();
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
    `bytes=${videoSize} (Meta resumable upload)`
  );

  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': `OAuth ${pageAccessToken}`,
      'offset': '0',
      'file_size': String(videoSize),
      // Meta's rupload validation REQUIRES either (Content-Length AND
      // X-Entity-Length) or Transfer-Encoding alone. A stream body makes
      // node-fetch send chunked Transfer-Encoding with NO Content-Length,
      // which Meta rejects with HTTP 400 "Invalid Header format". Sending
      // both length headers makes fetch use Content-Length (no chunking).
      'Content-Length': String(videoSize),
      'X-Entity-Length': String(videoSize),
      'Content-Type': 'application/octet-stream',
    },
    body: fs.createReadStream(videoFilePath) as any,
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
      `  size=${videoSize} bytes\n` +
      `  meta_error_type=${metaType}\n` +
      `  meta_error_code=${metaCode}\n` +
      `  meta_error_subcode=${metaSubcode}\n` +
      `  meta_error_message=${metaMsg}\n` +
      `  raw_body=${uploadBodyText.slice(0, 1000)}`
    );
    cleanupVideo();
    throw new Error(
      `Facebook Reels video upload failed: HTTP ${uploadRes.status} ` +
      `(code=${metaCode}, type=${metaType}): ${metaMsg}`
    );
  }
  cleanupVideo();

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
        const ownerId = await ownerIdForReq(req);
        const { platform } = req.query;
        let query = supabase.from("platform_analytics_snapshots").select("*").order("created_at", { ascending: false });
        
        if (platform && platform !== 'all') {
            query = query.eq("platform", platform);
        }

        const { data, error } = await owned(query, ownerId);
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

        // Only real data ever counts: snapshots written with data_status 'mock'
        // (invented numbers from the old refresh path) must never be summed
        // or returned. 'real' and 'quota_limited' (stale real data) are the
        // only statuses that may feed the Dashboard.
        const snapshots = Object.values(latestSnapshots).filter(
            (s: any) => s.data_status === 'real' || s.data_status === 'quota_limited'
        );
        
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
        const ownerId = await ownerIdForReq(req);
        const { platform } = req.query;
        let query = supabase.from("content_platform_analytics").select("*").order("posted_at", { ascending: false });
        
        if (platform && platform !== 'all') {
            query = query.eq("platform", platform);
        }

        const { data, error } = await owned(query, ownerId);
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
        const ownerId = await ownerIdForReq(req);
        const { data, error } = await owned(supabase.from("platform_analytics_snapshots").select("*").order("created_at", { ascending: false }), ownerId);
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
        const ownerId = await ownerIdForReq(req);
        const { limit = 5, platform } = req.query;
        let query = supabase.from("content_platform_analytics").select("*").order("views", { ascending: false }).limit(Number(limit));
        
        if (platform && platform !== 'all') {
            query = query.eq("platform", platform);
        }

        const { data, error } = await owned(query, ownerId);
        if (error) throw error;
        res.json(data);
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// --- Channel analytics (Wahdx model, 2026-12-04) ---------------------------
// The Analytics page is CHANNEL analytics (views, followers/subscribers,
// total videos per channel/platform) — NOT publishing analytics. The
// Dashboard keeps the publishing sections; this page must contain ZERO
// of: Requests/Attempts/Published/Failed/Success rate, Published-vs-failed
// chart, By-platform publishing table, Workspace status cards, Next Post,
// queue, activity feed.
//
// Data flow (feasibility research 2026-12-04):
//   POST /api/analytics/refresh — heavy paginated aggregation per
//     account: one platform_analytics_snapshots row ('real') + one
//     content_platform_analytics row per video. Throttled to once per
//     15 min per account (CACHE_TTL, same map as YouTube).
//   GET /api/analytics/channels — the ONLY endpoint the Analytics page
//     reads. Totals/counts come from the snapshots + content rows; cheap
//     single-call profile stats (YouTube channels.list, TikTok user.info,
//     IG profile, FB Page info) and Top-videos lists are fetched live,
//     cached 15 min, so a page view never pays the paginated cost.
//     YouTube daily views come from the Analytics API (10 quota units,
//     cached 15 min). Top videos are live (not from the content table)
//     because that table has NO permalink column — stored rows cannot
//     link out ("Open on TikTok" needs share_url / permalink).
//   Per-platform metric availability (current tokens, 2026-12-04):
//     YouTube   — everything works now (subs/views/videos + daily chart).
//     TikTok    — followers/likes/videos/views need user.info.stats +
//                 video.list (added to the authorize URL 2026-12-04;
//                 reconnect kehidupan+62; ALSO verify both scopes are
//                 enabled for the TikTok app in the portal — under review,
//                 the authorize URL may silently drop unapproved scopes).
//     Instagram — followers/following/videos/likes work now (both paths);
//                 total views need instagram_business_manage_insights
//                 (direct) / instagram_manage_insights (legacy).
//     Facebook  — followers/videos work now; views need read_insights
//                 (28-day Page-insights window, labelled as such).
//   A metric the token cannot fetch is NEVER shown as 0: snapshots store
//   NULL for unknown totals and the endpoint returns a needs_reconnect
//   state with the missing scope; the UI renders "—" + reason + a
//   Reconnect action. (Caveat: the orphaned /api/analytics/overview
//   endpoint coerces NULL to 0 when summing — no page renders it since
//   the Dashboard moved to publishing analytics.)

// Error carrying a reconnect action: the token lacks a scope (or the
// scope was never granted). The refresh loop records it; the channels
// endpoint surfaces it per account/metric.
function channelScopeError(message: string, missingScope: string): any {
  const e: any = new Error(message);
  e.needsReconnect = true;
  e.missingScope = missingScope;
  return e;
}

// Classify a platform error object: "scope" (permission/scope —
// reconnect with a wider scope), "expired" (token dead — reconnect),
// "quota" (YouTube quota guard), "needs_enable" (Analytics API not
// enabled in the Google project), anything else "other".
function channelErrorKind(err: any): "scope" | "expired" | "quota" | "needs_enable" | "other" {
  const code = err?.code;
  const msg = String(err?.message || err?.error?.message || err || "");
  const hay = `${code ?? ""} ${msg}`.toLowerCase();
  if (code === 190 || /token.*expired|expired.*token|invalid.*token/i.test(msg)) return "expired";
  if (/quota|exceeded/i.test(msg)) return "quota";
  if (/not been used in project|has not been used|api.*not enabled|disabled/i.test(msg)) return "needs_enable";
  if (
    code === 200 || code === 10 ||
    /scope|permission|not authorized|unauthorized|insufficient/i.test(hay)
  ) return "scope";
  return "other";
}

// --- TikTok channel fetch (refresh) ---
async function refreshTikTokChannel(account: any, ownerId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not initialized");
  const cacheKey = `ref_tt_${account.id}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return;

  const accessToken = await getValidTikTokAccessToken(account as TikTokAccountRow);
  // Profile stats need user.info.stats (authorize URL, 2026-12-04).
  // user.info.basic alone returns NO stats at all.
  const infoRes = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url,follower_count,following_count,likes_count,video_count",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const infoData: any = await infoRes.json().catch(() => ({}));
  const infoErr = infoData?.error;
  if (!infoRes.ok || infoErr || !infoData?.data?.user) {
    const kind = channelErrorKind(infoErr || { message: `HTTP ${infoRes.status}` });
    if (kind === "scope") {
      throw channelScopeError(
        "TikTok stats need the 'user.info.stats' permission — reconnect the TikTok account to enable it.",
        "user.info.stats"
      );
    }
    if (kind === "expired") throw new Error("TikTok access token is expired. Please reconnect.");
    throw new Error(`TikTok profile fetch failed: ${infoErr?.message || infoErr?.code || `HTTP ${infoRes.status}`}`);
  }
  const user = infoData.data.user;

  // Video list needs video.list (authorize URL, 2026-12-04). Page through
  // all public videos (20/page, capped at 10 pages / 200 videos) to sum
  // views and store per-video rows. If the scope is missing, the snapshot
  // below still records the real followers/likes — but total_views stays
  // NULL (unknown, never 0) and the scope error is thrown after the
  // insert so the refresh response records the gap.
  let videos: any[] = [];
  let cursor: any = 0;
  let hasMore = true;
  let pages = 0;
  let videoListBlocked: any = null;
  while (hasMore && pages < 10) {
    pages++;
    const listRes = await fetch("https://open.tiktokapis.com/v2/video/list/", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        max_count: 20,
        cursor,
        fields: ["id", "title", "cover_image_url", "share_url", "view_count", "like_count", "comment_count", "share_count", "create_time"],
      }),
    });
    const listData: any = await listRes.json().catch(() => ({}));
    const listErr = listData?.error;
    if (!listRes.ok || listErr) {
      const kind = channelErrorKind(listErr || { message: `HTTP ${listRes.status}` });
      if (kind === "scope") {
        videoListBlocked = channelScopeError(
          "TikTok videos need the 'video.list' permission — reconnect the TikTok account to enable it.",
          "video.list"
        );
        break;
      }
      throw new Error(`TikTok video list failed: ${listErr?.message || listErr?.code || `HTTP ${listRes.status}`}`);
    }
    videos = videos.concat(listData?.data?.videos || []);
    hasMore = !!listData?.data?.has_more;
    cursor = listData?.data?.cursor;
    if (cursor === undefined || cursor === null) hasMore = false;
  }

  const sum = (key: string) => videos.reduce((a, v) => a + (Number(v[key]) || 0), 0);
  await supabase.from("platform_analytics_snapshots").insert({
    platform: "tiktok",
    account_id: account.id,
    user_id: ownerId,
    total_views: videoListBlocked ? null : sum("view_count"),
    total_followers: Number(user.follower_count) || 0,
    total_likes: Number(user.likes_count) || 0,
    total_comments: videoListBlocked ? null : sum("comment_count"),
    total_shares: videoListBlocked ? null : sum("share_count"),
    data_status: "real",
  });
  for (const v of videos) {
    await supabase.from("content_platform_analytics").upsert({
      platform: "tiktok",
      account_id: account.id,
      user_id: ownerId,
      external_content_id: String(v.id),
      title: v.title || "",
      thumbnail_url: v.cover_image_url || null,
      posted_at: v.create_time ? new Date(Number(v.create_time) * 1000).toISOString() : null,
      views: Number(v.view_count) || 0,
      likes: Number(v.like_count) || 0,
      comments: Number(v.comment_count) || 0,
      shares: Number(v.share_count) || 0,
      data_status: "real",
    }, { onConflict: "account_id,external_content_id" });
  }
  youtubeMetadataCache.set(cacheKey, { data: true, timestamp: Date.now() });
  if (videoListBlocked) throw videoListBlocked;
}

// Instagram host switch, same as publishToInstagram: direct-login rows
// (payload.auth_method = "instagram_direct") use graph.instagram.com
// with /me; legacy Facebook-Page rows use graph.facebook.com with the
// IG user id.
function igGraphForAccount(account: any): { host: string; userPath: string; isDirect: boolean } {
  const isDirect = (account as any)?.payload?.auth_method === "instagram_direct";
  return {
    host: isDirect ? "graph.instagram.com" : "graph.facebook.com",
    userPath: isDirect ? "me" : String(account.external_id),
    isDirect,
  };
}

// GET helper for IG reads (profile / media / insights). Throws an error
// with .kind set (see channelErrorKind).
async function igGet(account: any, accessToken: string, path: string): Promise<any> {
  const { host, userPath } = igGraphForAccount(account);
  const url = `https://${host}/v23.0/${userPath}${path}${path.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url, { method: "GET" });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    const err: any = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.graphError = data?.error;
    err.kind = channelErrorKind(data?.error || {});
    throw err;
  }
  return data;
}

// Per-media total views (lifetime) via the insights API. Needs
// instagram_business_manage_insights (direct) / instagram_manage_insights
// (legacy) — a permission error here is a scope gap, not a zero.
async function igInsightsViews(account: any, accessToken: string, mediaId: string): Promise<number> {
  const { host } = igGraphForAccount(account);
  const url = `https://${host}/v23.0/${encodeURIComponent(mediaId)}/insights?metric=views&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url, { method: "GET" });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    const err: any = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.graphError = data?.error;
    err.kind = channelErrorKind(data?.error || {});
    throw err;
  }
  const values = data?.data?.[0]?.values || [];
  return values.reduce((a: number, v: any) => a + (Number(v.value) || 0), 0);
}

// --- Instagram channel fetch (refresh) ---
async function refreshInstagramChannel(account: any, ownerId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not initialized");
  const cacheKey = `ref_ig_${account.id}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return;
  const { accessToken } = decryptAccountTokens(account);
  if (!accessToken) throw new Error("Instagram account has no access token. Please reconnect.");
  if (account.expires_at && new Date(account.expires_at).getTime() < Date.now()) {
    throw new Error("Instagram access token is expired. Please reconnect.");
  }
  const { isDirect } = igGraphForAccount(account);
  const insightsScope = isDirect ? "instagram_business_manage_insights" : "instagram_manage_insights";

  // Profile: followers/following/media counts work with the basic scopes
  // on both paths.
  let profile: any;
  try {
    profile = await igGet(account, accessToken, "?fields=id,username,followers_count,follows_count,media_count");
  } catch (e: any) {
    if (e.kind === "scope") {
      throw channelScopeError(
        "Instagram profile needs the basic Instagram permission — reconnect the account to enable it.",
        isDirect ? "instagram_business_basic" : "instagram_basic"
      );
    }
    throw e;
  }

  // Media: page through all media (limit 100/page, cap 2 pages / 200
  // items). Only VIDEO / REELS rows are stored — ClipForge is a Reels
  // clipper, and the Videos card counts Reels/video posts.
  const mediaFields = "id,caption,media_type,media_product_type,thumbnail_url,timestamp,like_count,comments_count,permalink";
  let media: any[] = [];
  let after: string | null = null;
  let mediaPages = 0;
  do {
    mediaPages++;
    const page = await igGet(account, accessToken, `/media?fields=${mediaFields}&limit=100${after ? `&after=${after}` : ""}`);
    media = media.concat(page?.data || []);
    after = page?.paging?.cursors?.after || null;
  } while (after && mediaPages < 2);
  const videos = media.filter((m: any) => m.media_type === "VIDEO" || m.media_product_type === "REELS");

  // Total views need the insights scope (added 2026-12-04). Probe the
  // first video: a permission error means the scope is missing — store
  // rows with views NULL (unknown, never 0) and throw after the insert
  // so the refresh response records the gap.
  let viewsBlocked: any = null;
  const viewsById = new Map<string, number>();
  if (videos.length > 0) {
    try {
      viewsById.set(String(videos[0].id), await igInsightsViews(account, accessToken, videos[0].id));
      for (let i = 1; i < videos.length; i += 10) {
        const batch = videos.slice(i, i + 10);
        const results = await Promise.all(batch.map(async (v: any) => {
          try { return [String(v.id), await igInsightsViews(account, accessToken, v.id)] as const; }
          catch { return [String(v.id), null] as const; }
        }));
        for (const [id, val] of results) if (val !== null) viewsById.set(id, val);
      }
    } catch (e: any) {
      if (e.kind === "scope") {
        viewsBlocked = channelScopeError(
          `Instagram views need the '${insightsScope}' permission — reconnect the account to enable it.`,
          insightsScope
        );
      } else { throw e; }
    }
  }
  const totalViews = viewsBlocked ? null : [...viewsById.values()].reduce((a, b) => a + b, 0);
  const totalLikes = videos.reduce((a, v) => a + (Number(v.like_count) || 0), 0);

  await supabase.from("platform_analytics_snapshots").insert({
    platform: "instagram",
    account_id: account.id,
    user_id: ownerId,
    total_views: totalViews,
    total_followers: Number(profile.followers_count) || 0,
    total_likes: totalLikes,
    total_comments: videos.reduce((a, v) => a + (Number(v.comments_count) || 0), 0),
    total_shares: null,
    data_status: "real",
  });
  for (const v of videos) {
    await supabase.from("content_platform_analytics").upsert({
      platform: "instagram",
      account_id: account.id,
      user_id: ownerId,
      external_content_id: String(v.id),
      title: v.caption || "",
      thumbnail_url: v.thumbnail_url || null,
      posted_at: v.timestamp || null,
      views: viewsById.has(String(v.id)) ? viewsById.get(String(v.id))! : null,
      likes: Number(v.like_count) || 0,
      comments: Number(v.comments_count) || 0,
      shares: null,
      data_status: "real",
    }, { onConflict: "account_id,external_content_id" });
  }
  youtubeMetadataCache.set(cacheKey, { data: true, timestamp: Date.now() });
  if (viewsBlocked) throw viewsBlocked;
}

// Facebook Page views (28-day window) via Page insights. Needs
// read_insights (added 2026-12-04). Tries page_media_view first, then
// page_video_views — metric names differ across Graph versions. The
// card is labelled "Views (28 days)", never a lifetime total.
async function fbPageViews28d(pageId: string, pageAccessToken: string): Promise<number> {
  for (const metric of ["page_media_view", "page_video_views"]) {
    const res = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(pageId)}/insights?metric=${metric}&period=days_28&access_token=${encodeURIComponent(pageAccessToken)}`, { method: "GET" });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      if (channelErrorKind(data?.error || {}) === "scope") {
        const err: any = new Error(data?.error?.message || "Insights permission missing");
        err.kind = "scope";
        throw err;
      }
      continue; // unknown metric name etc. — try the next one
    }
    const values = data?.data?.[0]?.values || [];
    return values.reduce((a: number, v: any) => a + (Number(v.value) || 0), 0);
  }
  const err: any = new Error("Facebook Page views are not available for this Page.");
  err.kind = "other";
  throw err;
}

// --- Facebook channel fetch (refresh) ---
async function refreshFacebookChannel(account: any, ownerId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not initialized");
  const cacheKey = `ref_fb_${account.id}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return;
  const pageAccessToken = decryptAccountTokens(account).accessToken;
  if (!pageAccessToken) throw new Error("Facebook Page has no access token. Please reconnect.");
  if (account.expires_at && new Date(account.expires_at).getTime() < Date.now()) {
    throw new Error("Facebook Page access token is expired. Please reconnect.");
  }
  const pageId = account.external_id;
  if (!pageId) throw new Error("Facebook Reels account missing external_id (Page ID). Please reconnect.");

  const fbGet = async (path: string): Promise<any> => {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(pageId)}${path}${sep}access_token=${encodeURIComponent(pageAccessToken)}`, { method: "GET" });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      const err: any = new Error(data?.error?.message || `HTTP ${res.status}`);
      err.graphError = data?.error;
      err.kind = channelErrorKind(data?.error || {});
      throw err;
    }
    return data;
  };

  // Followers work with pages_read_engagement (current scope).
  let pageInfo: any;
  try {
    pageInfo = await fbGet("?fields=id,name,followers_count");
  } catch (e: any) {
    if (e.kind === "scope") {
      throw channelScopeError(
        "Facebook followers need the 'pages_read_engagement' permission — reconnect the Page to enable it.",
        "pages_read_engagement"
      );
    }
    throw e;
  }

  // Videos: page through all (limit 100/page, cap 3 pages / 300). Rows
  // carry no view counts without read_insights.
  let videos: any[] = [];
  let after: string | null = null;
  let videoPages = 0;
  do {
    videoPages++;
    const page = await fbGet(`/videos?fields=id,title,description,created_time,permalink_url,picture&limit=100${after ? `&after=${after}` : ""}`);
    videos = videos.concat(page?.data || []);
    after = page?.paging?.cursors?.after || null;
  } while (after && videoPages < 3);

  // Total views need read_insights (added 2026-12-04). On a scope gap
  // total_views stays NULL (unknown, never 0) and the error is thrown
  // after the insert so the refresh response records the gap.
  let viewsBlocked: any = null;
  let totalViews: number | null = null;
  try {
    totalViews = await fbPageViews28d(pageId, pageAccessToken);
  } catch (e: any) {
    if (e.kind === "scope") {
      viewsBlocked = channelScopeError(
        "Facebook views need the 'read_insights' permission — reconnect the Page to enable it.",
        "read_insights"
      );
    } else { throw e; }
  }

  await supabase.from("platform_analytics_snapshots").insert({
    platform: "facebook_reels",
    account_id: account.id,
    user_id: ownerId,
    total_views: totalViews,
    total_followers: Number(pageInfo.followers_count) || 0,
    total_likes: null,
    total_comments: null,
    total_shares: null,
    data_status: "real",
  });
  for (const v of videos) {
    await supabase.from("content_platform_analytics").upsert({
      platform: "facebook_reels",
      account_id: account.id,
      user_id: ownerId,
      external_content_id: String(v.id),
      title: v.title || v.description || "",
      thumbnail_url: v.picture || null,
      posted_at: v.created_time || null,
      views: null,
      likes: null,
      comments: null,
      shares: null,
      data_status: "real",
    }, { onConflict: "account_id,external_content_id" });
  }
  youtubeMetadataCache.set(cacheKey, { data: true, timestamp: Date.now() });
  if (viewsBlocked) throw viewsBlocked;
}

// --- Live helpers for GET /api/analytics/channels --------------------------
// Cheap single calls, cached 15 min (same map as the refresh throttle).
// The paginated aggregation stays in refresh; these only fill the gaps
// the snapshot tables cannot hold (profile stats, top-video permalinks,
// YouTube daily views).

function sortTopVideos(list: any[], rankBy: string): any[] {
  const arr = [...list];
  if (rankBy === "likes") arr.sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
  else if (rankBy === "newest") arr.sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
  else arr.sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  return arr;
}

async function fetchTikTokUserInfoLive(account: any): Promise<any> {
  const cacheKey = `ch_tt_info_${account.id}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const accessToken = await getValidTikTokAccessToken(account as TikTokAccountRow);
  const res = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url,follower_count,following_count,likes_count,video_count",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data: any = await res.json().catch(() => ({}));
  const err = data?.error;
  if (!res.ok || err || !data?.data?.user) {
    const e: any = new Error(err?.message || err?.code || `HTTP ${res.status}`);
    e.kind = channelErrorKind(err || {});
    e.missingScope = e.kind === "scope" ? "user.info.stats" : null;
    throw e;
  }
  youtubeMetadataCache.set(cacheKey, { data: data.data.user, timestamp: Date.now() });
  return data.data.user;
}

async function fetchIgProfileLive(account: any): Promise<any> {
  const cacheKey = `ch_ig_prof_${account.id}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const { accessToken } = decryptAccountTokens(account);
  if (!accessToken) {
    const e: any = new Error("Instagram account has no access token. Please reconnect.");
    e.kind = "expired";
    throw e;
  }
  const profile = await igGet(account, accessToken, "?fields=id,username,followers_count,follows_count,media_count");
  youtubeMetadataCache.set(cacheKey, { data: profile, timestamp: Date.now() });
  return profile;
}

async function fetchFbPageLive(account: any): Promise<any> {
  const cacheKey = `ch_fb_page_${account.id}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const pageAccessToken = decryptAccountTokens(account).accessToken;
  if (!pageAccessToken) {
    const e: any = new Error("Facebook Page has no access token. Please reconnect.");
    e.kind = "expired";
    throw e;
  }
  const pageId = account.external_id;
  const res = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(pageId)}?fields=id,name,followers_count,picture&access_token=${encodeURIComponent(pageAccessToken)}`, { method: "GET" });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    const e: any = new Error(data?.error?.message || `HTTP ${res.status}`);
    e.kind = channelErrorKind(data?.error || {});
    throw e;
  }
  youtubeMetadataCache.set(cacheKey, { data, timestamp: Date.now() });
  return data;
}

async function fetchYtChannelLive(accountId: string): Promise<any> {
  const cacheKey = `ch_yt_chan_${accountId}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  trackQuota(1);
  const youtube = await getAuthenticatedYoutube(accountId);
  const res = await youtube.channels.list({ part: ["snippet", "statistics"], mine: true });
  const channel = res.data.items?.[0];
  if (!channel) throw new Error("YouTube channel not found");
  const out = {
    title: channel.snippet?.title || "",
    thumbnail: channel.snippet?.thumbnails?.default?.url || null,
    subscriberCount: channel.statistics?.subscriberCount ?? null,
    viewCount: channel.statistics?.viewCount ?? null,
    videoCount: channel.statistics?.videoCount ?? null,
  };
  youtubeMetadataCache.set(cacheKey, { data: out, timestamp: Date.now() });
  return out;
}

// Daily views per UTC day via the YouTube Analytics API (10 quota units,
// cached 15 min). Days the API omits (zero views) are filled with 0 —
// the UI note covers the ~2-day lag ("Today is a partial day").
async function fetchYtDailyViews(accountId: string, startDate: string, endDate: string): Promise<{ rows: { date: string; label: string; views: number }[] }> {
  if (!supabase) throw new Error("Supabase is not initialized");
  const cacheKey = `ch_yt_daily_${accountId}_${startDate}_${endDate}`;
  const cached = analyticsCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const { data: snap } = await owned(supabase
    .from("platform_analytics_snapshots")
    .select("data_status")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false })
    .limit(1), await getOwnerId());
  if (snap?.[0]?.data_status === "quota_limited" || !isQuotaSafe()) {
    const e: any = new Error("YouTube Analytics disabled (Quota-Safe Mode active).");
    e.kind = "quota";
    throw e;
  }
  trackQuota(10);
  const analytics = await getAuthenticatedYoutubeAnalytics(accountId);
  let response: any;
  try {
    response = await analytics.reports.query({
      ids: "channel==MINE",
      startDate,
      endDate,
      metrics: "views",
      dimensions: "day",
      sort: "day",
    });
  } catch (e: any) {
    const msg = e.response?.data?.error?.message || e.message || "";
    if (/quota|exceeded/i.test(msg)) {
      const q: any = new Error("YouTube Analytics quota reached.");
      q.kind = "quota";
      throw q;
    }
    if (/not been used in project|disabled/i.test(msg)) {
      const enableUrl = msg.match(/https:\/\/console\.developers\.google\.com\/apis\/api\/youtubeanalytics\.googleapis\.com\/overview\?project=\d+/)?.[0] || null;
      const n: any = new Error("YouTube Analytics API is not enabled for your Google Cloud Project.");
      n.kind = "needs_enable";
      n.enableUrl = enableUrl;
      throw n;
    }
    if (/scope/i.test(msg)) {
      const s: any = new Error("YouTube Analytics permission is required. Please reconnect your account and grant Analytics access.");
      s.kind = "scope";
      throw s;
    }
    throw e;
  }
  const rows = (response.data.rows || []).map((r: any[]) => {
    const d = String(r[0]);
    const label = new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    return { date: d, label, views: Number(r[1]) || 0 };
  });
  const filled: { date: string; label: string; views: number }[] = [];
  const byDate = new Map<string, { date: string; label: string; views: number }>();
  for (const r of rows) byDate.set(r.date, r);
  const cur = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  while (cur <= end) {
    const key = cur.toISOString().slice(0, 10);
    const label = cur.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    filled.push(byDate.get(key) || { date: key, label, views: 0 });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  const out = { rows: filled };
  analyticsCache.set(cacheKey, { data: out, timestamp: Date.now() });
  return out;
}

async function fetchYtTopVideos(accountId: string, rankBy: string, limit: number, periodStartIso?: string): Promise<any[]> {
  const cacheKey = `ch_yt_top_${accountId}_${rankBy}_${limit}_${(periodStartIso || "").slice(0, 10)}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const youtube = await getAuthenticatedYoutube(accountId);
  trackQuota(1);
  const meta = await youtube.channels.list({ part: ["contentDetails"], mine: true });
  const uploadsId = meta.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsId) return [];
  // Paginate the uploads playlist (was: latest 50 only): a "Top views"
  // list that only sees the newest 50 videos can miss the channel's
  // most-viewed video. Cap 100 items (2 playlist pages + 2 details
  // calls = 5 quota units total, cached 15 min).
  let ids: string[] = [];
  let pageToken: string | undefined = undefined;
  while (ids.length < 100) {
    trackQuota(1);
    const listRes = await youtube.playlistItems.list({ part: ["snippet"], playlistId: uploadsId, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    ids = ids.concat((listRes.data.items || []).map((v: any) => v.snippet?.resourceId?.videoId).filter(Boolean));
    pageToken = listRes.data.nextPageToken || undefined;
    if (!pageToken) break;
  }
  if (ids.length === 0) return [];
  let items: any[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    trackQuota(1);
    const detailsRes = await youtube.videos.list({ part: ["snippet", "statistics"], id: ids.slice(i, i + 50) });
    items = items.concat(detailsRes.data.items || []);
  }
  let videos = items.map((v: any) => ({
    title: v.snippet?.title || "",
    thumbnailUrl: v.snippet?.thumbnails?.medium?.url || v.snippet?.thumbnails?.default?.url || null,
    permalinkUrl: `https://www.youtube.com/watch?v=${v.id}`,
    platformLabel: "YouTube",
    views: Number(v.statistics?.viewCount) || 0,
    likes: Number(v.statistics?.likeCount) || 0,
    publishedAt: v.snippet?.publishedAt || null,
  }));
  // Filter to the period BEFORE ranking: ranking the whole channel
  // first and slicing to `limit` hides in-period videos whenever the
  // channel's all-time top videos predate the period (papedaaaclip,
  // 2026-12-05: top 10 by views are all pre-Nov 2026, so the list came
  // back empty despite Dec 1–4 publishes — the best in-period video
  // ranks only #18 by views). Rows with no date are kept (unknown,
  // not old), same as the handler filter below.
  if (periodStartIso) videos = videos.filter((v: any) => !v.publishedAt || v.publishedAt >= periodStartIso);
  videos = sortTopVideos(videos, rankBy).slice(0, limit);
  youtubeMetadataCache.set(cacheKey, { data: videos, timestamp: Date.now() });
  return videos;
}

async function fetchTikTokTopVideos(account: any, rankBy: string, limit: number, periodStartIso?: string): Promise<any[]> {
  const cacheKey = `ch_tt_top_${account.id}_${rankBy}_${limit}_${(periodStartIso || "").slice(0, 10)}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const accessToken = await getValidTikTokAccessToken(account as TikTokAccountRow);
  // Paginate (was: first 20 videos only): the refresh path already pages
  // to 200 for the same reason — a "Top views" list must see more than
  // the newest 20. Cap 10 pages / 200 videos, same as refresh.
  let videos: any[] = [];
  let cursor: any = 0;
  let hasMore = true;
  let pages = 0;
  while (hasMore && pages < 10) {
    pages++;
    const res = await fetch("https://open.tiktokapis.com/v2/video/list/", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        max_count: 20,
        cursor,
        fields: ["id", "title", "cover_image_url", "share_url", "view_count", "like_count", "comment_count", "share_count", "create_time"],
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    const err = data?.error;
    if (!res.ok || err) {
      const e: any = new Error(err?.message || err?.code || `HTTP ${res.status}`);
      e.kind = channelErrorKind(err || {});
      e.missingScope = e.kind === "scope" ? "video.list" : null;
      throw e;
    }
    videos = videos.concat((data?.data?.videos || []).map((v: any) => ({
      title: v.title || "",
      thumbnailUrl: v.cover_image_url || null,
      permalinkUrl: v.share_url || null,
      platformLabel: "TikTok",
      views: Number(v.view_count) || 0,
      likes: Number(v.like_count) || 0,
      publishedAt: v.create_time ? new Date(Number(v.create_time) * 1000).toISOString() : null,
    })));
    hasMore = !!data?.data?.has_more;
    cursor = data?.data?.cursor;
    if (cursor === undefined || cursor === null) hasMore = false;
  }
  // Filter to the period BEFORE ranking — same defect as YouTube (see
  // fetchYtTopVideos): ranking the whole channel first hides in-period
  // videos whenever the all-time top videos predate the period.
  if (periodStartIso) videos = videos.filter((v: any) => !v.publishedAt || v.publishedAt >= periodStartIso);
  videos = sortTopVideos(videos, rankBy).slice(0, limit);
  youtubeMetadataCache.set(cacheKey, { data: videos, timestamp: Date.now() });
  return videos;
}

async function fetchIgTopVideos(account: any, rankBy: string, limit: number, viewsById: Map<string, number>, periodStartIso?: string): Promise<any[]> {
  const cacheKey = `ch_ig_top_${account.id}_${rankBy}_${limit}_${(periodStartIso || "").slice(0, 10)}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const { accessToken } = decryptAccountTokens(account);
  if (!accessToken) {
    const e: any = new Error("Instagram account has no access token. Please reconnect.");
    e.kind = "expired";
    throw e;
  }
  const mediaFields = "id,caption,media_type,media_product_type,thumbnail_url,timestamp,like_count,comments_count,permalink";
  // Paginate (was: first 50 media only): same 2-page / 200-item cap as
  // the refresh path, so Top-videos ranking sees the same set.
  let media: any[] = [];
  let after: string | null = null;
  let mediaPages = 0;
  do {
    mediaPages++;
    const page = await igGet(account, accessToken, `/media?fields=${mediaFields}&limit=100${after ? `&after=${after}` : ""}`);
    media = media.concat(page?.data || []);
    after = page?.paging?.cursors?.after || null;
  } while (after && mediaPages < 2);
  let videos = media
    .filter((m: any) => m.media_type === "VIDEO" || m.media_product_type === "REELS")
    .map((m: any) => ({
      title: m.caption || "",
      thumbnailUrl: m.thumbnail_url || null,
      permalinkUrl: m.permalink || null,
      platformLabel: "Instagram",
      views: viewsById.get(String(m.id)) ?? null,
      likes: Number(m.like_count) || 0,
      publishedAt: m.timestamp || null,
    }));
  if (rankBy === "views" && !videos.some((v: any) => v.views !== null)) {
    const e: any = new Error("Instagram views need the insights permission — reconnect the account to enable it.");
    e.kind = "scope";
    e.missingScope = (account as any)?.payload?.auth_method === "instagram_direct"
      ? "instagram_business_manage_insights"
      : "instagram_manage_insights";
    throw e;
  }
  // Filter to the period BEFORE ranking — same defect as YouTube (see
  // fetchYtTopVideos): ranking the whole channel first hides in-period
  // videos whenever the all-time top videos predate the period
  // (@clippedaaa, 2026-12-05: empty despite Dec 1–4 Reels). The scope
  // check above deliberately stays on the unfiltered list: it detects
  // an account-wide missing permission, not a per-period gap.
  if (periodStartIso) videos = videos.filter((v: any) => !v.publishedAt || v.publishedAt >= periodStartIso);
  videos = sortTopVideos(videos, rankBy).slice(0, limit);
  youtubeMetadataCache.set(cacheKey, { data: videos, timestamp: Date.now() });
  return videos;
}

async function fetchFbTopVideos(account: any, rankBy: string, limit: number, periodStartIso?: string): Promise<any[]> {
  const cacheKey = `ch_fb_top_${account.id}_${rankBy}_${limit}_${(periodStartIso || "").slice(0, 10)}`;
  const cached = youtubeMetadataCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  const pageAccessToken = decryptAccountTokens(account).accessToken;
  if (!pageAccessToken) {
    const e: any = new Error("Facebook Page has no access token. Please reconnect.");
    e.kind = "expired";
    throw e;
  }
  const pageId = account.external_id;
  // Paginate (was: first 20 videos only): same 3-page / 300-item cap as
  // the refresh path, so Top-videos ranking sees the same set.
  let raw: any[] = [];
  let after: string | null = null;
  let videoPages = 0;
  do {
    videoPages++;
    const res = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(pageId)}/videos?fields=id,title,description,created_time,permalink_url,picture&limit=100${after ? `&after=${after}` : ""}&access_token=${encodeURIComponent(pageAccessToken)}`, { method: "GET" });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      const e: any = new Error(data?.error?.message || `HTTP ${res.status}`);
      e.kind = channelErrorKind(data?.error || {});
      throw e;
    }
    raw = raw.concat(data?.data || []);
    after = data?.paging?.cursors?.after || null;
  } while (after && videoPages < 3);
  let videos = raw.map((v: any) => ({
    title: v.title || v.description || "",
    thumbnailUrl: v.picture || null,
    permalinkUrl: v.permalink_url || null,
    platformLabel: "Facebook",
    views: null as number | null,
    likes: null as number | null,
    publishedAt: v.created_time || null,
    _id: String(v.id),
  }));
  // Filter to the period BEFORE ranking/probing — same defect as
  // YouTube (see fetchYtTopVideos). The views probe below covers the
  // 10 newest videos, which must be the 10 newest IN the period, not
  // the channel's 10 newest overall (Facebook happened to work because
  // its newest videos were in-period; the filter makes that luck
  // structural).
  if (periodStartIso) videos = videos.filter((v: any) => !v.publishedAt || v.publishedAt >= periodStartIso);
  if (rankBy === "views") {
    // Per-video insights need read_insights. Probe the latest 10.
    const candidates = videos.slice(0, 10);
    try {
      const withViews = await Promise.all(candidates.map(async (v: any) => {
        const r = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(v._id)}/video_insights?metric=total_video_views&access_token=${encodeURIComponent(pageAccessToken)}`, { method: "GET" });
        const d: any = await r.json().catch(() => ({}));
        if (!r.ok || d?.error) {
          const e: any = new Error(d?.error?.message || `HTTP ${r.status}`);
          e.kind = channelErrorKind(d?.error || {});
          throw e;
        }
        const vals = d?.data?.[0]?.values || [];
        return { ...v, views: vals.reduce((a: number, x: any) => a + (Number(x.value) || 0), 0) };
      }));
      videos = withViews.concat(videos.slice(10));
    } catch (e: any) {
      if (e.kind === "scope") {
        const s: any = new Error("Facebook video views need the 'read_insights' permission — reconnect the Page to enable it.");
        s.kind = "scope";
        s.missingScope = "read_insights";
        throw s;
      }
      throw e;
    }
  }
  videos = sortTopVideos(videos, rankBy).slice(0, limit).map(({ _id, ...rest }: any) => rest);
  youtubeMetadataCache.set(cacheKey, { data: videos, timestamp: Date.now() });
  return videos;
}

// Latest 'real'/'quota_limited' snapshot for one account, or null.
async function channelAccountSnapshot(accountId: string, ownerId: string): Promise<any | null> {
  if (!supabase) return null;
  const { data, error } = await owned(supabase
    .from("platform_analytics_snapshots")
    .select("*")
    .eq("account_id", accountId)
    .in("data_status", ["real", "quota_limited"])
    .order("created_at", { ascending: false })
    .limit(1), ownerId);
  if (error) return null;
  return data?.[0] || null;
}

// How many content rows are stored for one account (IG/FB "Videos" card:
// the refresh stores video rows only, so the row count IS the video
// count; TikTok/YouTube use the live profile totals instead).
async function channelContentCount(accountId: string, ownerId: string): Promise<number> {
  if (!supabase) return 0;
  const { data, error } = await owned(supabase
    .from("content_platform_analytics")
    .select("id")
    .eq("account_id", accountId), ownerId);
  if (error) return 0;
  return (data || []).length;
}

// external_content_id -> stored views, for the IG top-videos-by-views
// merge (live media rows carry no view counts).
async function channelContentViewsById(accountId: string, ownerId: string): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!supabase) return map;
  const { data, error } = await owned(supabase
    .from("content_platform_analytics")
    .select("external_content_id, views")
    .eq("account_id", accountId)
    .not("views", "is", null), ownerId);
  if (error) return map;
  for (const row of data || []) map.set(String(row.external_content_id), Number(row.views) || 0);
  return map;
}

// One account's row for the channels response: live profile stats +
// snapshot totals, with an honest state when either is missing.
async function buildChannelAccount(account: any, platform: string, ownerId: string): Promise<any> {
  const snapshot = await channelAccountSnapshot(account.id, ownerId);
  const contentCount = await channelContentCount(account.id, ownerId);
  const entry: any = {
    id: account.id,
    name: account.account_name || account.platform,
    handle: null,
    avatarUrl: null,
    status: account.status || "active",
    state: snapshot ? "ok" : "never_synced",
    stateReason: snapshot ? null : "No analytics synced yet — tap Refresh to fetch this account.",
    missingScope: null,
    stats: { followers: null, following: null, likes: null, videos: null, views: null },
    snapshotAt: snapshot?.created_at || null,
  };
  if (account.status === "expired") {
    entry.state = "expired";
    entry.stateReason = "Token expired — reconnect this account.";
  }
  try {
    if (platform === "youtube") {
      const live = await fetchYtChannelLive(account.id);
      entry.name = live.title || entry.name;
      entry.avatarUrl = live.thumbnail;
      entry.stats.followers = live.subscriberCount !== null && live.subscriberCount !== undefined ? Number(live.subscriberCount) : null;
      entry.stats.views = live.viewCount !== null && live.viewCount !== undefined ? Number(live.viewCount) : null;
      entry.stats.videos = live.videoCount !== null && live.videoCount !== undefined ? Number(live.videoCount) : null;
      // A hidden subscriber count comes back null — fall back to the
      // last synced snapshot instead of showing nothing.
      if (entry.stats.followers === null && snapshot) entry.stats.followers = snapshot.total_followers ?? null;
      if (entry.stats.views === null && snapshot) entry.stats.views = snapshot.total_views ?? null;
    } else if (platform === "tiktok") {
      const user = await fetchTikTokUserInfoLive(account);
      entry.name = user.display_name || entry.name;
      entry.avatarUrl = user.avatar_url || null;
      entry.stats.followers = Number(user.follower_count) || 0;
      entry.stats.following = Number(user.following_count) || 0;
      entry.stats.likes = Number(user.likes_count) || 0;
      entry.stats.videos = Number(user.video_count) || 0;
      entry.stats.views = snapshot?.total_views ?? null;
      if (snapshot && snapshot.total_views === null) {
        entry.viewsState = "needs_reconnect";
        entry.viewsReason = "Total views need the 'video.list' permission.";
        entry.missingScope = "video.list";
      }
    } else if (platform === "instagram") {
      const profile = await fetchIgProfileLive(account);
      entry.name = profile.username ? `@${profile.username}` : entry.name;
      entry.stats.followers = Number(profile.followers_count) || 0;
      entry.stats.following = Number(profile.follows_count) || 0;
      entry.stats.videos = contentCount;
      entry.stats.likes = snapshot?.total_likes ?? null;
      entry.stats.views = snapshot?.total_views ?? null;
      if (snapshot && snapshot.total_views === null) {
        entry.viewsState = "needs_reconnect";
        entry.viewsReason = "Total views need the insights permission.";
        entry.missingScope = (account as any)?.payload?.auth_method === "instagram_direct"
          ? "instagram_business_manage_insights"
          : "instagram_manage_insights";
      }
    } else if (platform === "facebook_reels") {
      const page = await fetchFbPageLive(account);
      entry.name = page.name || entry.name;
      entry.avatarUrl = page.picture?.data?.url || null;
      entry.stats.followers = Number(page.followers_count) || 0;
      entry.stats.videos = contentCount;
      entry.stats.views = snapshot?.total_views ?? null;
      if (snapshot && snapshot.total_views === null) {
        entry.viewsState = "needs_reconnect";
        entry.viewsReason = "Total views need the 'read_insights' permission.";
        entry.missingScope = "read_insights";
      }
    }
  } catch (e: any) {
    // Live profile fetch failed — the snapshot (if any) still stands.
    if (e.kind === "scope") {
      entry.state = "needs_reconnect";
      entry.stateReason = e.message || "This account needs a reconnect to show analytics.";
      entry.missingScope = e.missingScope || null;
    } else if (e.kind === "expired") {
      entry.state = "expired";
      entry.stateReason = e.message || "Token expired — reconnect this account.";
    } else {
      entry.state = snapshot ? "ok" : "never_synced";
      entry.stateReason = snapshot
        ? null
        : `Could not fetch this account (${e.message || "unknown error"}) — tap Refresh to retry.`;
    }
    if (snapshot) {
      if (entry.stats.followers === null) entry.stats.followers = snapshot.total_followers ?? null;
      if (entry.stats.views === null) entry.stats.views = snapshot.total_views ?? null;
      if (entry.stats.likes === null) entry.stats.likes = snapshot.total_likes ?? null;
      if (platform !== "youtube" && platform !== "tiktok" && entry.stats.videos === null) entry.stats.videos = contentCount;
    }
  }
  return entry;
}

// GET /api/analytics/channels?platform=youtube|tiktok|instagram|facebook_reels&period=7d|30d&account=all|<id>&rankBy=views|likes|newest&limit=5|10|20
// The Analytics page's ONLY data source. Totals/counts come from the
// snapshots written by POST /api/analytics/refresh; profile stats, Top
// videos and (YouTube) daily views are fetched live and cached 15 min.
// A metric the token cannot fetch comes back null with a needs_reconnect
// state — never 0, never invented.
app.get("/api/analytics/channels", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const PLATFORMS = ["youtube", "tiktok", "instagram", "facebook_reels"] as const;
    const rawPlatform = typeof req.query.platform === "string" ? req.query.platform : "youtube";
    const platform = (PLATFORMS as readonly string[]).includes(rawPlatform) ? rawPlatform : "youtube";
    const period = req.query.period === "7d" ? "7d" : "30d";
    const days = period === "7d" ? 7 : 30;
    const accountFilter = typeof req.query.account === "string" ? req.query.account : "all";
    const rankBy = ["views", "likes", "newest"].includes(String(req.query.rankBy)) ? String(req.query.rankBy) : "views";
    const limitRaw = Number(req.query.limit);
    const limit = [5, 10, 20].includes(limitRaw) ? limitRaw : 10;

    const start = new Date();
    start.setUTCDate(start.getUTCDate() - (days - 1));
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date();
    const startIso = start.toISOString();
    const fmtDay = (d: Date) =>
      d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    const rangeLabel = `${fmtDay(start)} – ${fmtDay(end)} UTC`;
    const now = new Date();
    const updatedLabel = now.toLocaleString("en-US", {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC",
    });

    const { data: accountRows, error: acctErr } = await owned(
      supabase
        .from("connected_accounts")
        .select("id, platform, account_name, status, external_id, access_token, refresh_token, expires_at, payload")
        .eq("platform", platform)
        .order("account_name", { ascending: true }),
      ownerId
    );
    if (acctErr) throw acctErr;
    let accounts = accountRows || [];
    if (accountFilter !== "all") accounts = accounts.filter((a: any) => a.id === accountFilter);

    const entries: any[] = [];
    for (const account of accounts) entries.push(await buildChannelAccount(account, platform, ownerId));
    // DEF-09: top videos must show the same (live) name as the account
    // list above — entries carry the live name, the stored account_name
    // is stale for YouTube (Google profile name at connect time).
    const nameById = new Map(entries.map((e: any) => [e.id, e.name]));

    const sumStat = (key: string) => {
      let total = 0;
      let any = false;
      for (const e of entries) {
        const v = e.stats?.[key];
        if (typeof v === "number") { total += v; any = true; }
      }
      return any ? total : null;
    };
    const totals = {
      followers: sumStat("followers"),
      following: sumStat("following"),
      likes: sumStat("likes"),
      videos: sumStat("videos"),
      views: sumStat("views"),
    };

    // Cards per platform — server-defined so the UI renders whatever the
    // platform actually has (YouTube 3, TikTok 5, Instagram 5, Facebook
    // 3), never a fixed 4 and never a fake number.
    const gap = (): { state: string; reason: string } => {
      if (entries.some((e: any) => e.state === "needs_reconnect")) {
        return {
          state: "needs_reconnect",
          reason: entries.find((e: any) => e.state === "needs_reconnect")?.stateReason || "Reconnect this account to enable analytics.",
        };
      }
      if (entries.some((e: any) => e.state === "expired")) {
        return { state: "expired", reason: "Token expired — reconnect this account." };
      }
      if (entries.length === 0) return { state: "unavailable", reason: "No account connected for this platform." };
      if (entries.every((e: any) => e.state === "never_synced")) {
        return { state: "unavailable", reason: "No analytics synced yet — tap Refresh to fetch." };
      }
      return { state: "unavailable", reason: "Not available." };
    };
    const mkCard = (key: string, label: string, value: number | null, reason?: string | null, forceState?: string) => {
      if (value !== null) return { key, label, value, state: "ok", reason: null };
      const g = gap();
      return { key, label, value: null, state: forceState || g.state, reason: reason || g.reason };
    };
    // DEF-06: scope-gated Views cards must offer Reconnect — the Views
    // value is null because a permission is missing, not because the
    // account is broken. Promote them to needs_reconnect so the UI links.
    const viewsNeedsReconnect = entries.some((e: any) => e.viewsState === "needs_reconnect") ? "needs_reconnect" : undefined;
    let cards: any[] = [];
    if (platform === "youtube") {
      cards = [
        mkCard("followers", "Subscribers", totals.followers),
        mkCard("views", "Views", totals.views),
        mkCard("videos", "Videos", totals.videos),
      ];
    } else if (platform === "tiktok") {
      cards = [
        mkCard("followers", "Followers", totals.followers),
        mkCard("following", "Following", totals.following),
        mkCard("likes", "Likes", totals.likes),
        mkCard("videos", "Videos", totals.videos),
        mkCard("views", "Views", totals.views, "Total views need the 'video.list' permission — reconnect TikTok to enable it.", viewsNeedsReconnect),
      ];
    } else if (platform === "instagram") {
      cards = [
        mkCard("followers", "Followers", totals.followers),
        mkCard("following", "Following", totals.following),
        mkCard("likes", "Likes", totals.likes),
        mkCard("videos", "Videos", totals.videos),
        mkCard("views", "Views", totals.views, "Total views need the insights permission — reconnect Instagram to enable it.", viewsNeedsReconnect),
      ];
    } else {
      cards = [
        mkCard("followers", "Followers", totals.followers),
        mkCard("videos", "Videos", totals.videos),
        mkCard("views", "Views (28 days)", totals.views, "Total views need the 'read_insights' permission — reconnect the Page to enable it.", viewsNeedsReconnect),
      ];
    }

    // Top videos — live per-platform fetch (cached 15 min), ranked by
    // the requested metric, filtered to the selected period. "Videos
    // published in this period; metrics are lifetime totals."
    const rankOptions =
      platform === "youtube"
        ? [{ id: "views", label: "Top views" }, { id: "likes", label: "Top likes" }, { id: "newest", label: "Newest" }]
        : platform === "tiktok"
          ? [{ id: "views", label: "Top views" }, { id: "likes", label: "Top likes" }, { id: "newest", label: "Newest" }]
          : platform === "instagram"
            ? [{ id: "likes", label: "Top likes" }, { id: "newest", label: "Newest" }, { id: "views", label: "Top views" }]
            : [{ id: "newest", label: "Newest" }, { id: "views", label: "Top views" }];
    const effectiveRankBy = rankOptions.some((o) => o.id === rankBy) ? rankBy : rankOptions[0].id;
    let topVideos: any[] = [];
    let topVideosState = "ok";
    let topVideosReason: string | null = null;
    let topVideosMissingScope: string | null = null;
    if (accounts.length === 0) {
      topVideosState = "empty";
      topVideosReason = "No account connected for this platform.";
    } else {
      const jobs = accounts.map(async (a: any) => {
        try {
          if (platform === "youtube") return (await fetchYtTopVideos(a.id, effectiveRankBy, limit, startIso)).map((v: any) => ({ ...v, accountId: a.id, accountName: nameById.get(a.id) || a.account_name || a.platform }));
          if (platform === "tiktok") return (await fetchTikTokTopVideos(a, effectiveRankBy, limit, startIso)).map((v: any) => ({ ...v, accountId: a.id, accountName: nameById.get(a.id) || a.account_name || a.platform }));
          if (platform === "instagram") {
            const viewsById = await channelContentViewsById(a.id, ownerId);
            return (await fetchIgTopVideos(a, effectiveRankBy, limit, viewsById, startIso)).map((v: any) => ({ ...v, accountId: a.id, accountName: nameById.get(a.id) || a.account_name || a.platform }));
          }
          return (await fetchFbTopVideos(a, effectiveRankBy, limit, startIso)).map((v: any) => ({ ...v, accountId: a.id, accountName: nameById.get(a.id) || a.account_name || a.platform }));
        } catch (e: any) {
          return { __error: e };
        }
      });
      const settled = await Promise.all(jobs);
      let scopeErr: any = null;
      let otherErr: any = null;
      for (const r of settled) {
        if (Array.isArray(r)) topVideos.push(...r);
        else if ((r as any)?.__error) {
          const e = (r as any).__error;
          if (e.kind === "scope" && !scopeErr) scopeErr = e;
          else if (!otherErr) otherErr = e;
        }
      }
      // "Videos published in this period" — drop rows older than the
      // period (rows with no date are kept: the date is unknown, not old).
      // The fetchers already pre-filter to the period before ranking
      // (v1.8.8); this stays as a belt-and-braces for merged lists.
      topVideos = topVideos.filter((v: any) => !v.publishedAt || v.publishedAt >= startIso);
      topVideos = sortTopVideos(topVideos, effectiveRankBy).slice(0, limit);
      topVideos.forEach((v: any, i: number) => { v.rank = i + 1; });
      if (topVideos.length === 0) {
        if (scopeErr) {
          topVideosState = "needs_reconnect";
          topVideosReason = scopeErr.message;
          topVideosMissingScope = scopeErr.missingScope || null;
        } else if (otherErr) {
          topVideosState = "empty";
          topVideosReason = `Could not load top videos (${otherErr.message || "unknown error"}).`;
        } else {
          topVideosState = "empty";
          topVideosReason = "No videos in this period yet.";
        }
      }
    }

    // Daily channel views — YouTube only (Analytics API). Other
    // platforms have no historical series in v1 (no daily snapshots).
    let dailyViews: any[] | null = null;
    let dailyViewsState = "unsupported";
    let dailyViewsReason: string | null = "Daily views are only available for YouTube in this version.";
    let dailyViewsEnableUrl: string | null = null;
    if (platform === "youtube") {
      if (accounts.length === 0) {
        dailyViewsState = "empty";
        dailyViewsReason = "No YouTube account connected.";
      } else {
        try {
          const perAccount = await Promise.all(
            accounts.map((a: any) =>
              fetchYtDailyViews(a.id, start.toISOString().slice(0, 10), end.toISOString().slice(0, 10))
            )
          );
          const merged = new Map<string, { date: string; label: string; views: number }>();
          for (const d of perAccount) {
            for (const row of d.rows) {
              const prev = merged.get(row.date);
              merged.set(row.date, prev ? { ...row, views: prev.views + row.views } : { ...row });
            }
          }
          dailyViews = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date));
          dailyViewsState = dailyViews.some((r: any) => r.views > 0) ? "ok" : "empty";
          if (dailyViewsState === "empty") dailyViewsReason = "No profile activity in this period.";
        } catch (e: any) {
          if (e.kind === "needs_enable") {
            dailyViewsState = "needs_enable";
            dailyViewsReason = e.message;
            dailyViewsEnableUrl = e.enableUrl || null;
          } else if (e.kind === "quota") {
            dailyViewsState = "quota_limited";
            dailyViewsReason = e.message;
          } else if (e.kind === "scope") {
            dailyViewsState = "needs_reconnect";
            dailyViewsReason = e.message;
          } else {
            dailyViewsState = "empty";
            dailyViewsReason = `Could not load daily views (${e.message || "unknown error"}).`;
          }
        }
      }
    }

    const snapshotAt = entries
      .map((e: any) => e.snapshotAt)
      .filter(Boolean)
      .sort()
      .pop() || null;

    res.json({
      platform,
      period,
      rangeLabel,
      updatedAt: now.toISOString(),
      updatedLabel: `${updatedLabel} UTC`,
      snapshotAt,
      accounts: entries,
      totals,
      cards,
      rankOptions,
      rankBy: effectiveRankBy,
      limit,
      topVideos,
      topVideosState,
      topVideosReason,
      topVideosMissingScope,
      dailyViews,
      dailyViewsState,
      dailyViewsReason,
      dailyViewsEnableUrl,
    });
  } catch (e: any) {
    console.error("Channel analytics error:", e);
    res.status(500).json({ error: e.message || "Failed to fetch channel analytics" });
  }
});

app.post("/api/analytics/refresh", strictLimiter, async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const ownerId = await ownerIdForReq(req);
        const { data: accounts } = await owned(supabase.from("connected_accounts").select("*").eq("status", "active"), ownerId);
        
        if (!accounts || accounts.length === 0) {
            return res.json({ message: "No active accounts connected", refreshed: 0 });
        }

        let refreshCount = 0;
        let errors = [];
        // DEF-06: accounts whose 15-min cache is still fresh are skipped,
        // not refreshed — report them so the UI can say so instead of
        // silently claiming a successful refresh.
        let skipped: string[] = [];

        for (const account of accounts) {
                    if (account.platform === 'youtube') {
                try {
                    const cacheKey = `ref_yt_${account.id}`;
                    const cached = youtubeMetadataCache.get(cacheKey);
                    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
                        console.log(`[YouTube] Using cached refresh for ${account.id}`);
                        skipped.push(`YouTube (${account.account_name || account.id})`);
                        continue;
                    }

                    const youtube = await getAuthenticatedYoutube(account.id);
                    trackQuota(1); // channels.list focus
                    const channelRes = await youtube.channels.list({ 
                        part: ["snippet", "statistics", "contentDetails"], 
                        mine: true 
                    });
                    const channel = channelRes.data.items?.[0];
                    // DEF-09: heal the stored name — account_name was the
                    // Google profile name at connect time; the live channel
                    // title is the display name every surface should show.
                    if (channel?.snippet?.title && channel.snippet.title !== account.account_name) {
                        await owned(supabase.from("connected_accounts").update({ account_name: channel.snippet.title }).eq("id", account.id), ownerId);
                    }
                    const uploadsPlaylistId = channel?.contentDetails?.relatedPlaylists?.uploads;
                    
                    if (channel) {
                        await supabase.from("platform_analytics_snapshots").insert({
                            platform: 'youtube',
                            account_id: account.id,
                            user_id: ownerId,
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
                                maxResults: 50 // Top-10 needs headroom; playlistItems costs 1 unit
                            });
                            const videoIds = videosRes.data.items?.map(v => v.snippet?.resourceId?.videoId).filter(Boolean) as string[];
                            
                            if (videoIds?.length) {
                               trackQuota(1);
                               const detailsRes = await youtube.videos.list({ part: ["snippet", "statistics"], id: videoIds });
                               for (const video of (detailsRes.data.items || [])) {
                                   await supabase.from("content_platform_analytics").upsert({
                                       platform: 'youtube',
                                       account_id: account.id,
                                       user_id: ownerId,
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
                        const { data: lastSnap } = await owned(supabase
                            .from("platform_analytics_snapshots")
                            .select("*")
                            .eq("account_id", account.id)
                            .eq("data_status", "real")
                            .order("created_at", { ascending: false })
                            .limit(1), ownerId);
                        
                        if (lastSnap && lastSnap[0]) {
                            await supabase.from("platform_analytics_snapshots").insert({
                                platform: 'youtube',
                                account_id: account.id,
                                user_id: ownerId,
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
                                user_id: ownerId,
                                total_views: 0,
                                total_followers: 0,
                                data_status: 'quota_limited'
                            });
                        }
                    } else {
                        errors.push(`YouTube Error: ${errorMsg}`);
                    }
                }
            } else if (account.platform === 'tiktok') {
                // Channel analytics (2026-12-04): profile stats + video
                // list. A scope gap (user.info.stats / video.list) throws
                // with needsReconnect — recorded in errors, never faked.
                try {
                    // DEF-06: cache-hit inside the helper is silent — check
                    // here so a skipped account is reported, not counted.
                    const ttCached = youtubeMetadataCache.get(`ref_tt_${account.id}`);
                    if (ttCached && Date.now() - ttCached.timestamp < CACHE_TTL) {
                        skipped.push(`TikTok (${account.account_name || account.id})`);
                    } else {
                        await refreshTikTokChannel(account, ownerId);
                        refreshCount++;
                    }
                } catch (e: any) {
                    errors.push(`TikTok Error (${account.account_name || account.id}): ${e.message || 'Unknown error'}`);
                }
            } else if (account.platform === 'instagram') {
                // Channel analytics (2026-12-04): profile + video media;
                // total views need the insights scope (see helper).
                try {
                    const igCached = youtubeMetadataCache.get(`ref_ig_${account.id}`);
                    if (igCached && Date.now() - igCached.timestamp < CACHE_TTL) {
                        skipped.push(`Instagram (${account.account_name || account.id})`);
                    } else {
                        await refreshInstagramChannel(account, ownerId);
                        refreshCount++;
                    }
                } catch (e: any) {
                    errors.push(`Instagram Error (${account.account_name || account.id}): ${e.message || 'Unknown error'}`);
                }
            } else if (account.platform === 'facebook_reels') {
                // Channel analytics (2026-12-04): Page followers + videos;
                // total views need read_insights (see helper).
                try {
                    const fbCached = youtubeMetadataCache.get(`ref_fb_${account.id}`);
                    if (fbCached && Date.now() - fbCached.timestamp < CACHE_TTL) {
                        skipped.push(`Facebook (${account.account_name || account.id})`);
                    } else {
                        await refreshFacebookChannel(account, ownerId);
                        refreshCount++;
                    }
                } catch (e: any) {
                    errors.push(`Facebook Error (${account.account_name || account.id}): ${e.message || 'Unknown error'}`);
                }
            } else {
                console.log(`[Analytics] Skipping ${account.platform} (${account.id}): no analytics fetch available.`);
            }
        }

        res.json({ 
            message: errors.length > 0 ? "Refresh partially complete" : "Refresh complete", 
            refreshed: refreshCount,
            skipped: skipped.length > 0 ? skipped : undefined,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// --- Publishing analytics (Wahdx dashboard model, 2026-12-03) -------------
// GET /api/analytics/publishing?period=7d|30d&platform=all|youtube|tiktok|instagram|facebook_reels
// Aggregates the owner's scheduled_uploads rows — publishing outcomes, NOT
// social metrics (views/likes/followers live on the Dashboard / social
// analytics). Definitions (kept honest, labelled in the UI):
//   requests    = rows CREATED in the period (created_at, UTC bucketing).
//                 A row created before the period but published inside it
//                 does not count here — there is no published_at column.
//   attempts    = rows that left `queued`: published + failed + uploading.
//   published / failed = rows in that terminal status.
//   successRate = published / attempts (null when attempts is 0).
// Daily series buckets rows by created_at date (UTC); "Today is a
// partial day." Workspace status comes from connected_accounts (real
// counts; plan is the literal string "Free" — ClipForge has no billing,
// so no quota denominator is ever shown).
app.get("/api/analytics/publishing", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase offline" });
    try {
        const ownerId = await ownerIdForReq(req);
        const period = req.query.period === "7d" ? "7d" : "30d";
        const rawPlatform = typeof req.query.platform === "string" ? req.query.platform : "all";
        const PLATFORMS = ["youtube", "tiktok", "instagram", "facebook_reels"];
        const platform = ["all", ...PLATFORMS].includes(rawPlatform) ? rawPlatform : "all";
        const days = period === "7d" ? 7 : 30;
        const start = new Date();
        start.setUTCDate(start.getUTCDate() - (days - 1));
        start.setUTCHours(0, 0, 0, 0);
        const startIso = start.toISOString();

        // Fetch the owner's rows created in the period, paged (supabase-js
        // caps a single select at 1000 rows).
        let rows: any[] = [];
        let from = 0;
        const PAGE = 1000;
        for (;;) {
            let q = supabase
                .from("scheduled_uploads")
                .select("id, platform, status, created_at")
                .gte("created_at", startIso)
                .order("created_at", { ascending: true })
                .range(from, from + PAGE - 1);
            if (platform !== "all") q = q.eq("platform", platform);
            const { data, error } = await owned(q, ownerId);
            if (error) {
                if (error.code === "42P01" || error.code === "PGRST205") { rows = []; break; }
                throw error;
            }
            rows = rows.concat(data || []);
            if (!data || data.length < PAGE) break;
            from += PAGE;
        }

        const countSet = (list: any[]) => {
            const published = list.filter((r) => r.status === "published").length;
            const failed = list.filter((r) => r.status === "failed").length;
            const attempts = published + failed + list.filter((r) => r.status === "uploading").length;
            return { requests: list.length, attempts, published, failed };
        };
        const rate = (published: number, attempts: number) =>
            attempts > 0 ? Math.round((published / attempts) * 1000) / 10 : null;

        const totals = countSet(rows);
        const daily: any[] = [];
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date();
            d.setUTCDate(d.getUTCDate() - i);
            const key = d.toISOString().slice(0, 10);
            const dayRows = rows.filter((r) => (r.created_at || "").slice(0, 10) === key);
            daily.push({
                date: key,
                label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
                published: dayRows.filter((r) => r.status === "published").length,
                failed: dayRows.filter((r) => r.status === "failed").length,
            });
        }

        const byPlatform = PLATFORMS.map((p) => {
            const c = countSet(rows.filter((r) => r.platform === p));
            return { platform: p, attempts: c.attempts, published: c.published, failed: c.failed, rate: rate(c.published, c.attempts) };
        });

        const { data: accounts } = await owned(
            supabase.from("connected_accounts").select("id, platform, status"),
            ownerId
        );
        const acctList = accounts || [];
        const activeAccts = acctList.filter((a: any) => a.status === "active");
        const workspace = {
            plan: "Free",
            uploadsThisPeriod: totals.published,
            connectedAccounts: acctList.length,
            connectedActive: activeAccts.length,
            platformsActive: new Set(activeAccts.map((a: any) => a.platform)).size,
        };

        res.json({
            period,
            platform,
            totals: { ...totals, successRate: rate(totals.published, totals.attempts) },
            daily,
            byPlatform,
            workspace,
        });
    } catch (e: any) {
        console.error("Publishing analytics error:", e);
        res.status(500).json({ error: e.message || "Failed to fetch publishing analytics" });
    }
});

// --- Account Groups (Wahdx model, 2026-12-03) ------------------------------
// Named groups of connected accounts. Picking a group in the Upload Center
// selects all its accounts at once. Table: account_groups (see
// supabase-account-groups.sql). Session-protected via the global requireAuth;
// owner-scoped with the P2 owned() helper. No group-count cap — ClipForge
// has no paid tiers. Deleting a group never touches accounts or queue rows.
function validateGroupInput(body: any): { name?: string; accountIds?: string[]; error?: string } {
  const out: { name?: string; accountIds?: string[]; error?: string } = {};
  if (body && Object.prototype.hasOwnProperty.call(body, "name")) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return { error: "Group name is required." };
    if (name.length > 100) return { error: "Group name must be at most 100 characters." };
    out.name = name;
  }
  if (body && Object.prototype.hasOwnProperty.call(body, "account_ids")) {
    if (!Array.isArray(body.account_ids) || body.account_ids.some((id: any) => typeof id !== "string")) {
      return { error: "account_ids must be an array of account id strings." };
    }
    out.accountIds = body.account_ids;
  }
  return out;
}

async function assertGroupAccountIds(ownerId: string | null, accountIds: string[]): Promise<string | null> {
  // Every id must be a real connected account owned by the user.
  if (accountIds.length === 0) return null;
  const { data, error } = await owned(
    supabase.from("connected_accounts").select("id").in("id", accountIds),
    ownerId
  );
  if (error) throw error;
  const found = new Set((data || []).map((a: any) => a.id));
  const unknown = accountIds.filter((id) => !found.has(id));
  return unknown.length > 0 ? `Unknown account id(s): ${unknown.join(", ")}` : null;
}

function mapAccountGroupRow(row: any): any {
  return {
    id: row.id,
    name: row.name,
    account_ids: Array.isArray(row.account_ids) ? row.account_ids : [],
    created_at: row.created_at,
  };
}

app.get("/api/account-groups", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const { data, error } = await owned(
      supabase.from("account_groups").select("id, name, account_ids, created_at").order("created_at", { ascending: true }),
      ownerId
    );
    if (error) throw error;
    res.json((data || []).map(mapAccountGroupRow));
  } catch (e: any) {
    console.error("Account groups list error:", e);
    res.status(500).json({ error: e.message || "Failed to fetch account groups" });
  }
});

app.post("/api/account-groups", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const input = validateGroupInput(req.body || {});
    if (input.error) return res.status(400).json({ error: input.error });
    if (!input.name) return res.status(400).json({ error: "Group name is required." });
    const accountIds = input.accountIds ?? [];
    const unknownErr = await assertGroupAccountIds(ownerId, accountIds);
    if (unknownErr) return res.status(400).json({ error: unknownErr });
    const { data, error } = await supabase.from("account_groups").insert({
      user_id: ownerId,
      name: input.name,
      account_ids: accountIds,
    }).select("id, name, account_ids, created_at").single();
    if (error) throw error;
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "account_group.create", "account_group", data.id, { name: input.name });
    res.status(201).json(mapAccountGroupRow(data));
  } catch (e: any) {
    console.error("Account group create error:", e);
    res.status(500).json({ error: e.message || "Failed to create account group" });
  }
});

app.patch("/api/account-groups/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const input = validateGroupInput(req.body || {});
    if (input.error) return res.status(400).json({ error: input.error });
    if (input.name === undefined && input.accountIds === undefined) {
      return res.status(400).json({ error: "Nothing to update — send name and/or account_ids." });
    }
    if (input.accountIds !== undefined) {
      const unknownErr = await assertGroupAccountIds(ownerId, input.accountIds);
      if (unknownErr) return res.status(400).json({ error: unknownErr });
    }
    const { data: existing, error: fetchErr } = await owned(
      supabase.from("account_groups").select("id").eq("id", req.params.id),
      ownerId
    ).maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existing) return res.status(404).json({ error: "Group not found." });
    const patch: any = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.accountIds !== undefined) patch.account_ids = input.accountIds;
    const { data, error } = await supabase.from("account_groups").update(patch).eq("id", req.params.id).select("id, name, account_ids, created_at").single();
    if (error) throw error;
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "account_group.update", "account_group", data.id, { name: data.name });
    res.json(mapAccountGroupRow(data));
  } catch (e: any) {
    console.error("Account group update error:", e);
    res.status(500).json({ error: e.message || "Failed to update account group" });
  }
});

app.delete("/api/account-groups/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const { data: existing, error: fetchErr } = await owned(
      supabase.from("account_groups").select("id, name").eq("id", req.params.id),
      ownerId
    ).maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existing) return res.status(404).json({ error: "Group not found." });
    const { error } = await supabase.from("account_groups").delete().eq("id", req.params.id);
    if (error) throw error;
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "account_group.delete", "account_group", existing.id, { name: existing.name });
    res.json({ success: true });
  } catch (e: any) {
    console.error("Account group delete error:", e);
    res.status(500).json({ error: e.message || "Failed to delete account group" });
  }
});

// --- API Routes for Queue ---

app.get("/api/scheduled-uploads", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .select("*")
      .order("scheduled_at", { ascending: true }), ownerId);
    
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
  // Republish guard (2026-12-03): a Library repurpose reuses an existing
  // storage URL — if auto-delete already removed the file, the rows
  // would fail at publish time with "Video fetch failed: HTTP 400".
  // Refuse upfront with a clear message instead of creating doomed
  // rows. Only own-Supabase URLs are checked (external URLs pass
  // through, same guard as the auto-delete path). A check error fails
  // open — a storage hiccup must not block scheduling.
  const repurposeVideoUrl = (req.body || {}).video_url;
  const repurposePath = typeof repurposeVideoUrl === "string" ? supabaseStoragePathFromUrl(repurposeVideoUrl) : null;
  if (repurposePath && !(await storageObjectExists(repurposePath))) {
    return res.status(400).json({ error: "Video file no longer exists in storage — it was deleted after publishing. Re-upload the video first to schedule it again.", code: "VIDEO_FILE_MISSING" });
  }
  const ownerId = await ownerIdForReq(req);
  try {
    // P2: the client must not choose the owner — strip any user_id it
    // sends and stamp the session owner instead.
    const { user_id: _ignoredUserId, ...row } = (req.body || {}) as Record<string, any>;
    // DEF-10: default the title so queue rows never render blank (the
    // Library already defaults to "Untitled Video" in the API path).
    if (typeof row.title !== "string" || !row.title.trim()) row.title = "Untitled Video";
    const { data, error } = await supabase.from("scheduled_uploads").insert({ ...row, user_id: ownerId }).select().single();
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
    // NOTE (2026-12-03): the P1 boot-time flip to private never stuck —
    // the dashboard still showed the bucket PUBLIC on 2026-12-03 10:25 WIB
    // (0 policies, 50 MB limit unset). The old code ignored getBucket
    // errors and swallowed createBucket "already exists", so a failed
    // updateBucket only produced a console.warn nobody reads. This version
    // checks every step and VERIFIES the flip by re-reading the bucket;
    // if it is still public it logs an ERROR. The reliable flip is the
    // SQL: update storage.buckets set public = false where id = 'videos';
    const { data: existing, error: getErr } = await supabase.storage.getBucket(VIDEO_BUCKET);
    if (getErr) {
      console.error("[STORAGE] getBucket(videos) failed:", getErr.message);
    }
    if (existing) {
      // P1 (H1): the bucket was created PUBLIC before P1 — flip it private
      // and tighten the cap on every boot until it sticks (createBucket
      // only runs when the bucket does not exist yet).
      if ((existing as any).public !== false) {
        const { error: updErr } = await supabase.storage.updateBucket(VIDEO_BUCKET, {
          public: false,
          fileSizeLimit: VIDEO_MAX_BYTES,
        });
        if (updErr) {
          console.error("[STORAGE] FAILED to make videos bucket private:", updErr.message);
        } else {
          // Verify — do not trust the update call's success alone.
          const { data: rechecked } = await supabase.storage.getBucket(VIDEO_BUCKET);
          if ((rechecked as any)?.public !== false) {
            console.error("[STORAGE] videos bucket STILL PUBLIC after updateBucket — flip it via SQL: update storage.buckets set public = false where id = 'videos';");
          } else {
            console.log("[STORAGE] videos bucket set to private (100MB cap)");
          }
        }
      }
      videoBucketReady = true;
      return;
    }
    const { error } = await supabase.storage.createBucket(VIDEO_BUCKET, {
      public: false, // P1 (H1): private bucket — publish fetches via 1h signed URLs
      fileSizeLimit: VIDEO_MAX_BYTES,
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
  // P1 (H1): 100MB cap matches the documented limit for the free 256MB Fly
  // machine, plus a video-only allowlist (MIME + extension; magic bytes are
  // checked again after the file lands on disk).
  limits: { fileSize: VIDEO_MAX_BYTES },
  fileFilter: videoFileFilter,
});

// --- Publish completion: Telegram summary + storage auto-delete ------------
// When ALL scheduled_uploads rows for one video_url reach a terminal state
// (published or failed), exactly one summary is sent to the user's Telegram
// DM and — only if every row published — the video file is deleted from
// the Supabase 'videos' bucket (free tier is 1GB). One shared check covers
// both, and it runs from publishContent(), so it fires for the 1-minute
// scheduler AND for Publish Now / API publishes alike. Nothing here can
// fail the publish: every step logs and continues.

const TELEGRAM_API_BASE = "https://api.telegram.org";
const notifiedVideoUrls = new Map<string, number>(); // videoUrl -> notifiedAt ms
let telegramNotConfiguredWarned = false;

// Pick the best public link from a publish_result, or null.
function publishLinkFor(platform: string, result: any): string | null {
  if (!result || typeof result !== "object") return null;
  const direct = typeof result.videoUrl === "string" ? result.videoUrl : null;
  if (direct && direct.startsWith("http")) return direct; // YouTube shorts link
  const permalink = result.permalink_url || result.permalink || null;
  if (typeof permalink === "string" && permalink) {
    if (permalink.startsWith("http")) return permalink;
    if (permalink.startsWith("/")) return `https://www.facebook.com${permalink}`; // FB relative permalink
  }
  const vid = result.videoId || result.video_id || null;
  if (typeof vid === "string" && vid && platform === "youtube") {
    return `https://youtube.com/shorts/${vid}`;
  }
  return null; // TikTok SELF_ONLY posts have no public link
}

async function sendTelegramPublishSummary(rows: any[]): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    if (!telegramNotConfiguredWarned) {
      telegramNotConfiguredWarned = true;
      console.warn("[TELEGRAM] TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID not set — publish summaries disabled");
    }
    return;
  }

  // Account names for readable lines (cosmetic — failures are ignored).
  const names = new Map<string, string>();
  try {
    const ids = [...new Set(rows.map((r) => r.account_id).filter(Boolean))];
    if (ids.length > 0) {
      const { data } = await supabase.from("connected_accounts").select("id, account_name").in("id", ids);
      for (const a of (data || []) as any[]) names.set(a.id, a.account_name);
    }
  } catch { /* ignore */ }

  const title = rows[0]?.title || "Video";
  const publishedCount = rows.filter((r) => r.status === "published").length;
  const lines: string[] = [`🎬 ${title}`, `${publishedCount}/${rows.length} published`];
  for (const r of rows) {
    const label = `${r.platform} ${names.get(r.account_id) || r.account_id}`;
    if (r.status === "published") {
      const link = publishLinkFor(r.platform, r.publish_result);
      lines.push(`✅ ${label}${link ? ` — ${link}` : ""}`);
    } else {
      const err = typeof r.last_error === "string" ? r.last_error.replace(/\s+/g, " ").slice(0, 120) : "failed";
      lines.push(`❌ ${label} — ${err}`);
    }
  }

  const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), disable_web_page_preview: true }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Telegram sendMessage HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  console.log(`[TELEGRAM] Publish summary sent for "${title}" (${publishedCount}/${rows.length} published)`);
}

// Delete one video object from bucket 'videos'. Only URLs that point at
// this project's own Supabase storage are ever deleted — external URLs
// and arbitrary paths are ignored. P1 (H1): stored URLs are now signed
// URLs (and old rows hold public ones) — the object path is extracted
// from either form. Orphan objects (no queue rows) are left alone for
// manual cleanup.
async function deleteVideoObjectByUrl(videoUrl: string): Promise<void> {
  if (!supabase) return;
  const objectPath = supabaseStoragePathFromUrl(videoUrl);
  if (!objectPath) return;
  const { error } = await supabase.storage.from(VIDEO_BUCKET).remove([objectPath]);
  if (error) {
    console.error("[STORAGE] Auto-delete: remove failed for", objectPath, error.message);
    return;
  }
  console.log(`[STORAGE] Auto-delete: removed ${objectPath}`);
}

// Does a storage object exist? Fail OPEN (true) on any check error — a
// storage hiccup must never block scheduling or crash a sweep; only a
// definitive "not listed" counts as gone.
async function storageObjectExists(objectPath: string): Promise<boolean> {
  if (!supabase) return true;
  try {
    const slash = objectPath.lastIndexOf("/");
    const dir = slash > 0 ? objectPath.slice(0, slash) : "";
    const name = slash >= 0 ? objectPath.slice(slash + 1) : objectPath;
    const { data, error } = await supabase.storage.from(VIDEO_BUCKET).list(dir, { limit: 10, search: name });
    if (error) {
      console.warn("[STORAGE] Existence check failed, assuming present:", error.message);
      return true;
    }
    return ((data || []) as any[]).some((f) => f.name === name);
  } catch (e: any) {
    console.warn("[STORAGE] Existence check threw, assuming present:", e?.message || e);
    return true;
  }
}

// Shared terminal-state handler for one video_url: when every sibling row
// is published/failed, send one Telegram summary; when every row published,
// also delete the storage object. Called from publishContent() on both the
// success path and the permanent-failure path.
async function handleVideoTerminalState(videoUrl: unknown): Promise<void> {
  if (!supabase || typeof videoUrl !== "string" || !videoUrl) return;
  const ownerId = await getOwnerId();
  const { data, error } = await owned(supabase
    .from("scheduled_uploads")
    .select("id, platform, account_id, title, status, publish_result, last_error")
    .eq("video_url", videoUrl), ownerId);
  if (error) {
    console.error("[PUBLISH] Terminal-state check failed:", error.message);
    return;
  }
  const rows = (data || []) as any[];
  if (rows.length === 0) return;
  const pending = rows.filter((r) => r.status !== "published" && r.status !== "failed");
  if (pending.length > 0) {
    console.log(`[PUBLISH] Terminal-state: ${pending.length} of ${rows.length} row(s) not terminal yet — waiting`);
    return;
  }

  // One summary per video, even if two rows finish at the same moment.
  const now = Date.now();
  const lastNotified = notifiedVideoUrls.get(videoUrl);
  if (lastNotified && now - lastNotified < 60 * 60 * 1000) return;
  notifiedVideoUrls.set(videoUrl, now);
  for (const [url, ts] of notifiedVideoUrls) {
    if (now - ts > 60 * 60 * 1000) notifiedVideoUrls.delete(url);
  }

  try {
    await sendTelegramPublishSummary(rows);
  } catch (e: any) {
    console.error("[TELEGRAM] Publish summary failed:", e?.message || e);
  }
  if (rows.every((r) => r.status === "published")) {
    // Retention-aware delete (see maybeDeleteVideoAfterRetention): OFF
    // deletes now (old behavior); ON defers to the 7-day sweep.
    await maybeDeleteVideoAfterRetention(videoUrl);
  }
}

// Stamp the publish-completion time for the 7-day Library retention
// clock (migration supabase-retention.sql). Best-effort and separate
// from the status update, so a missing column can never fail a publish.
// Warns once if the column is missing, then stays quiet.
let publishedAtMissingWarned = false;

async function markPublishedAt(rowId: string): Promise<void> {
  if (!supabase || !rowId) return;
  try {
    const { error } = await supabase
      .from("scheduled_uploads")
      .update({ published_at: new Date().toISOString() })
      .eq("id", rowId);
    if (error) throw error;
  } catch (e: any) {
    if (!publishedAtMissingWarned) {
      publishedAtMissingWarned = true;
      console.warn("[RETENTION] published_at stamp failed (run supabase-retention.sql in the Supabase SQL editor):", e?.message || e);
    }
  }
}

// Retention-aware delete for one video_url: delete the storage object
// only when every row for the video published AND the retention rule
// allows it. With retention OFF, that is immediately (old behavior).
// With retention ON, only once 7 days passed since the LAST row
// published (published_at, falling back to scheduled_at for rows that
// published before the migration). Never throws — callers must not fail
// a publish or a scheduler tick over storage cleanup.
const retentionDeletedUrls = new Set<string>(); // videoUrl -> already deleted/verified-gone

async function maybeDeleteVideoAfterRetention(videoUrl: string): Promise<void> {
  if (!supabase || typeof videoUrl !== "string" || !videoUrl) return;
  if (retentionDeletedUrls.has(videoUrl)) return;
  const ownerId = await getOwnerId();
  // published_at is new (migration supabase-retention.sql) — if the
  // column is missing, retry without it and use scheduled_at instead.
  let rows: any[] = [];
  try {
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .select("id, status, published_at, scheduled_at")
      .eq("video_url", videoUrl), ownerId);
    if (error) throw error;
    rows = (data || []) as any[];
  } catch (e: any) {
    try {
      const { data, error } = await owned(supabase
        .from("scheduled_uploads")
        .select("id, status, scheduled_at")
        .eq("video_url", videoUrl), ownerId);
      if (error) throw error;
      rows = (data || []) as any[];
    } catch (e2: any) {
      console.warn("[RETENTION] Row read failed, skipping delete for", videoUrl, e2?.message || e2);
      return;
    }
  }
  if (rows.length === 0) return;
  if (!rows.every((r) => r.status === "published")) return; // still pending/failed rows
  const retentionOn = await getLibraryRetentionEnabled();
  const completedAt = Math.max(...rows.map((r) => {
    const t = (r as any).published_at || r.scheduled_at;
    const ms = t ? Date.parse(t) : 0;
    return Number.isFinite(ms) ? ms : 0;
  }));
  if (retentionOn && completedAt > 0 && Date.now() - completedAt < RETENTION_MS) {
    console.log(`[RETENTION] Keeping ${videoUrl} until ${new Date(completedAt + RETENTION_MS).toISOString()} (7-day Library retention ON)`);
    return;
  }
  const objectPath = supabaseStoragePathFromUrl(videoUrl);
  if (!objectPath) return;
  // The object may already be gone (deleted while retention was ON, or
  // by an earlier sweep) — verify first so we don't log a phantom delete.
  if (!(await storageObjectExists(objectPath))) {
    retentionDeletedUrls.add(videoUrl);
    return;
  }
  await deleteVideoObjectByUrl(videoUrl);
  retentionDeletedUrls.add(videoUrl);
}

// Periodic retention sweep (called from the 1-minute scheduler tick,
// throttled to every 10 min): find videos whose rows all published at
// least 7 days ago and delete their files via the same retention-aware
// helper. This is what actually deletes after the 7 days — the
// terminal-state handler only fires at publish time, when the file is
// still inside its retention window. Never throws.
let lastRetentionSweepAt = 0;
const RETENTION_SWEEP_THROTTLE_MS = 10 * 60 * 1000;

async function sweepExpiredRetention(): Promise<void> {
  if (!supabase) return;
  const now = Date.now();
  if (now - lastRetentionSweepAt < RETENTION_SWEEP_THROTTLE_MS) return;
  lastRetentionSweepAt = now;
  const ownerId = await getOwnerId();
  const cutoff = new Date(now - RETENTION_MS).toISOString();
  let candidateUrls: string[] = [];
  try {
    // Exact clock (published_at) with a scheduled_at fallback for rows
    // that published before the migration ran.
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .select("video_url")
      .eq("status", "published")
      .or(`published_at.lt.${cutoff},and(published_at.is.null,scheduled_at.lt.${cutoff})`)
      .limit(200), ownerId);
    if (error) throw error;
    candidateUrls = [...new Set(((data || []) as any[]).map((r) => r.video_url).filter(Boolean))];
  } catch (e: any) {
    // published_at column missing (migration not run yet): fall back to
    // a scheduled_at-only query — scheduled_at always exists.
    try {
      const { data, error } = await owned(supabase
        .from("scheduled_uploads")
        .select("video_url")
        .eq("status", "published")
        .lt("scheduled_at", cutoff)
        .limit(200), ownerId);
      if (error) throw error;
      candidateUrls = [...new Set(((data || []) as any[]).map((r) => r.video_url).filter(Boolean))];
    } catch (e2: any) {
      console.warn("[RETENTION] Sweep read failed, skipping:", e2?.message || e2);
      return;
    }
  }
  for (const url of candidateUrls) {
    if (retentionDeletedUrls.has(url)) continue;
    try {
      await maybeDeleteVideoAfterRetention(url);
    } catch (e: any) {
      console.warn("[RETENTION] Sweep delete failed for", url, e?.message || e);
    }
  }
}

// Reusable: stream a multer temp file into the Supabase 'videos' bucket.
// Extracted from /api/storage/upload so POST /api/v1/publish shares the
// exact same streaming behaviour — no whole-file RAM buffering on the
// 256MB Fly machine (readFileSync OOM-killed node on a 24MB upload).
// The service_role key stays server-side; the browser never sees it.
// Caller owns the multer temp file and must delete it on every path.
async function uploadVideoFileToSupabase(file: any): Promise<{ url: string; path: string }> {
  await ensureVideoBucket();

  const ext = (file.originalname.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
  if (!ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
    const err: any = new Error(`Unsupported video extension .${ext}. Allowed: mp4, webm, mov.`);
    err.statusCode = 400;
    throw err;
  }
  const contentType = file.mimetype || 'video/mp4';
  if (!ALLOWED_VIDEO_MIME_TYPES.has(String(contentType).toLowerCase())) {
    const err: any = new Error(`Unsupported video MIME type: ${contentType}. Allowed: video/mp4, video/webm, video/quicktime.`);
    err.statusCode = 400;
    throw err;
  }
  // P1 (H1): magic bytes on the actual file bytes — the MIME header and
  // extension are both sender-controlled.
  checkVideoMagicBytes(file.path, ext);
  // P1 (H1/L3): unguessable object name from crypto randomness (was
  // Date.now() + Math.random()).
  const objectPath = `v/${crypto.randomBytes(16).toString("hex")}.${ext}`;

  const fileSize = fs.statSync(file.path).size;
  const storageRes = await fetch(
    `${process.env.VITE_SUPABASE_URL}/storage/v1/object/${VIDEO_BUCKET}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}`,
        'Content-Type': contentType,
        'Content-Length': String(fileSize),
        'x-upsert': 'false',
      },
      body: fs.createReadStream(file.path) as any,
    }
  );
  if (!storageRes.ok) {
    const errText = await storageRes.text().catch(() => '');
    throw new Error(
      `Supabase storage upload failed: HTTP ${storageRes.status} ${errText}`.trim()
    );
  }

  // 2026-12-03 (P1 verification failure 1): never report "upload succeeded"
  // on a storage POST alone — verify the object is actually listable in the
  // bucket before returning success. A proxy 502 / deploy restart can kill
  // the response after the bytes landed (or before), and the client must
  // never be told the video is saved when it is not.
  const fileName = objectPath.split("/").pop() || "";
  const { data: listed, error: listErr } = await supabase.storage
    .from(VIDEO_BUCKET)
    .list("v", { search: fileName });
  if (listErr || !(listed || []).some((o: any) => o?.name === fileName)) {
    throw new Error(
      "Upload reached storage but the file could not be verified in the bucket — please retry the upload"
    );
  }

  // P1 (H1): the bucket is private — return a 1-hour signed URL, never a
  // permanent public URL. The publish pipeline resolves a FRESH signed URL
  // from the stored path at publish time, so the 1h expiry here only
  // affects previews, never publishing.
  const { data: signed, error: signError } = await supabase.storage
    .from(VIDEO_BUCKET)
    .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS);
  if (signError || !signed?.signedUrl) {
    throw new Error("Upload succeeded but signed URL was not returned");
  }
  return { url: signed.signedUrl, path: objectPath };
}

app.post("/api/storage/upload", strictLimiter, videoUpload.single("video"), async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const file = req.file;
  if (!file) return res.status(400).json({ error: "No video file provided" });

  const cleanup = () => {
    try { fs.unlinkSync(file.path); } catch { /* best effort */ }
  };

  try {
    const { url, path } = await uploadVideoFileToSupabase(file);
    cleanup();
    res.json({ url, path });
  } catch (e: any) {
    cleanup();
    console.error("[STORAGE] Upload error:", e?.message || e);
    // P1 (H1): validation rejections (wrong type, magic-bytes mismatch)
    // answer 400, not 500.
    res.status(e?.statusCode || 500).json({ error: e?.message || "Upload failed" });
  }
});

// GET /api/storage/signed-url?url=<stored video_url>
// 2026-12-03 (P1 verification failure 2): the `videos` bucket is being
// flipped to private, so Library / Queue video previews can no longer rely
// on a stored PUBLIC url — and stored SIGNED urls expire after 1h anyway.
// This endpoint mints a FRESH 1-hour signed URL for any stored video_url
// (public, signed, or plain object path) so previews keep working on a
// private bucket. Session-authenticated (requireAuth applies); the publish
// pipeline already mints its own fresh signed URL at publish time.
app.get("/api/storage/signed-url", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const storedUrl = String(req.query.url || "");
  if (!storedUrl) return res.status(400).json({ error: "Missing url parameter" });
  const objectPath = supabaseStoragePathFromUrl(storedUrl);
  if (!objectPath) return res.status(400).json({ error: "URL is not a video in this project's storage bucket" });
  try {
    const { data, error } = await supabase.storage
      .from(VIDEO_BUCKET)
      .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      return res.status(500).json({ error: "Could not create a signed URL for this video" });
    }
    res.json({ url: data.signedUrl, path: objectPath });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || "Could not create a signed URL for this video" });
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
    const ownerId = await ownerIdForReq(req);
    // P2: never let the client overwrite user_id through a raw-body update.
    const { user_id: _ignoredUserId, ...row } = (req.body || {}) as Record<string, any>;
    const { data, error } = await owned(supabase.from("scheduled_uploads").update(row).eq("id", req.params.id), ownerId).select().single();
    if (error) throw error;
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/scheduled-uploads/:id/publish-now", strictLimiter, async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const { data: upload, error } = await owned(supabase.from("scheduled_uploads").select("*").eq("id", req.params.id), ownerId).single();
    if (error || !upload) return res.status(404).json({ error: "Upload not found" });

    // Trigger publish immediately in background, through the worker
    // pool (max 3 concurrent, 1 per account) and gated by the
    // 10-minute stagger: if another publish started recently, the
    // pool is full, or this account is already publishing, refuse
    // with 409 instead of queueing a back-to-back publish — the row
    // stays queued, the scheduler picks it up within ~1 min, and the
    // user can tap Publish Now again at the next slot.
    // With the stagger OFF (Settings -> General) the gate returns
    // null and Publish Now starts immediately unless the pool or the
    // account is busy.
    const attempt = await tryStartPublish(upload);
    if ("deferred" in attempt) {
      return res.status(409).json({ error: `Publish deferred: ${attempt.deferred}`, code: "STAGGERED" });
    }
    attempt.run.catch(console.error);

    res.json({ success: true, message: "Publishing started" });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/scheduled-uploads/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    // Block deletion only while ACTIVELY uploading, to avoid orphaned state.
    // A stale 'uploading' row (orphaned by a dead machine) IS deletable —
    // that is how the user clears stuck rows from the queue (mass delete).
    // Published/failed/queued rows can be safely removed from the web app
    // queue — this does NOT unpublish anything from YouTube/TikTok/IG.
    const { data: current } = await owned(supabase.from("scheduled_uploads").select("id, status, scheduled_at").eq("id", req.params.id), ownerId).single();
    if (current?.status === 'uploading' && !isStaleUploadRow(current)) {
      return res.status(400).json({ error: "Cannot remove while upload is in progress. Please wait until it completes or fails." });
    }

    const { error } = await owned(supabase.from("scheduled_uploads").delete().eq("id", req.params.id), ownerId);
    if (error) throw error;
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- Stagger setting (10-minute delay ON/OFF) -------------------------------
// GET /api/settings/stagger -> { stagger_enabled: boolean }
// POST /api/settings/stagger { stagger_enabled: boolean } -> same shape.
// Session-authenticated: the global requireAuth middleware (registered
// above, P0) covers /api/settings/* — the browser sends its httpOnly
// session cookie with the same-origin fetch, no API key needed. The
// value is read by the scheduler gate, the Publish Now endpoint,
// mode=now row creation, and recovery re-queue, so one flip changes
// all four. Stored in Supabase app_settings (see
// supabase-app-settings.sql) so it survives machine restarts.
app.get("/api/settings/stagger", async (_req, res) => {
  try {
    res.json({ stagger_enabled: await getStaggerEnabled() });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/settings/stagger", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const enabled = (req.body || {}).stagger_enabled;
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ error: "stagger_enabled must be a boolean" });
    }
    const value = await setStaggerEnabled(enabled);
    console.log(`[STAGGER] Toggle set to ${value ? "ON" : "OFF"} via /api/settings/stagger.`);
    res.json({ stagger_enabled: value });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- 7-day Library retention setting ---------------------------------------
// GET /api/settings/retention -> { library_retention_7d: boolean }
// POST /api/settings/retention { library_retention_7d: boolean } -> same.
// Same session-auth + app_settings pattern as /api/settings/stagger.
app.get("/api/settings/retention", async (_req, res) => {
  try {
    res.json({ library_retention_7d: await getLibraryRetentionEnabled() });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/settings/retention", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const enabled = (req.body || {}).library_retention_7d;
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ error: "library_retention_7d must be a boolean" });
    }
    const value = await setLibraryRetentionEnabled(enabled);
    console.log(`[RETENTION] Toggle set to ${value ? "ON" : "OFF"} via /api/settings/retention.`);
    res.json({ library_retention_7d: value });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- Publish Now API (v1) ---------------------------------------------------
// Server-to-server API for the clipper bot (Wahdx-style automation).
// Auth: one shared key in env CLIPFORGE_API_KEY, sent as header X-API-Key.
// ONLY /api/v1/* is protected — the web UI, /api/health and every existing
// endpoint are untouched. The bot uploads a video (or passes a video_url),
// picks accounts, and polls GET /api/v1/uploads/:id until published/failed.
// No frontend changes in this task.

function timingSafeEqualStr(a: string, b: string): boolean {
  // Hash both sides with SHA-256 first so timingSafeEqual always compares
  // equal-length buffers (it throws on different lengths).
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireApiKey(req: any, res: any, next: any) {
  const configured = process.env.CLIPFORGE_API_KEY;
  if (!configured) {
    return res.status(500).json({ error: "API not configured", code: "API_NOT_CONFIGURED" });
  }
  const provided = req.headers["x-api-key"];
  if (typeof provided !== "string" || !timingSafeEqualStr(provided, configured)) {
    return res.status(401).json({ error: "Unauthorized", code: "INVALID_API_KEY" });
  }
  next();
}

app.use("/api/v1", requireApiKey);

// Normalize hashtags: JSON array of strings, or a space/comma-separated
// string (form field). Stored as a TEXT[] column, like the web UI does.
function normalizeHashtags(input: unknown): string[] {
  if (Array.isArray(input)) {
    return input.filter((h) => typeof h === "string" && (h as string).trim()).map((h) => (h as string).trim());
  }
  if (typeof input === "string") {
    return input.split(/[\s,]+/).map((h) => h.trim()).filter(Boolean);
  }
  return [];
}

function isHttpsUrl(val: unknown): boolean {
  if (typeof val !== "string" || !val) return false;
  try {
    return new URL(val).protocol === "https:";
  } catch {
    return false;
  }
}

// GET /api/v1/accounts — connected accounts, so the bot can pick account IDs.
app.get("/api/v1/accounts", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await getOwnerId();
    const { data, error } = await owned(supabase
      .from("connected_accounts")
      .select("id, platform, account_name, status")
      .order("platform", { ascending: true }), ownerId);
    if (error) throw error;
    res.json(data || []);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});


// --- API v1 validation + idempotency (v1.9.50) ------------------------------
// Clear, stable errors: { error: human message, code: MACHINE_CODE, field }.
function apiErr(res: any, status: number, code: string, error: string, field?: string) {
  return res.status(status).json(field ? { error, code, field } : { error, code });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const API_LIMITS = {
  title: 100, description: 2200, hashtags: 30, hashtag: 100,
  accounts: 20, scheduleDays: 30, staggerMinutes: 1440,
};

function validatePublishFields(body: any, file: any) {
  const mode = (typeof body.mode === "string" ? body.mode : "now").toLowerCase();
  if (mode !== "now" && mode !== "schedule") {
    return { error: { code: "INVALID_MODE", field: "mode", message: "mode must be 'now' or 'schedule'." } };
  }
  let scheduledAt = new Date().toISOString();
  if (mode === "schedule") {
    if (!isValidIsoDate(body.scheduled_at)) {
      return { error: { code: "INVALID_SCHEDULED_AT", field: "scheduled_at", message: "scheduled_at is required for mode 'schedule' and must be an ISO 8601 date-time, e.g. 2026-12-29T19:00:00+07:00." } };
    }
    const t = new Date(body.scheduled_at).getTime();
    if (t < Date.now() - 60 * 1000) {
      return { error: { code: "SCHEDULED_AT_IN_PAST", field: "scheduled_at", message: "scheduled_at must be in the future." } };
    }
    if (t > Date.now() + API_LIMITS.scheduleDays * 24 * 60 * 60 * 1000) {
      return { error: { code: "SCHEDULED_AT_TOO_FAR", field: "scheduled_at", message: `scheduled_at can be at most ${API_LIMITS.scheduleDays} days ahead.` } };
    }
    scheduledAt = new Date(t).toISOString();
  }
  const title = (typeof body.title === "string" ? body.title.trim() : "") || "Untitled Video";
  if (typeof body.title !== "undefined" && typeof body.title !== "string") {
    return { error: { code: "INVALID_TITLE", field: "title", message: "title must be a string." } };
  }
  if (title.length > API_LIMITS.title) {
    return { error: { code: "TITLE_TOO_LONG", field: "title", message: `title must be at most ${API_LIMITS.title} characters (got ${title.length}).` } };
  }
  const description = typeof body.description === "string" ? body.description : "";
  if (typeof body.description !== "undefined" && typeof body.description !== "string") {
    return { error: { code: "INVALID_DESCRIPTION", field: "description", message: "description must be a string." } };
  }
  if (description.length > API_LIMITS.description) {
    return { error: { code: "DESCRIPTION_TOO_LONG", field: "description", message: `description/caption must be at most ${API_LIMITS.description} characters (got ${description.length}).` } };
  }
  const hashtags = normalizeHashtags(body.hashtags);
  if (hashtags.length > API_LIMITS.hashtags) {
    return { error: { code: "TOO_MANY_HASHTAGS", field: "hashtags", message: `hashtags can contain at most ${API_LIMITS.hashtags} tags (got ${hashtags.length}).` } };
  }
  const badTag = hashtags.find((h) => h.length > API_LIMITS.hashtag || /\s/.test(h));
  if (badTag) {
    return { error: { code: "INVALID_HASHTAG", field: "hashtags", message: `Each hashtag must be one word of at most ${API_LIMITS.hashtag} characters: "${badTag.slice(0, 40)}".` } };
  }
  let staggerMinutes: number | null = null;
  const rawStagger = body.stagger_minutes ?? body.staggerMinutes;
  if (typeof rawStagger !== "undefined" && rawStagger !== null && rawStagger !== "") {
    const n = Number(rawStagger);
    if (!Number.isInteger(n) || n < 0 || n > API_LIMITS.staggerMinutes) {
      return { error: { code: "INVALID_STAGGER", field: "stagger_minutes", message: `stagger_minutes must be a whole number between 0 and ${API_LIMITS.staggerMinutes}.` } };
    }
    staggerMinutes = n;
  }
  if (!file) {
    if (typeof body.video_url !== "string" || !body.video_url) {
      return { error: { code: "NO_VIDEO", field: "video_url", message: "Provide a video file (multipart field 'video') or a video_url (https)." } };
    }
    if (body.video_url.length > 2048 || !isHttpsUrl(body.video_url)) {
      return { error: { code: "INVALID_VIDEO_URL", field: "video_url", message: "video_url must be a valid https URL of at most 2048 characters." } };
    }
    try {
      const u = new URL(body.video_url);
      if (u.username || u.password) throw new Error("credentials in url");
    } catch {
      return { error: { code: "INVALID_VIDEO_URL", field: "video_url", message: "video_url must not contain embedded credentials." } };
    }
  } else if (!file.size) {
    return { error: { code: "EMPTY_VIDEO_FILE", field: "video", message: "The uploaded video file is empty." } };
  }
  return { value: { mode, scheduledAt, title, description, hashtags, staggerMinutes } };
}

// Idempotency storage: app_settings rows keyed idem_v1:<owner>:<sha256(key)>.
// No new table/SQL needed. Value: { hash, status, response, created_at,
// expires_at }. Completed replays return the stored response verbatim;
// the same key with a different payload fingerprint is a 409. Rows expire
// after 7 days and are pruned opportunistically on claim.
const IDEM_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const IDEM_PENDING_STALE_MS = 10 * 60 * 1000;

function idemStorageKey(ownerId: string | null, key: string): string {
  return `idem_v1:${ownerId || "owner"}:${crypto.createHash("sha256").update(key).digest("hex")}`;
}

async function pruneExpiredIdem() {
  try {
    await supabase.from("app_settings").delete()
      .like("key", "idem_v1:%")
      .filter("value->>expires_at", "lt", new Date().toISOString());
  } catch { /* best effort */ }
}

// Returns { state: "claimed"|"replay"|"conflict"|"in_progress"|"unavailable", response? }
async function claimIdempotency(ownerId: string | null, key: string, hash: string) {
  const storageKey = idemStorageKey(ownerId, key);
  const now = new Date();
  const value = { hash, status: "pending", response: null, created_at: now.toISOString(), expires_at: new Date(now.getTime() + IDEM_TTL_MS).toISOString() };
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await supabase.from("app_settings").insert({ key: storageKey, value });
    if (!error) { void pruneExpiredIdem(); return { state: "claimed", storageKey }; }
    if (error.code !== "23505") {
      console.warn("[API v1] Idempotency storage unavailable, proceeding without it:", error.message);
      return { state: "unavailable", storageKey };
    }
    const { data } = await supabase.from("app_settings").select("value").eq("key", storageKey).maybeSingle();
    const existing: any = data?.value;
    if (!existing) continue; // raced delete, retry insert
    if (existing.expires_at && new Date(existing.expires_at).getTime() < Date.now()) {
      await supabase.from("app_settings").delete().eq("key", storageKey);
      continue;
    }
    if (existing.hash !== hash) return { state: "conflict", storageKey };
    if (existing.status === "completed" && existing.response) {
      return { state: "replay", storageKey, response: existing.response };
    }
    const age = Date.now() - new Date(existing.created_at || 0).getTime();
    if (age > IDEM_PENDING_STALE_MS) {
      await supabase.from("app_settings").delete().eq("key", storageKey);
      continue;
    }
    return { state: "in_progress", storageKey };
  }
  return { state: "in_progress", storageKey };
}

async function completeIdempotency(storageKey: string, hash: string, response: any) {
  try {
    const now = new Date();
    await supabase.from("app_settings").upsert({
      key: storageKey,
      value: { hash, status: "completed", response, created_at: now.toISOString(), expires_at: new Date(now.getTime() + IDEM_TTL_MS).toISOString() },
    }, { onConflict: "key" });
  } catch (e: any) {
    console.warn("[API v1] Idempotency complete failed:", e?.message || e);
  }
}

async function releaseIdempotency(storageKey: string) {
  try { await supabase.from("app_settings").delete().eq("key", storageKey); } catch { /* best effort */ }
}

// POST /api/v1/publish — one video to N accounts.
// Multipart: video file field `video` (100MB cap, same streaming upload as
// /api/storage/upload) + form fields. JSON: { video_url } + the same fields.
// Fields: title, description, hashtags (array or string), accounts (array of
// account IDs, or "all" = every active account), mode "now" (default) or
// "schedule" + scheduled_at (ISO), thumbnail_url (optional: small JPEG/PNG
// data URL <=100KB or https URL — stored on the queue rows AND the Library
// contents row; the clipper bot extracts a real frame for this).
// account with scheduled_at staggered 10 minutes apart (row 0 = now, row 1
// = +10m, row 2 = +20m...) while the stagger is ON — all rows get
// scheduled_at = now when it is OFF (Settings -> General, /api/settings/stagger).
// The 1-minute scheduler fires them through the stagger gate — it never
// fires publishes directly anymore, so a multi-account publish can no
// longer start 6 concurrent workers. The caller polls
// GET /api/v1/uploads/:id for the outcome.
app.post("/api/v1/publish", strictLimiter, videoUpload.single("video"), async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const body: any = req.body || {};
  const file = (req as any).file;
  const cleanupFile = () => {
    if (file) { try { fs.unlinkSync(file.path); } catch { /* best effort */ } }
  };

  // Validate everything cheap BEFORE account lookup, upload, or queueing,
  // so a bad payload never creates rows or orphaned storage objects.
  const validated: any = validatePublishFields(body, file);
  if (validated.error) {
    cleanupFile();
    return apiErr(res, 400, validated.error.code, validated.error.message, validated.error.field);
  }
  const { mode, scheduledAt, title, description, hashtags, staggerMinutes } = validated.value;

  // Idempotency-Key header (preferred) or legacy body idempotency_key.
  const rawIdem = req.headers["idempotency-key"] || body.idempotency_key;
  let idemKey: string | null = null;
  if (typeof rawIdem !== "undefined" && rawIdem !== null && rawIdem !== "") {
    if (typeof rawIdem !== "string" || rawIdem.trim().length < 8 || rawIdem.trim().length > 200 || /[^\x21-\x7E]/.test(rawIdem.trim())) {
      cleanupFile();
      return apiErr(res, 400, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must be 8-200 printable characters without spaces.", "Idempotency-Key");
    }
    idemKey = rawIdem.trim();
  }

  // Resolve target accounts BEFORE touching the video, so a bad accounts
  // list fails fast without an orphaned upload.
  let accountsParam: unknown = body.accounts;
  if (typeof accountsParam === "string" && accountsParam.trim().startsWith("[")) {
    try { accountsParam = JSON.parse(accountsParam); } catch { /* fall through to string handling */ }
  }
  if (typeof accountsParam === "string" && accountsParam.includes(",")) {
    accountsParam = accountsParam.split(",").map((x: string) => x.trim()).filter(Boolean);
  }

  const ownerIdEarly = await getOwnerId();
  let targets: { id: string; platform: string }[] = [];
  try {
    if (accountsParam === "all") {
      const { data, error } = await owned(supabase.from("connected_accounts").select("id, platform").eq("status", "active"), ownerIdEarly);
      if (error) throw error;
      targets = (data || []) as any;
    } else if (Array.isArray(accountsParam) && accountsParam.length > 0) {
      const ids = [...new Set(accountsParam.filter((a) => typeof a === "string" && a.trim()).map((a: string) => a.trim()))];
      if (ids.length === 0 || ids.some((id: string) => id.length > 100)) {
        cleanupFile();
        return apiErr(res, 400, "INVALID_ACCOUNTS", "accounts must be 'all' or an array of account IDs (see GET /api/v1/accounts).", "accounts");
      }
      if (ids.length > API_LIMITS.accounts) {
        cleanupFile();
        return apiErr(res, 400, "TOO_MANY_ACCOUNTS", `accounts can contain at most ${API_LIMITS.accounts} account IDs (got ${ids.length}).`, "accounts");
      }
      const malformed = ids.filter((id: string) => !UUID_RE.test(id));
      if (malformed.length > 0) {
        cleanupFile();
        return apiErr(res, 400, "ACCOUNT_NOT_FOUND", `Unknown account IDs: ${malformed.join(", ")}. Use GET /api/v1/accounts to list valid IDs.`, "accounts");
      }
      const { data, error } = await owned(supabase.from("connected_accounts").select("id, platform, status").in("id", ids), ownerIdEarly);
      if (error) throw error;
      const found = new Map(((data || []) as any[]).map((a: any) => [a.id, a]));
      const missing = ids.filter((id: string) => !found.has(id));
      if (missing.length > 0) {
        cleanupFile();
        return apiErr(res, 400, "ACCOUNT_NOT_FOUND", `Unknown account IDs: ${missing.join(", ")}. Use GET /api/v1/accounts to list valid IDs.`, "accounts");
      }
      const inactive = ids.filter((id: string) => found.get(id).status !== "active");
      if (inactive.length > 0) {
        cleanupFile();
        return apiErr(res, 400, "ACCOUNT_NOT_ACTIVE", `Accounts not active (reconnect them in the dashboard first): ${inactive.join(", ")}`, "accounts");
      }
      targets = ids.map((id: string) => ({ id, platform: found.get(id).platform }));
    } else {
      cleanupFile();
      return apiErr(res, 400, "INVALID_ACCOUNTS", "accounts is required: 'all' or an array of account IDs (see GET /api/v1/accounts).", "accounts");
    }
  } catch (e: any) {
    cleanupFile();
    return res.status(500).json({ error: e.message });
  }
  if (targets.length === 0) {
    cleanupFile();
    return apiErr(res, 400, "NO_ACCOUNTS", "No active accounts to publish to. Connect an account in the dashboard first.", "accounts");
  }
  if (targets.length > API_LIMITS.accounts) {
    cleanupFile();
    return apiErr(res, 400, "TOO_MANY_ACCOUNTS", `Too many target accounts (${targets.length}); the limit is ${API_LIMITS.accounts}.`, "accounts");
  }

  // Claim the idempotency key before uploading/queueing. A replay returns
  // the original response with no new upload and no duplicate queue rows.
  let idemClaim: any = null;
  let idemHash = "";
  if (idemKey) {
    const fingerprint = JSON.stringify({
      mode, scheduled_at: mode === "schedule" ? scheduledAt : null,
      accounts: accountsParam, title, description, hashtags,
      stagger_minutes: staggerMinutes,
      video_url: file ? null : body.video_url,
      file: file ? { name: file.originalname, size: file.size, type: file.mimetype } : null,
      thumbnail_url: typeof body.thumbnail_url === "string" ? body.thumbnail_url.slice(0, 200) : null,
    });
    idemHash = crypto.createHash("sha256").update(fingerprint).digest("hex");
    idemClaim = await claimIdempotency(ownerIdEarly, idemKey, idemHash);
    if (idemClaim.state === "replay") {
      cleanupFile();
      res.setHeader("Idempotency-Replayed", "true");
      return res.json(idemClaim.response);
    }
    if (idemClaim.state === "conflict") {
      cleanupFile();
      return apiErr(res, 409, "IDEMPOTENCY_KEY_CONFLICT", "This Idempotency-Key was already used with a different payload. Use a new key for a new publish.", "Idempotency-Key");
    }
    if (idemClaim.state === "in_progress") {
      cleanupFile();
      return apiErr(res, 409, "IDEMPOTENCY_IN_PROGRESS", "A publish with this Idempotency-Key is still in progress. Retry in a few seconds to get its result.", "Idempotency-Key");
    }
  }
  const releaseIdem = async () => {
    if (idemClaim?.state === "claimed") await releaseIdempotency(idemClaim.storageKey);
  };

  // Resolve the video: uploaded file wins, else a JSON/form video_url.
  let videoUrl: string;
  try {
    if (file) {
      const up = await uploadVideoFileToSupabase(file);
      videoUrl = up.url;
    } else if (isHttpsUrl(body.video_url)) {
      videoUrl = body.video_url;
    } else {
      cleanupFile();
      await releaseIdem();
      return apiErr(res, 400, "NO_VIDEO", "Provide a video file (multipart field 'video') or a video_url (https).", "video_url");
    }
  } catch (e: any) {
    cleanupFile();
    await releaseIdem();
    console.error("[API v1] Video resolve error:", e?.message || e);
    return res.status(e?.statusCode || 500).json({ error: e?.message || "Video upload failed" });
  }
  cleanupFile();

  // DEF-10: same guard as the web path — refuse to create queue rows for
  // a video file that no longer exists in storage (e.g. deleted after an
  // earlier batch published), instead of letting every row fail later
  // at publish time with "Video fetch failed: HTTP 400".
  const republishPath = typeof videoUrl === "string" ? supabaseStoragePathFromUrl(videoUrl) : null;
  if (republishPath && !(await storageObjectExists(republishPath))) {
    await releaseIdem();
    return apiErr(res, 400, "VIDEO_FILE_MISSING", "Video file no longer exists in storage — it was deleted after publishing. Re-upload the video first to schedule it again.", "video_url");
  }

  // DEF-10: default the title once so queue rows and the Library row agree
  // (previously the Library defaulted to "Untitled Video" while queue rows
  // kept the raw empty string, producing blank-titled rows).

  // Thumbnail: the API caller (clipper bot) extracts a real frame from the
  // video and sends it as a small data URL (<=100KB) or an https URL.
  // Previously /api/v1/publish never accepted or stored a thumbnail, so
  // every API-posted video rendered a blank play icon in the Queue and
  // never appeared in the Content Library at all. Anything oversized or
  // malformed is ignored (never fails the publish) — the Queue UI falls
  // back to the video's first frame when a thumbnail is missing.
  let thumbUrl: string | null = null;
  if (typeof body.thumbnail_url === "string") {
    const t = body.thumbnail_url.trim();
    const isDataThumb =
      (t.startsWith("data:image/jpeg;base64,") || t.startsWith("data:image/png;base64,")) &&
      t.length <= 100000;
    if (isDataThumb || isHttpsUrl(t)) thumbUrl = t;
  }

  // Library sync: create ONE contents row for this video and link every
  // queue row to it via content_id. Previously API publishes created no
  // contents row (and the web UI's content_id was a short random string
  // that never matched contents.id, a UUID), so the Library stayed empty
  // while the Queue filled up, and publishContent()'s contents status
  // updates (posted/failed) matched nothing. Best-effort: a contents
  // failure must never fail the publish.
  let contentId: string | null = null;
  try {
    const firstSlot = mode === "now" ? new Date().toISOString() : scheduledAt;
    const platforms = [...new Set(targets.map((t) => t.platform))];
    // DEF-11: idempotency for bot retries — if the caller sends an
    // idempotency_key the bot already used (e.g. after a timeout where
    // the server inserted but the caller saw an error), reuse the
    // existing contents row instead of creating a duplicate Library row.
    const v1IdemKey = idemKey;
    if (v1IdemKey) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: existingContent } = await supabase.from("contents").select("id").eq("user_id", await getOwnerId()).filter("payload->>idempotency_key", "eq", v1IdemKey).gte("created_at", since).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (existingContent) contentId = (existingContent as any)?.id ?? null;
    }
    if (!contentId) {
    const { data: contentRow, error: contentErr } = await supabase
      .from("contents")
      .insert({
        title: title || "Untitled Video",
        description,
        caption: description,
        hashtags,
        thumbnail_url: thumbUrl,
        video_url: videoUrl,
        platforms,
        status: "scheduled",
        schedule_date: firstSlot.slice(0, 10),
        schedule_time: firstSlot.slice(11, 16),
        visibility: "public",
        user_id: await getOwnerId(),
        ...(v1IdemKey ? { payload: { idempotency_key: v1IdemKey } } : {}),
      })
      .select("id")
      .single();
    if (contentErr) throw contentErr;
    contentId = (contentRow as any)?.id ?? null;
    }
  } catch (e: any) {
    console.error("[API v1] contents row create failed (continuing without link):", e?.message || e);
  }

  try {
    // mode=now: one row per account, scheduled_at staggered 10 minutes
    // apart (row 0 = now, row 1 = +10m, ...) so each publish starts
    // 10 minutes apart — when the stagger is ON. With the
    // stagger OFF every row gets scheduled_at = now (no spacing).
    // mode=schedule keeps the caller's time for all rows (the
    // scheduler's stagger gate still spaces them if they come due
    // together, unless the stagger is OFF). Rows are picked up by the
    // 1-minute scheduler through tryStartPublish() — nothing is fired
    // here.
    const staggerOn = await getStaggerEnabled();
    const staggerMs = staggerMinutes !== null ? staggerMinutes * 60 * 1000 : (staggerOn ? STAGGER_MS : 0);
    const ownerId = await getOwnerId();
    const rows = targets.map((t, idx) => ({
      account_id: t.id,
      platform: t.platform,
      user_id: ownerId,
      video_url: videoUrl,
      title,
      description,
      hashtags,
      thumbnail_url: thumbUrl,
      content_id: contentId,
      scheduled_at: mode === "now"
        ? new Date(Date.now() + idx * staggerMs).toISOString()
        : new Date(new Date(scheduledAt).getTime() + idx * (staggerMinutes !== null ? staggerMs : 0)).toISOString(),
      timezone: "UTC",
      status: "queued",
      retry_count: 0,
    }));
    const { data: inserted, error } = await supabase.from("scheduled_uploads").insert(rows).select();
    if (error) throw error;

    // P2: audit mutating API-key calls (publish is the highest-value one).
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "api.publish", "scheduled_upload", null, { mode, accounts: targets.length, rows: (inserted as any[])?.length ?? 0 });

    const responseBody = {
      rows: (inserted as any[]).map((r: any) => ({
        id: r.id,
        account_id: r.account_id,
        platform: r.platform,
        status: r.status,
        scheduled_at: r.scheduled_at,
      })),
    };
    if (idemClaim?.state === "claimed") {
      await completeIdempotency(idemClaim.storageKey, idemHash, responseBody);
    }
    res.json(responseBody);
  } catch (e: any) {
    await releaseIdem();
    res.status(500).json({ error: e.message });
  }
});


// POST /api/v1/uploads/status/batch — check many queue rows at once.
// Body: { ids: ["...", ...] } (1-50). Returns one entry per requested id,
// in request order; unknown/other-owner ids come back as status
// "not_found" instead of failing the whole batch. No token fields.
app.post("/api/v1/uploads/status/batch", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const idsRaw = (req.body || {}).ids;
  if (!Array.isArray(idsRaw) || idsRaw.length === 0) {
    return apiErr(res, 400, "INVALID_IDS", "ids is required: an array of upload IDs from POST /api/v1/publish.", "ids");
  }
  if (idsRaw.length > 50) {
    return apiErr(res, 400, "TOO_MANY_IDS", `ids can contain at most 50 upload IDs (got ${idsRaw.length}).`, "ids");
  }
  if (idsRaw.some((id: any) => typeof id !== "string" || !id.trim() || id.length > 100)) {
    return apiErr(res, 400, "INVALID_IDS", "Every entry in ids must be a non-empty upload ID string.", "ids");
  }
  const ids = [...new Set(idsRaw.map((id: string) => id.trim()))];
  try {
    const ownerId = await getOwnerId();
    const uuidIds = ids.filter((id) => UUID_RE.test(id));
    const { data, error } = uuidIds.length ? await owned(supabase
      .from("scheduled_uploads")
      .select("id, platform, account_id, status, scheduled_at, retry_count, last_error, publish_result")
      .in("id", uuidIds), ownerId) : { data: [], error: null };
    if (error) throw error;
    const found = new Map(((data || []) as any[]).map((r: any) => [r.id, r]));
    res.json({
      results: ids.map((id) => found.get(id) || { id, status: "not_found" }),
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/v1/uploads/:id — poll one queue row until published/failed.
app.get("/api/v1/uploads/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await getOwnerId();
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .select("id, platform, account_id, status, retry_count, last_error, publish_result")
      .eq("id", req.params.id), ownerId)
      .single();
    if (error || !data) return res.status(404).json({ error: "Upload not found" });
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/v1/uploads/:id/mark-published — operator override: record a
// row as published WITHOUT calling any platform API. For rows whose publish
// actually landed but the worker died before recording the result (Fly
// trial machine stop), so the row must not be re-posted (a re-post would
// create a DUPLICATE public post). Key-authed like every /api/v1 route.
// Body: { publish_result?: object, note?: string }.
app.post("/api/v1/uploads/:id/mark-published", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await getOwnerId();
    const { data: current, error: fetchErr } = await owned(supabase
      .from("scheduled_uploads")
      .select("id, platform, account_id, status, video_url")
      .eq("id", req.params.id), ownerId)
      .single();
    if (fetchErr || !current) return res.status(404).json({ error: "Upload not found" });
    if (current.status === "published") {
      return res.json({ id: current.id, platform: current.platform, status: "published", already: true });
    }
    const body: any = req.body || {};
    const result: any = { ...(body.publish_result || {}), status: "PUBLISHED", source: "manual-mark" };
    if (typeof body.note === "string" && body.note) result.note = body.note;
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .update({ status: "published", publish_result: result, last_error: null })
      .eq("id", req.params.id), ownerId)
      .select("id, platform, account_id, status, retry_count, last_error, publish_result")
      .single();
    if (error) throw error;
    // Best-effort retention clock stamp (see publishContent).
    await markPublishedAt(req.params.id);
    console.log(`[API v1] mark-published ${req.params.id} (${current.platform}) — recorded without re-posting.`);
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "api.mark_published", "scheduled_upload", req.params.id, { platform: current.platform });
    // Terminal-state handler (Telegram summary / auto-delete check). For a
    // manually-marked row the siblings decide whether anything fires.
    await handleVideoTerminalState(current.video_url).catch((e: any) =>
      console.error("[API v1] Terminal-state handler failed:", e?.message || e)
    );
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/v1/queue — rows not yet published/failed, so the bot can show
// "job A at X, job B at Y". The queue lives in Supabase (not on the bot's
// disk) so it survives VM restarts, and it is visible in the web UI too.
app.get("/api/v1/queue", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await getOwnerId();
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .select("id, platform, account_id, title, description, scheduled_at, status")
      .in("status", ["queued", "uploading"])
      .order("scheduled_at", { ascending: true }), ownerId);
    if (error) throw error;
    res.json(data || []);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// PATCH /api/v1/uploads/:id — reschedule a queued row. A row that is
// already published/failed (or mid-upload) cannot be moved.
app.patch("/api/v1/uploads/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  if (!isValidIsoDate(req.body?.scheduled_at)) {
    return res.status(400).json({ error: "Invalid scheduled_at", code: "INVALID_SCHEDULED_AT" });
  }
  try {
    const ownerId = await getOwnerId();
    const { data: current, error: fetchErr } = await owned(supabase
      .from("scheduled_uploads")
      .select("id, status")
      .eq("id", req.params.id), ownerId)
      .single();
    if (fetchErr || !current) return res.status(404).json({ error: "Upload not found" });
    if (current.status !== "queued") {
      return res.status(400).json({ error: `Cannot reschedule a ${current.status} upload`, code: "ROW_NOT_QUEUED" });
    }
    const { data, error } = await owned(supabase
      .from("scheduled_uploads")
      .update({ scheduled_at: req.body.scheduled_at })
      .eq("id", req.params.id), ownerId)
      .select("id, platform, account_id, status, retry_count, last_error, publish_result")
      .single();
    if (error) throw error;
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "api.reschedule", "scheduled_upload", req.params.id, { scheduled_at: req.body.scheduled_at });
    res.json(data);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/v1/uploads/:id — cancel a queued row. A row that is already
// published/failed cannot be cancelled from the API. A stale 'uploading'
// row (orphaned by a dead machine, same rule as the recovery) CAN be
// deleted — that is how stuck rows are cleared. A row still actively
// publishing is rejected with ROW_STILL_PUBLISHING.
app.delete("/api/v1/uploads/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await getOwnerId();
    const { data: current, error: fetchErr } = await owned(supabase
      .from("scheduled_uploads")
      .select("id, status, scheduled_at")
      .eq("id", req.params.id), ownerId)
      .single();
    if (fetchErr || !current) return res.status(404).json({ error: "Upload not found" });
    if (current.status === "uploading" && !isStaleUploadRow(current)) {
      return res.status(400).json({ error: "Row is still publishing — try again once it settles", code: "ROW_STILL_PUBLISHING" });
    }
    if (current.status !== "queued" && current.status !== "uploading") {
      return res.status(400).json({ error: `Cannot cancel a ${current.status} upload`, code: "ROW_NOT_QUEUED" });
    }
    const { error } = await owned(supabase.from("scheduled_uploads").delete().eq("id", req.params.id), ownerId);
    if (error) throw error;
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "api.delete_upload", "scheduled_upload", req.params.id, { platform: current.platform });
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- API Routes ---

// Health check — SATU-SATUNYA definisi /api/health.
// P0 (M3): trimmed to {"status":"ok"} only — no DB/quota/platform/env
// detail leaks to unauthenticated callers.
app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
});

// (P0, M3: GET /api/diagnostics DELETED — it leaked env presence and
// table status to unauthenticated callers. Do not re-add it.)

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
    redirect_uri: redirectUri,
    // P1 (H3): Google previously had no state at all. Single-use, verified
    // in the callback (cookie + server-side map).
    state: issueOAuthState(res, "google"),
  });

  res.json({ url });
});

// 2. Google OAuth Callback
app.get("/api/auth/google/callback", async (req, res) => {
  // Callback URLs carry single-use ?state=...&code=... — never let the
  // browser cache or replay them from history/bfcache.
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");
  console.log("OAuth Callback hit with query:", req.query);

  if (!oauth2Client || !supabase) {
    const msg = `System partially offline: Supabase=${!!supabase}, Google=${!!oauth2Client}`;
    console.error(msg);
    return res.status(503).send(msg);
  }

  const code = req.query.code as string;
  if (!code) {
    console.error("No code present in callback query");
    // Redirect back to Accounts with a toast instead of a dead plain-text
    // 400 page the user gets stuck on (no way back on phone Chrome).
    return res.redirect("/app/accounts?error=google_auth_failed&detail=no_code");
  }

  // P1 (H3): verify the single-use state BEFORE exchanging the code.
  // A mismatch means the callback was not started by this browser session
  // (login CSRF) — refuse before any token is created or stored.
  // Same dead-page rule as above: redirect with a toast, don't strand
  // the user on a bare 400 page.
  // "replay" = this exact callback URL was already consumed (reload /
  // stale tab / bfcache): the account is already linked and the code is
  // spent, so skip the exchange and report success instead of an error.
  const stateResult = await verifyOAuthState(req, res, "google");
  if (stateResult === "replay") {
    console.log("[OAuth] Google callback replay — account already connected, redirecting with success");
    return res.redirect("/app/accounts?success=youtube_connected");
  }
  if (stateResult !== "ok") {
    console.error("[OAuth] Google callback state mismatch — refusing login CSRF attempt");
    return res.redirect("/app/accounts?error=google_auth_failed&detail=state_mismatch");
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

    // DEF-09: store the live channel title, not the Google profile name —
    // account_name is the display name every surface reads, and the profile
    // name (e.g. "Sanha D") disagrees with the channel title ("Testingggg").
    let channelTitle: string | undefined;
    try {
      const yt = google.youtube({ version: "v3", auth: tempClient });
      const { data: chData } = await yt.channels.list({ part: ["snippet"], mine: true });
      channelTitle = chData.items?.[0]?.snippet?.title || undefined;
    } catch (e: any) {
      console.warn("[OAuth] Could not fetch YouTube channel title, using profile name:", e?.message || e);
    }
    const displayName = channelTitle || userInfo.name || userInfo.email || userInfo.id;

    if (!tokens.refresh_token) {
      console.warn("No refresh_token returned. This might happen if the user already granted consent. Ensure prompt=consent is used.");
    }

    // Store tokens in Supabase — P1 (C3): encrypted at rest (AES-256-GCM).
    // encryptTokenValue throws in production when TOKEN_ENCRYPTION_KEY is
    // missing, so a token is never silently stored in plaintext.
    console.log("Upserting into connected_accounts...");
    const { error } = await supabase.from("connected_accounts").upsert({
      platform: "youtube",
      user_id: await getOwnerId(),
      account_name: displayName,
      access_token: encryptTokenValue(tokens.access_token),
      refresh_token: encryptTokenValue(tokens.refresh_token), // May be undefined if already consented but prompt=consent should fix it
      expires_at: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null,
      status: "active",
      external_id: userInfo.id
    }, { onConflict: 'external_id' });

    if (error) {
      console.error("Supabase upsert error:", error);
      throw error;
    }

    console.log("OAuth Callback successful. Sending success script.");
    await logAudit({ userId: await getOwnerId(), ip: auditActor(req).ip }, "account.connect", "connected_account", null, { platform: "youtube", account_name: displayName });

    res.send(`
      <html>
        <head><meta http-equiv="refresh" content="2;url=/app/accounts" /></head>
        <body style="background: #020617; color: #f1f5f9; font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center;">
          <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); backdrop-filter: blur(10px); padding: 40px; border-radius: 32px; max-width: 400px; width: 80%;">
             <div style="background: rgba(16, 185, 129, 0.1); width: 64px; height: 64px; border-radius: 20px; display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; border: 1px solid rgba(16, 185, 129, 0.2);">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
             </div>
             <h1 style="font-size: 24px; font-weight: 900; margin: 0 0 8px; tracking: -0.02em;">Connected!</h1>
             <p style="color: #94a3b8; font-size: 14px; line-height: 1.5; margin-bottom: 32px;">Your YouTube account has been successfully linked to ClipForge AI.</p>
             <button onclick="window.location.href='/app/accounts'" style="background: #f1f5f9; color: #020617; border: none; padding: 14px 28px; border-radius: 12px; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em; cursor: pointer; width: 100%; transition: all 0.2s;">Return to Dashboard</button>
          </div>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', platform: 'youtube' }, '*');
              setTimeout(() => window.close(), 2000);
            } else {
              // Same-tab callback (phone Chrome): no opener to close into,
              // so auto-redirect back to Accounts — no manual tab closing.
              setTimeout(() => { window.location.href = '/app/accounts'; }, 2000);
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
               <button onclick="window.location.href='/app/accounts'" style="background: transparent; color: #94a3b8; border: none; padding: 12px; font-weight: 700; font-size: 12px; cursor: pointer;">Back to Accounts</button>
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

  const { data: account, error } = await owned(supabase
    .from("connected_accounts")
    .select("*")
    .eq("id", accountId), await getOwnerId())
    .single();

  if (error || !account) throw new Error("Account not found");

  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  // P1 (C3): tokens are stored encrypted — decrypt once here, in memory only.
  const { accessToken: decryptedAccessToken, refreshToken: decryptedRefreshToken } = decryptAccountTokens(account);
  client.setCredentials({
    access_token: decryptedAccessToken,
    refresh_token: decryptedRefreshToken,
    expiry_date: account.expires_at ? new Date(account.expires_at).getTime() : null,
  });

  // Auto-update Supabase if tokens refresh
  client.on("tokens", async (newTokens) => {
    const updates: any = {};
    if (newTokens.access_token) updates.access_token = encryptTokenValue(newTokens.access_token); // P1 (C3)
    if (newTokens.expiry_date) updates.expires_at = new Date(newTokens.expiry_date).toISOString();
    if (newTokens.refresh_token) updates.refresh_token = encryptTokenValue(newTokens.refresh_token); // P1 (C3)

    if (Object.keys(updates).length > 0) {
      await owned(supabase.from("connected_accounts").update(updates).eq("id", accountId), await getOwnerId());
    }
  });

  return google.youtube({ version: "v3", auth: client });
}

async function getAuthenticatedYoutubeAnalytics(accountId: string) {
    if (!supabase) throw new Error("Supabase is not initialized");

  const { data: account, error } = await owned(supabase
    .from("connected_accounts")
    .select("*")
    .eq("id", accountId), await getOwnerId())
    .single();

  if (error || !account) throw new Error("Account not found");

  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  // P1 (C3): tokens are stored encrypted — decrypt once here, in memory only.
  const { accessToken: decryptedAccessToken, refreshToken: decryptedRefreshToken } = decryptAccountTokens(account);
  client.setCredentials({
    access_token: decryptedAccessToken,
    refresh_token: decryptedRefreshToken,
    expiry_date: account.expires_at ? new Date(account.expires_at).getTime() : null,
  });

  return google.youtubeAnalytics({ version: "v2", auth: client });
}

// 2.5 YouTube Disconnect
app.delete("/api/youtube/disconnect/:id", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase not configured" });
    const { id } = req.params;
    try {
        const ownerId = await ownerIdForReq(req);
        const { error } = await owned(supabase.from("connected_accounts").delete().eq("id", id), ownerId);
        if (error) throw error;
        await logAudit(auditActor(req), "account.disconnect", "connected_account", id, { platform: "youtube" });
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

// Instagram direct login (Meta's "Instagram API with Instagram Login",
// Business Login for Instagram) uses a SEPARATE Instagram App ID +
// Secret, shown under Instagram > API setup with Instagram login >
// Business login settings in the Meta portal — the Facebook/Meta pair
// above is REJECTED at instagram.com/oauth/authorize. Set as Fly secrets
// INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET (the user copies them from the
// portal; there is no way to fetch them from code).
const INSTAGRAM_APP_ID = process.env.INSTAGRAM_APP_ID;
const INSTAGRAM_APP_SECRET = process.env.INSTAGRAM_APP_SECRET;

function trackQuota(cost: number) {
    estimatedQuotaUsedToday += cost;
    if (estimatedQuotaUsedToday > QUOTA_LIMIT_DAILY * 0.8) {
        console.warn(`[QUOTA] High quota usage detected: ${estimatedQuotaUsedToday}/${QUOTA_LIMIT_DAILY}`);
    }
    // P1 (L4): persist the counter so a Fly trial restart no longer resets
    // the guard to 0. Fire-and-forget, throttled to 1 write / 30s; a
    // missing quota_usage table only logs one warning and keeps the
    // in-memory counter working.
    void persistQuotaToDb();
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
        void persistQuotaToDb(true);
    }
}, 60000);

// P1 (L4): load today's persisted counter at boot and re-sync every
// 5 minutes (a second machine may have incremented it meanwhile).
void loadQuotaFromDb();
setInterval(() => void loadQuotaFromDb(), 5 * 60 * 1000).unref?.();

app.get("/api/youtube/quota-status", (req, res) => {
    res.json({
        estimatedUsed: estimatedQuotaUsedToday,
        limit: QUOTA_LIMIT_DAILY,
        safeMode: estimatedQuotaUsedToday > QUOTA_LIMIT_DAILY * 0.8,
        remaining: Math.max(0, QUOTA_LIMIT_DAILY - estimatedQuotaUsedToday),
        // P1 (L4): "database" once today's row has been read/written.
        source: quotaDbAvailable ? "database" : "memory",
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
        const { data: snap } = await owned(supabase
            .from("platform_analytics_snapshots")
            .select("data_status")
            .eq("account_id", req.params.id)
            .order("created_at", { ascending: false })
            .limit(1), await getOwnerId());
        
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
              const { data: accounts } = await owned(supabase.from('connected_accounts').select('id').eq('id', req.params.id), await getOwnerId());
              if (accounts?.length) {
                 await supabase.from('analytics_snapshots').upsert({
                    account_id: req.params.id,
                    user_id: await getOwnerId(),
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
app.post("/api/youtube/upload", strictLimiter, upload.single("video"), async (req, res) => {
  if (!supabase || !oauth2Client) {
    return res.status(503).json({ error: "System partially offline: Supabase or Google OAuth not configured" });
  }
  const { title, description, tags, visibility, accountId, contentId } = req.body;
  const ownerId = await getOwnerId();
  const videoFile = req.file;

  if (!videoFile) {
    return res.status(400).json({ error: "No video file provided" });
  }

  try {
    // 1. Get tokens for the account
    const { data: account, error: accError } = await owned(supabase
      .from("connected_accounts")
      .select("*")
      .eq("id", accountId), ownerId)
      .single();

    if (accError || !account) throw new Error("Account not found");

    // 2. Setup OAuth client with tokens
    const client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );

    // P1 (C3): tokens are stored encrypted — decrypt once here, in memory only.
    const { accessToken: decryptedAccessToken, refreshToken: decryptedRefreshToken } = decryptAccountTokens(account);
    client.setCredentials({
      access_token: decryptedAccessToken,
      refresh_token: decryptedRefreshToken,
      expiry_date: account.expires_at ? new Date(account.expires_at).getTime() : null
    });

    // 3. Handle token refresh if needed
    client.on("tokens", async (newTokens) => {
      const updates: any = {};
      if (newTokens.access_token) updates.access_token = encryptTokenValue(newTokens.access_token); // P1 (C3)
      if (newTokens.expiry_date) updates.expires_at = new Date(newTokens.expiry_date).toISOString();
      if (newTokens.refresh_token) updates.refresh_token = encryptTokenValue(newTokens.refresh_token); // P1 (C3)

      if (Object.keys(updates).length > 0) {
        await owned(supabase.from("connected_accounts").update(updates).eq("id", accountId), ownerId);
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
      user_id: ownerId,
      platform: "youtube",
      status: "posted",
      message: "Successfully uploaded to YouTube Shorts",
      uploaded_video_url: `https://youtube.com/shorts/${response.data.id}`,
      uploaded_video_id: response.data.id
    });

    // 6. Update content status
    await owned(supabase.from("contents").update({ status: "posted" }).eq("id", contentId), ownerId);

    // Cleanup
    fs.unlinkSync(videoFile.path);

    res.json({ success: true, videoId: response.data.id });
  } catch (error: any) {
    console.error("YouTube Upload Error:", error);
    
    // Log failure
    await supabase.from("upload_logs").insert({
      content_id: contentId,
      user_id: ownerId,
      platform: "youtube",
      status: "failed",
      message: error.message || "Unknown upload error"
    });

    await owned(supabase.from("contents").update({ status: "failed" }).eq("id", contentId), ownerId);

    if (videoFile) fs.unlinkSync(videoFile.path);
    res.status(500).json({ error: error.message });
  }
});

// 4. Manual Scheduler Trigger
app.post("/api/scheduler/run", strictLimiter, async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Supabase not initialized" });

  try {
    const ownerId = await ownerIdForReq(req);
    console.log("Scheduler triggered manually...");
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const time = now.toTimeString().split(' ')[0].substring(0, 5);

    // Find scheduled content that should be posted
    const { data: pending, error } = await owned(supabase
      .from("contents")
      .select("*")
      .eq("status", "scheduled")
      .lte("schedule_date", today), ownerId);

    if (error) throw error;

    const toProcess = (pending || []).filter((item: any) => {
      if (item.schedule_date < today) return true;
      return item.schedule_time <= time;
    });

    console.log(`Found ${toProcess.length} contents to process`);

    for (const content of toProcess) {
      // Find the YouTube account for this content (e.g. first one for now or a mapping if implemented)
      const { data: accounts } = await owned(supabase.from("connected_accounts").select("*").eq("platform", "youtube").eq("status", "active"), ownerId);
      const account = accounts?.[0];

      if (!account) {
        console.warn(`No active YouTube account found to process content ${content.id}`);
        continue;
      }

      console.log(`Processing content: ${content.title} for account: ${account.account_name}`);

      try {
        await owned(supabase.from("contents").update({ status: "processing" }).eq("id", content.id), ownerId);
        
        // This is a simplified version of the upload logic inside the scheduler. 
        // In a real production app, you might want to handle this as a separate worker task.
        // For this demo, we'll simulate the upload or try to call the upload logic if we had a video file path.
        // Since we don't have the "real" file path yet in a simple scheduler, we log a warning.
        
        await supabase.from("upload_logs").insert({
          content_id: content.id,
          user_id: ownerId,
          platform: "youtube",
          status: "failed",
          message: "Auto-scheduler requires the video file to be stored. Please use manual upload for now or integrate with a storage bucket."
        });

        await owned(supabase.from("contents").update({ status: "failed" }).eq("id", content.id), ownerId);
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
    // P1 (H3): crypto-random single-use state (was Math.random, never verified).
    const csrfState = issueOAuthState(res, "tiktok");
    let url = "https://www.tiktok.com/v2/auth/authorize/";
    url += `?client_key=${TIKTOK_CLIENT_KEY}`;
    // 'video.publish' is required for the Direct Post flow used by
    // publishToTikTok() — it lets the post land directly on the creator's
    // profile instead of in the TikTok Inbox / drafts. Existing tokens that
    // were issued before this change won't have it; the publish path detects
    // that and asks the operator to reconnect.
    // Analytics (2026-12-04): user.info.stats (follower/following/likes/
    // video counts) + video.list (per-video views + Top videos) were added
    // for the channel-analytics page. Tokens issued before that lack them;
    // the analytics endpoints detect the gap and ask for a reconnect.
    url += "&scope=user.info.basic,user.info.stats,video.upload,video.publish,video.list";
    url += "&response_type=code";
    url += `&redirect_uri=${encodeURIComponent(TIKTOK_REDIRECT_URI || "")}`;
    url += `&state=${csrfState}`;
    // TikTok Login Kit (official docs, login-kit-web): `disable_auto_auth`
    // — 0 skips the authorization page for a valid session, 1 always
    // shows it. Unset, TikTok silently reuses the account already logged
    // in to TikTok in this browser, so the user never gets to pick another
    // account. Force the page so they can switch accounts on TikTok.
    // (There is NO documented select-account / prompt parameter.)
    url += `&disable_auto_auth=1`;

    res.redirect(url);
});

app.get("/api/auth/tiktok/callback", async (req, res) => {
    // Callback URLs carry single-use ?state=...&code=... — never let the
    // browser cache or replay them from history/bfcache.
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.set("Pragma", "no-cache");
    const { code, state } = req.query;

    if (!code) {
        return res.redirect("/app/accounts?error=tiktok_auth_failed");
    }

    // P1 (H3): verify the single-use state BEFORE exchanging the code.
    // "replay" = this callback URL was already consumed (reload / stale
    // tab): the account is already linked and the code is spent, so skip
    // the exchange and report success instead of an error.
    const stateResult = await verifyOAuthState(req, res, "tiktok");
    if (stateResult === "replay") {
        console.log("[OAuth] TikTok callback replay — account already connected, redirecting with success");
        return res.redirect("/app/accounts?success=tiktok_connected");
    }
    if (stateResult !== "ok") {
        console.error("[OAuth] TikTok callback state mismatch — refusing login CSRF attempt");
        return res.redirect("/app/accounts?error=tiktok_auth_failed&detail=state_mismatch");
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
        const cleanupNullToken = await owned(supabase
            .from("connected_accounts")
            .delete()
            .eq("platform", "tiktok")
            .is("access_token", null), await getOwnerId());
        console.log("TikTok cleanup (null access_token) result:", cleanupNullToken);

        const cleanupPlaceholder = await owned(supabase
            .from("connected_accounts")
            .delete()
            .eq("platform", "tiktok")
            .eq("account_name", "@creator_tiktok"), await getOwnerId());
        console.log("TikTok cleanup (@creator_tiktok) result:", cleanupPlaceholder);

        const upsertResult = await supabase.from("connected_accounts").upsert({
            platform: "tiktok",
            user_id: await getOwnerId(),
            account_name: user.display_name || "TikTok Account",
            // P1 (C3): encrypted at rest (AES-256-GCM).
            access_token: encryptTokenValue(tokenData.access_token),
            refresh_token: encryptTokenValue(tokenData.refresh_token || null),
            expires_at: new Date(Date.now() + tokenData.expires_in * 1000).toISOString(),
            status: "active",
            external_id: user.open_id
        }, { onConflict: "external_id" });

        if (upsertResult.error) {
            console.error("TikTok Supabase save failed:", upsertResult.error);
            return res.redirect("/app/accounts?error=tiktok_save_failed");
        }
        console.log("TikTok Supabase upsert result:", upsertResult);

        await logAudit({ userId: await getOwnerId(), ip: auditActor(req).ip }, "account.connect", "connected_account", null, { platform: "tiktok", account_name: user.display_name || "TikTok Account" });
        res.redirect("/app/accounts?success=tiktok_connected");
    } catch (e) {
        console.error("TikTok Auth Error:", e);
        res.redirect("/app/accounts?error=tiktok_exception");
    }
});

// --- Instagram/Meta Auth Endpoints ---

// --- Instagram account-selection stash: Supabase-backed (primary) ------
// Same pattern as fb_page_selections (PR #40): the legacy Instagram
// callback can now return MORE than one Instagram account linked to the
// user's Pages. Instead of auto-picking the first one, the callback
// stashes the candidates under a short-lived selection token and the
// Accounts page shows a picker. The DB table `ig_account_selections` is
// the primary store (see supabase-ig-selections.sql); the Map is kept
// ONLY as a fallback when the DB call fails — never as the primary.
// Payload holds short-lived Page access tokens (10-min TTL, single-use,
// deleted on consume) — the same tokens that end up in
// connected_accounts; the table has RLS with no policies (service-role
// only) and is never exposed to the frontend.
interface IgCandidate {
    igAccountId: string;
    linkedPageId: string;
    pageName: string;
    discoveryField: string;
    pageAccessToken: string;
    username: string | null;
    profilePic: string | null;
}

interface PendingInstagramAccount {
    id: string;
    username: string;
    profilePictureUrl?: string | null;
    pageId: string;
    pageName: string;
    access_token?: string;
}

interface PendingInstagramSelection {
    userAccessToken: string;
    /** Display name of the Facebook login that owns the Pages (or ""). */
    userName?: string;
    accounts: PendingInstagramAccount[];
    expiresAt: number;
}

const pendingInstagramSelections = new Map<string, PendingInstagramSelection>();
const IG_SELECTION_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Periodically purge expired entries so the map can't grow unbounded if a
// user starts an OAuth flow and never finishes it.
setInterval(() => {
    const now = Date.now();
    for (const [token, entry] of pendingInstagramSelections.entries()) {
        if (entry.expiresAt < now) pendingInstagramSelections.delete(token);
    }
}, 60_000).unref?.();

function generateInstagramSelectionToken(): string {
    // P1 (L3): crypto-random token. Still single-use + 10-minute TTL.
    return crypto.randomBytes(24).toString("hex");
}

async function stashInstagramSelection(
    token: string,
    entry: PendingInstagramSelection
): Promise<void> {
    // Map copy first so a DB failure below still leaves a usable fallback.
    pendingInstagramSelections.set(token, entry);
    if (!supabase) return;
    try {
        const { error } = await supabase.from("ig_account_selections").insert({
            selection_token: token,
            payload: {
                userAccessToken: entry.userAccessToken,
                userName: entry.userName || "",
                accounts: entry.accounts,
            },
            user_name: entry.userName || null,
            expires_at: new Date(entry.expiresAt).toISOString(),
        });
        if (error) {
            console.error(
                "[Instagram] ig_account_selections insert failed, in-memory fallback active:",
                error.message
            );
            return;
        }
        // DB write succeeded — the DB is now the source of truth; drop
        // the map copy so a stale fallback can't shadow it.
        pendingInstagramSelections.delete(token);
    } catch (e: any) {
        console.error(
            "[Instagram] ig_account_selections insert failed, in-memory fallback active:",
            e?.message || e
        );
    }
}

// Best-effort delete of a stashed selection (DB row + map copy).
async function deleteInstagramSelection(token: string): Promise<void> {
    pendingInstagramSelections.delete(token);
    if (!supabase) return;
    try {
        const { error } = await supabase
            .from("ig_account_selections")
            .delete()
            .eq("selection_token", token);
        if (error) {
            console.error("[Instagram] ig_account_selections delete failed:", error.message);
        }
    } catch (e: any) {
        console.error("[Instagram] ig_account_selections delete failed:", e?.message || e);
    }
}

// Reads a stashed selection. Returns { entry, expired }: entry is null
// when not found OR expired; `expired` tells the caller which status to
// use (404 not-found vs 410 expired) so the modal keeps its distinction.
async function getInstagramSelection(
    token: string
): Promise<{ entry: PendingInstagramSelection | null; expired: boolean }> {
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from("ig_account_selections")
                .select("payload, user_name, expires_at")
                .eq("selection_token", token)
                .maybeSingle();
            if (error) {
                console.error(
                    "[Instagram] ig_account_selections lookup failed, trying in-memory fallback:",
                    error.message
                );
            } else if (data) {
                const expiresAt = new Date(data.expires_at).getTime();
                if (expiresAt < Date.now()) {
                    void deleteInstagramSelection(token);
                    return { entry: null, expired: true };
                }
                const p: any = data.payload || {};
                return {
                    entry: {
                        userAccessToken: typeof p.userAccessToken === "string" ? p.userAccessToken : "",
                        userName: typeof p.userName === "string" && p.userName
                            ? p.userName
                            : (typeof data.user_name === "string" ? data.user_name : ""),
                        accounts: Array.isArray(p.accounts) ? p.accounts : [],
                        expiresAt,
                    },
                    expired: false,
                };
            }
            // No DB row: fall through to the map (covers selections stashed
            // while the DB write failed, or before the SQL was run).
        } catch (e: any) {
            console.error(
                "[Instagram] ig_account_selections lookup failed, trying in-memory fallback:",
                e?.message || e
            );
        }
    }
    const entry = pendingInstagramSelections.get(token) || null;
    if (!entry) return { entry: null, expired: false };
    if (entry.expiresAt < Date.now()) {
        pendingInstagramSelections.delete(token);
        return { entry: null, expired: true };
    }
    return { entry, expired: false };
}

/**
 * Persist a legacy Instagram connected_accounts row. Used by both the
 * single-account branch of the OAuth callback AND the user-selected
 * branch via /finalize, so the persistence shape stays in lockstep
 * across both paths.
 */
async function saveInstagramAccount(
    igAccountId: string,
    igUsername: string,
    igProfilePic: string | null,
    accessToken: string,
    expiresIn: number
): Promise<{ igAccountId: string; igUsername: string }> {
    if (!supabase) throw new Error("Supabase is not initialized");

    // Clean up any placeholder rows
    await owned(supabase
        .from("connected_accounts")
        .delete()
        .eq("platform", "instagram")
        .is("access_token", null), await getOwnerId());

    // Use only columns that exist in connected_accounts (matching YouTube/TikTok schema):
    // platform, account_name, access_token, refresh_token, expires_at, status, external_id
    const upsertPayload = {
        platform: "instagram",
        user_id: await getOwnerId(),
        account_name: `@${igUsername}`,
        access_token: encryptTokenValue(accessToken), // P1 (C3): encrypted at rest (AES-256-GCM)
        refresh_token: null,
        expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
        status: "active",
        external_id: igAccountId,
    };

    const upsertResult = await supabase
        .from("connected_accounts")
        .upsert(upsertPayload, { onConflict: "external_id" });

    if (upsertResult.error) {
        throw new Error(`Supabase upsert failed: ${upsertResult.error.message}`);
    }

    await logAudit({ userId: await getOwnerId(), ip: null }, "account.connect", "connected_account", null, { platform: "instagram", account_name: `@${igUsername}` });
    return { igAccountId, igUsername };
}

app.get("/api/auth/instagram", (req, res) => {
    if (!META_APP_ID || !INSTAGRAM_REDIRECT_URI) {
        console.error("[Instagram] OAuth not configured: META_APP_ID or INSTAGRAM_REDIRECT_URI missing");
        return res.redirect("/app/accounts?error=instagram_not_configured");
    }

    // Instagram OAuth uses the Facebook/Meta authorization dialog
    // Required scopes for Instagram Reels: instagram_basic, instagram_content_publish, pages_show_list
    // instagram_manage_insights (total views) was added in v1.4.0, removed
    // in hotfix v1.4.1 (Meta hard-errored the dialog: permission not on
    // the app), re-added in v1.4.2 after the user added it in the portal
    // (09:12 WIB) — but the dialog STILL rejected it (screenshot 10:09
    // WIB). Root cause: the permission was added under the wrong variant —
    // the portal's "Manage content on Instagram" use case is the
    // Instagram-Login one (instagram_business_manage_insights), while this
    // Facebook-Login path needs the plain instagram_manage_insights under
    // the "Instagram API with Facebook Login" use case. The user added
    // that exact permission there 2026-12-04 11:19 WIB (variant confirmed
    // 11:25 WIB), so the scope is restored in v1.5.1.
    const scopes = "instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement,instagram_manage_insights";
    // P1 (H3): crypto-random single-use state (was Math.random, never verified).
    const state = issueOAuthState(res, "instagram");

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
    // Callback URLs carry single-use ?state=...&code=... — never let the
    // browser cache or replay them from history/bfcache.
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.set("Pragma", "no-cache");
    const { code, error: oauthError, error_description } = req.query;

    if (oauthError || !code) {
        console.error("[Instagram] OAuth denied or no code:", oauthError, error_description);
        return res.redirect(`/app/accounts?error=instagram_auth_denied&detail=${encodeURIComponent(String(error_description || oauthError || 'unknown'))}`);
    }

    // P1 (H3): verify the single-use state BEFORE exchanging the code.
    // "replay" = this callback URL was already consumed (reload / stale
    // tab): the account is already linked and the code is spent, so skip
    // the exchange and report success instead of an error.
    const stateResult = await verifyOAuthState(req, res, "instagram");
    if (stateResult === "replay") {
        console.log("[OAuth] Instagram callback replay — account already connected, redirecting with success");
        return res.redirect("/app/accounts?success=instagram_connected");
    }
    if (stateResult !== "ok") {
        console.error("[OAuth] Instagram callback state mismatch — refusing login CSRF attempt");
        return res.redirect("/app/accounts?error=instagram_auth_denied&detail=state_mismatch");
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
        // Candidates collected across ALL Pages (v1.5.0, #7): the old code
        // took the FIRST Instagram account it found and stopped, so a
        // Meta login with several IG accounts silently connected the
        // wrong one. Now every linked IG account is collected; one
        // candidate connects directly, several go to the account picker.
        const candidates: IgCandidate[] = [];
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
                    candidates.push({
                        igAccountId: igData.instagram_business_account.id,
                        linkedPageId: page.id,
                        pageName: page.name || page.id,
                        discoveryField: 'instagram_business_account',
                        pageAccessToken: pageToken,
                        username: null,
                        profilePic: null,
                    });
                    console.log(`[Instagram] Found IG account via instagram_business_account: ${igData.instagram_business_account.id} on page ${page.name}`);
                } else if (igData.connected_instagram_account?.id) {
                    // Fallback: check connected_instagram_account
                    candidates.push({
                        igAccountId: igData.connected_instagram_account.id,
                        linkedPageId: page.id,
                        pageName: page.name || page.id,
                        discoveryField: 'connected_instagram_account',
                        pageAccessToken: pageToken,
                        username: null,
                        profilePic: null,
                    });
                    console.log(`[Instagram] Found IG account via connected_instagram_account: ${igData.connected_instagram_account.id} on page ${page.name}`);
                }
            } catch (pageErr: any) {
                const errMsg = `Page "${page.name}": fetch error - ${pageErr.message || 'unknown'}`;
                graphApiErrors.push(errMsg);
                console.error(`[Instagram] Error fetching IG account for page ${page.name}:`, pageErr.message);
                continue;
            }
        }

        if (candidates.length === 0) {
            const pageCount = pagesData.data.length;
            const pageNamesList = checkedPageNames.join(', ');
            const errorSummary = graphApiErrors.length > 0
                ? ` Graph API errors: ${graphApiErrors.join('; ')}`
                : '';
            const detailMessage = `Facebook Pages found (${pageCount}): ${pageNamesList}, but no instagram_business_account or connected_instagram_account was returned by Meta Graph API.${errorSummary}`;
            console.error(`[Instagram] ${detailMessage}`);
            return res.redirect("/app/accounts?error=instagram_no_business_account&detail=" + encodeURIComponent(detailMessage));
        }

        console.log(`[Instagram] Discovery complete: ${candidates.length} IG account(s) found on ${pagesData.data.length} Page(s)`);

        // 5. Fetch each candidate's profile info (username, profile pic)
        //    for the picker display. Best-effort per account — a failed
        //    lookup leaves the fallback values, never blocks the connect.
        console.log("[Instagram] Fetching Instagram account info for", candidates.length, "candidate(s)...");
        for (const c of candidates) {
            try {
                const igInfoRes = await fetch(
                    `https://graph.facebook.com/v23.0/${c.igAccountId}?fields=id,username,name,profile_picture_url&access_token=${c.pageAccessToken}`,
                    { method: "GET" }
                );
                const igInfo: any = await igInfoRes.json();
                if (igInfo.error) {
                    console.warn(`[Instagram] Profile fetch for ${c.igAccountId} returned error (non-fatal):`, igInfo.error.message || JSON.stringify(igInfo.error));
                } else {
                    c.username = igInfo.username || igInfo.name || null;
                    c.profilePic = igInfo.profile_picture_url || null;
                }
            } catch (profileErr: any) {
                console.warn(`[Instagram] Profile fetch for ${c.igAccountId} failed (non-fatal):`, profileErr.message || 'unknown');
            }
        }
        for (const c of candidates) {
            if (!c.username) c.username = "Instagram Account";
        }

        // 6a. Single candidate: connect directly (preserves the old UX —
        //     users with one IG account never see a picker).
        if (candidates.length === 1) {
            const c = candidates[0];
            if (!supabase) {
                console.error("[Instagram] Supabase not initialized, cannot save account");
                return res.redirect("/app/accounts?error=instagram_save_failed");
            }
            try {
                const saved = await saveInstagramAccount(c.igAccountId, c.username || "Instagram Account", c.profilePic, c.pageAccessToken, expiresIn);
                console.log(`[Instagram] Account saved successfully: @${saved.igUsername} [auto=true]`);
                return res.redirect("/app/accounts?success=instagram_connected");
            } catch (saveErr: any) {
                console.error("[Instagram] Supabase upsert failed:", saveErr?.message || saveErr);
                return res.redirect("/app/accounts?error=instagram_save_failed&detail=" + encodeURIComponent(saveErr?.message || 'Save failed'));
            }
        }

        // 6b. Several candidates: stash them under a short-lived selection
        //     token and let the user pick — same pattern as the Facebook
        //     Page picker. Page access tokens stay server-side; the
        //     frontend only ever sees id/username/picture/Page name.
        let fbUserName = "";
        try {
            const meRes = await fetch(`https://graph.facebook.com/v23.0/me?fields=name&access_token=${accessToken}`);
            const meData: any = await meRes.json();
            if (typeof meData?.name === "string" && meData.name) fbUserName = meData.name;
        } catch { /* name is display-only; the picker works without it */ }
        const selectionToken = generateInstagramSelectionToken();
        await stashInstagramSelection(selectionToken, {
            userAccessToken: accessToken,
            userName: fbUserName,
            accounts: candidates.map((c) => ({
                id: c.igAccountId,
                username: c.username || "Instagram Account",
                profilePictureUrl: c.profilePic || null,
                pageId: c.linkedPageId,
                pageName: c.pageName,
                access_token: c.pageAccessToken,
            })),
            expiresAt: Date.now() + IG_SELECTION_TTL_MS,
        });
        console.log(
            `[Instagram] ${candidates.length} IG accounts found — awaiting user selection. ` +
            `tokenPrefix=${selectionToken.slice(0, 6)}... ttlMinutes=${IG_SELECTION_TTL_MS / 60_000}`
        );
        return res.redirect(
            `/app/accounts?instagram_select_account=${selectionToken}`
        );
    } catch (e: any) {
        console.error("[Instagram] Auth Error:", e);
        res.redirect(`/app/accounts?error=instagram_exception&detail=${encodeURIComponent(e.message || 'Unknown error')}`);
    }
});

// --- Instagram account selection: pending + finalize (v1.5.0, #7) --------
// Mirrors the Facebook Page picker endpoints below. The pending endpoint
// returns ONLY the display fields (id, username, profile picture, Page
// name) — the Page access tokens never leave the server.

// GET /api/auth/instagram/pending/:token — the Accounts page fetches the
// candidate list to render the picker modal. Requires an auth session
// (the picker UI lives on /app/accounts, and the modal is mounted only
// when ?instagram_select_account=<token> is present). 404 when the token
// is unknown (already consumed / invalid), 410 when expired.
app.get("/api/auth/instagram/pending/:token", async (req: any, res) => {
    const token = req.params.token || "";
    if (!token || token.length < 10) return res.status(404).json({ error: "Selection not found" });
    const { entry, expired } = await getInstagramSelection(token);
    if (!entry) return res.status(expired ? 410 : 404).json({ error: expired ? "Selection expired" : "Selection not found" });
    return res.json({
        accounts: entry.accounts.map((a) => ({
            id: a.id,
            username: a.username,
            profilePictureUrl: a.profilePictureUrl || null,
            pageId: a.pageId,
            pageName: a.pageName,
        })),
        userName: entry.userName || "",
    });
});

// POST /api/auth/instagram/finalize — the picker posts the chosen
// account id; the server consumes the selection (single-use) and saves
// the account via the same saveInstagramAccount helper the callback
// uses for the single-account path. Returns the saved account's
// external_id + account name.
app.post("/api/auth/instagram/finalize", async (req: any, res) => {
    const body: any = req.body || {};
    const token = typeof body.token === "string" ? body.token : "";
    const accountId = typeof body.accountId === "string" ? body.accountId : "";
    if (!token || !accountId) return res.status(400).json({ error: "Missing token or accountId" });
    const { entry, expired } = await getInstagramSelection(token);
    if (!entry) return res.status(expired ? 410 : 404).json({ error: expired ? "Selection expired" : "Selection not found" });
    const chosen = entry.accounts.find((a) => a.id === accountId);
    if (!chosen) return res.status(400).json({ error: "Account not in this selection" });
    if (!chosen.access_token) return res.status(400).json({ error: "No page token available for this account" });
    if (!supabase) return res.status(503).json({ error: "Storage offline" });
    try {
        const saved = await saveInstagramAccount(
            chosen.id,
            chosen.username || "Instagram Account",
            chosen.profilePictureUrl || null,
            chosen.access_token,
            60 * 24 * 60 * 60 // 60-day long-lived token (matches the callback exchange)
        );
        await deleteInstagramSelection(token);
        return res.json({
            success: true,
            accountId: saved.igAccountId,
            accountName: `@${saved.igUsername}`,
        });
    } catch (e: any) {
        console.error("[Instagram] finalize failed:", e?.message || e);
        return res.status(500).json({ error: "Failed to connect the selected account" });
    }
});

// --- Instagram Direct Login (Business Login for Instagram) -------------
// Meta's "Instagram API with Instagram Login": the user signs in with
// Instagram credentials — NO Facebook Page required. Only Business /
// Creator accounts can use it (personal accounts are rejected in the
// callback below). Endpoints verified against Meta's docs + 2026 guides:
//   authorize  https://www.instagram.com/oauth/authorize
//   code swap  POST https://api.instagram.com/oauth/access_token
//              (form-encoded; returns a 1h token + user_id)
//   long-lived GET https://graph.instagram.com/access_token
//              ?grant_type=ig_exchange_token (60 days)
//   profile    GET https://graph.instagram.com/me
//              ?fields=id,username,account_type
//   refresh    GET https://graph.instagram.com/refresh_access_token
//              ?grant_type=ig_refresh_token
// The credentials are the SEPARATE Instagram App ID/Secret (see the
// INSTAGRAM_APP_ID const above) — NOT the Facebook/Meta pair.
// The redirect URI below must ALSO be added in the Meta portal
// (developers.facebook.com → app ClipForgeAi → Instagram → API setup
// with Instagram login → Business login settings → OAuth redirect URIs)
// by the user; the code cannot register it. Until that is done the flow
// cannot be tested live.

// Redirect URI for the direct flow, built from APP_URL or the request
// host — same pattern as the Google/TikTok/FB callbacks.
function instagramDirectRedirectUri(req: any): string {
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const host = req.get("host");
    const origin = process.env.APP_URL || `${protocol}://${host}`;
    return `${origin}/api/auth/instagram-direct/callback`;
}

app.get("/api/auth/instagram-direct", (req, res) => {
    if (!INSTAGRAM_APP_ID) {
        console.error("[InstagramDirect] OAuth not configured: INSTAGRAM_APP_ID missing (Fly secret, from Instagram > API setup with Instagram login)");
        return res.redirect("/app/accounts?error=instagram_direct_not_configured");
    }

    // Scopes for the Instagram API with Instagram Login (comma-separated).
    // Analytics (2026-12-04): instagram_business_manage_insights added
    // for total views (per-media insights). Tokens issued before that lack
    // it; the analytics endpoints detect the gap and ask for a reconnect.
    const scopes = "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights";
    // enable_fb_login=0 forces the pure Instagram consent screen — no
    // Facebook-login fallback that would silently route to the Page flow.
    const state = issueOAuthState(res, "instagram-direct");

    const authUrl = `https://www.instagram.com/oauth/authorize`
        + `?client_id=${INSTAGRAM_APP_ID}`
        + `&redirect_uri=${encodeURIComponent(instagramDirectRedirectUri(req))}`
        + `&response_type=code`
        + `&scope=${encodeURIComponent(scopes)}`
        + `&enable_fb_login=0`
        + `&state=${state}`;

    console.log("[InstagramDirect] Redirecting to Instagram Login:", authUrl);
    res.redirect(authUrl);
});

app.get("/api/auth/instagram-direct/callback", async (req, res) => {
    // Callback URLs carry single-use ?state=...&code=... — never let the
    // browser cache or replay them from history/bfcache.
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.set("Pragma", "no-cache");
    const { code, error: oauthError, error_description } = req.query;

    if (oauthError || !code) {
        console.error("[InstagramDirect] OAuth denied or no code:", oauthError, error_description);
        return res.redirect(`/app/accounts?error=instagram_auth_denied&detail=${encodeURIComponent(String(error_description || oauthError || 'unknown'))}`);
    }

    // P1 (H3): verify the single-use state BEFORE exchanging the code.
    // "replay" = this callback URL was already consumed (reload / stale
    // tab): the account is already linked and the code is spent, so skip
    // the exchange and report success instead of an error.
    const stateResult = await verifyOAuthState(req, res, "instagram-direct");
    if (stateResult === "replay") {
        console.log("[OAuth] Instagram direct callback replay — account already connected, redirecting with success");
        return res.redirect("/app/accounts?success=instagram_connected");
    }
    if (stateResult !== "ok") {
        console.error("[OAuth] Instagram direct callback state mismatch — refusing login CSRF attempt");
        return res.redirect("/app/accounts?error=instagram_auth_denied&detail=state_mismatch");
    }

    if (!INSTAGRAM_APP_ID || !INSTAGRAM_APP_SECRET) {
        console.error("[InstagramDirect] Missing env vars for token exchange");
        return res.redirect("/app/accounts?error=instagram_direct_not_configured");
    }

    const redirectUri = instagramDirectRedirectUri(req);

    try {
        // 1. Exchange code for a short-lived (1h) Instagram User token.
        console.log("[InstagramDirect] Exchanging code for access token...");
        const tokenRes = await fetch(
            "https://api.instagram.com/oauth/access_token",
            {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: INSTAGRAM_APP_ID,
                    client_secret: INSTAGRAM_APP_SECRET,
                    grant_type: "authorization_code",
                    redirect_uri: redirectUri,
                    code: String(code),
                }),
            }
        );
        const tokenData: any = await tokenRes.json();

        if (tokenData.error || !tokenData.access_token) {
            console.error("[InstagramDirect] Token exchange failed:", tokenData.error || tokenData);
            return res.redirect(`/app/accounts?error=instagram_token_failed&detail=${encodeURIComponent(tokenData.error?.message || 'Token exchange failed')}`);
        }

        const shortLivedToken = tokenData.access_token;
        console.log("[InstagramDirect] Short-lived token obtained successfully");

        // 2. Exchange for a long-lived token (60 days).
        console.log("[InstagramDirect] Exchanging for long-lived token...");
        const longLivedRes = await fetch(
            `https://graph.instagram.com/access_token`
            + `?grant_type=ig_exchange_token`
            + `&client_secret=${INSTAGRAM_APP_SECRET}`
            + `&access_token=${shortLivedToken}`,
            { method: "GET" }
        );
        const longLivedData: any = await longLivedRes.json();

        let accessToken = shortLivedToken;
        let expiresIn = 3600; // default 1 hour for short-lived
        if (longLivedData.access_token) {
            accessToken = longLivedData.access_token;
            expiresIn = longLivedData.expires_in || 5184000; // 60 days default
            console.log("[InstagramDirect] Long-lived token obtained, expires in", expiresIn, "seconds");
        } else {
            console.warn("[InstagramDirect] Long-lived token exchange failed, using short-lived token:", longLivedData.error);
        }

        // 3. Fetch the IG user. /me returns the IG-scoped id — persist
        //    THAT as external_id: the Content Publishing API expects the
        //    /me id, not the user_id from the token exchange.
        console.log("[InstagramDirect] Fetching Instagram profile...");
        const meRes = await fetch(
            `https://graph.instagram.com/me?fields=id,username,account_type&access_token=${accessToken}`,
            { method: "GET" }
        );
        const meData: any = await meRes.json();

        if (meData.error || !meData.id) {
            console.error("[InstagramDirect] Profile fetch failed:", meData.error || meData);
            return res.redirect(`/app/accounts?error=instagram_token_failed&detail=${encodeURIComponent(meData.error?.message || 'Could not read Instagram profile')}`);
        }

        // Personal accounts have no API publishing access — the API only
        // serves Business/Creator accounts. Reject with a message that
        // tells the user how to fix it (switch in the IG app, free).
        // Only an explicit PERSONAL rejects: if Meta ever stops sending
        // the field, a granted token already implies a professional
        // account (personal accounts cannot grant these scopes).
        const accountType = String(meData.account_type || "").trim().toUpperCase();
        if (accountType === "PERSONAL") {
            console.error("[InstagramDirect] Personal Instagram account rejected:", meData.username);
            return res.redirect("/app/accounts?error=instagram_personal_account&detail=" + encodeURIComponent("This Instagram account is Personal. Switch it to a Business or Creator account in the Instagram app (Settings → Account type and tools → Switch to professional account, free), then connect again."));
        }

        const igUsername = meData.username || "Instagram Account";
        console.log(`[InstagramDirect] Account: @${igUsername} (type ${accountType || 'unknown'})`);

        // 4. Save to Supabase — same row shape as the Facebook-Page path,
        //    plus payload.auth_method so publish/refresh know this row
        //    came from Instagram Login (graph.instagram.com) instead of
        //    a Facebook Page (graph.facebook.com). payload is JSONB and
        //    already exists on connected_accounts — no migration needed.
        //    onConflict external_id: reconnecting the same IG account via
        //    direct login updates its existing row (migrates it to the
        //    direct host) instead of duplicating it.
        if (!supabase) {
            console.error("[InstagramDirect] Supabase not initialized, cannot save account");
            return res.redirect("/app/accounts?error=instagram_save_failed");
        }

        // Clean up any placeholder rows
        await owned(supabase
            .from("connected_accounts")
            .delete()
            .eq("platform", "instagram")
            .is("access_token", null), await getOwnerId());

        const upsertPayload = {
            platform: "instagram",
            user_id: await getOwnerId(),
            account_name: `@${igUsername}`,
            access_token: encryptTokenValue(accessToken), // P1 (C3): encrypted at rest (AES-256-GCM)
            refresh_token: encryptTokenValue(null), // IG long-lived tokens refresh via endpoint, no refresh_token
            expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
            status: "active",
            external_id: String(meData.id),
            payload: { auth_method: "instagram_direct" },
        };

        const upsertResult = await supabase
            .from("connected_accounts")
            .upsert(upsertPayload, { onConflict: "external_id" });

        if (upsertResult.error) {
            console.error("[InstagramDirect] Supabase upsert failed:");
            console.error("[InstagramDirect]   message:", upsertResult.error.message);
            console.error("[InstagramDirect]   code:", upsertResult.error.code || 'none');
            console.error("[InstagramDirect]   details:", upsertResult.error.details || 'none');
            console.error("[InstagramDirect]   hint:", upsertResult.error.hint || 'none');
            return res.redirect("/app/accounts?error=instagram_save_failed&detail=" + encodeURIComponent(upsertResult.error.message));
        }

        console.log("[InstagramDirect] Account saved successfully");
        await logAudit({ userId: await getOwnerId(), ip: auditActor(req).ip }, "account.connect", "connected_account", null, { platform: "instagram", account_name: `@${igUsername}`, auth_method: "instagram_direct" });
        res.redirect("/app/accounts?success=instagram_connected");
    } catch (e: any) {
        console.error("[InstagramDirect] Auth Error:", e);
        res.redirect(`/app/accounts?error=instagram_exception&detail=${encodeURIComponent(e.message || 'Unknown error')}`);
    }
});

// --- Instagram Token Refresh Endpoint ---
// Meta long-lived tokens can be refreshed (valid tokens that are at least 24h old and not expired)
app.post("/api/auth/instagram/refresh", async (req, res) => {
    if (!supabase) return res.status(503).json({ error: "Supabase not initialized" });

    try {
        const ownerId = await ownerIdForReq(req);
        // Optional account_id targets one IG row. Without it the old
        // behaviour stays: the single Instagram account. (Needed now
        // that a user can hold both a Facebook-Page IG row and a
        // direct-login IG row — .single() errors on two rows.)
        const requestedId = typeof (req.body as any)?.account_id === "string"
            ? (req.body as any).account_id
            : null;
        let accountQuery = owned(supabase
            .from("connected_accounts")
            .select("*")
            .eq("platform", "instagram"), ownerId);
        if (requestedId) accountQuery = accountQuery.eq("id", requestedId);
        const { data: account, error } = await accountQuery.single();

        if (error || !account) {
            return res.status(404).json({ error: "No Instagram account found" });
        }

        if (!account.access_token) {
            return res.status(400).json({ error: "No access token to refresh" });
        }
        // P1 (C3): stored token is encrypted — decrypt once here, in memory only.
        const currentAccessToken = decryptAccountTokens(account).accessToken;
        if (!currentAccessToken) {
            return res.status(400).json({ error: "No access token to refresh" });
        }

        // Check if token is expired
        const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
        const isExpired = expiresAt > 0 && expiresAt < Date.now();

        if (isExpired) {
            // Token is expired, user must re-authenticate
            await owned(supabase
                .from("connected_accounts")
                .update({ status: "expired" })
                .eq("id", account.id), ownerId);
            return res.status(401).json({ error: "Token expired. Please reconnect your Instagram account.", needsReconnect: true });
        }

        // Refresh the long-lived token. Direct-login accounts refresh
        // against graph.instagram.com (ig_refresh_token, token only);
        // Facebook-Page accounts keep the fb_exchange_token path.
        // Same failure behaviour either way: mark expired, user reconnects.
        const isDirect = (account as any)?.payload?.auth_method === "instagram_direct";
        const refreshRes = isDirect
            ? await fetch(
                `https://graph.instagram.com/refresh_access_token`
                + `?grant_type=ig_refresh_token`
                + `&access_token=${currentAccessToken}`,
                { method: "GET" }
            )
            : await fetch(
                `https://graph.facebook.com/v21.0/oauth/access_token`
                + `?grant_type=fb_exchange_token`
                + `&client_id=${META_APP_ID}`
                + `&client_secret=${META_APP_SECRET}`
                + `&fb_exchange_token=${currentAccessToken}`,
                { method: "GET" }
            );
        const refreshData: any = await refreshRes.json();

        if (refreshData.error || !refreshData.access_token) {
            console.error("[Instagram] Token refresh failed:", refreshData.error);
            // Mark as expired if refresh fails
            await owned(supabase
                .from("connected_accounts")
                .update({ status: "expired" })
                .eq("id", account.id), ownerId);
            return res.status(401).json({ error: "Token refresh failed. Please reconnect.", needsReconnect: true });
        }

        // Update the token
        const newExpiresIn = refreshData.expires_in || 5184000;
        await owned(supabase
            .from("connected_accounts")
            .update({
                access_token: encryptTokenValue(refreshData.access_token), // P1 (C3)
                expires_at: new Date(Date.now() + newExpiresIn * 1000).toISOString(),
                status: "active",
            })
            .eq("id", account.id), ownerId);

        console.log("[Instagram] Token refreshed successfully via", isDirect ? "graph.instagram.com" : "graph.facebook.com", ", new expiry:", newExpiresIn, "seconds");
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
//   - 2+ Pages         -> stash the user token + Pages list in the
//                         `fb_page_selections` table (in-memory Map only as
//                         fallback) under a short-lived selection token,
//                         redirect the browser to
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
    /** Display name of the Facebook login that owns the Pages (or ""). */
    userName?: string;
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
    // P1 (L3): crypto-random token (was Math.random, self-admitted as
    // non-cryptographic). Still single-use + 10-minute TTL.
    return crypto.randomBytes(24).toString("hex");
}

// --- Facebook Page-selection stash: Supabase-backed (primary) ----------
// The stash used to live only in the in-memory Map above. Fly runs 2
// machines that stop/restart every ~5 min, so a callback stashing on
// machine A and the modal fetch landing on machine B found nothing —
// "Page selection has expired or was not found" seconds after it was
// created (2026-12-03 09:19 WIB, after connecting IG first). The DB table
// `fb_page_selections` is now the primary store; the Map is kept ONLY as
// a fallback when the DB call fails (e.g. SQL not run yet) — never as the
// primary. Payload holds the short-lived Page access tokens (10-min TTL,
// single-use, deleted on consume) — the same tokens that end up in
// connected_accounts; the table has RLS with no policies (service-role
// only) and is never exposed to the frontend.
async function stashFbPageSelection(
    token: string,
    entry: PendingFacebookSelection
): Promise<void> {
    // Map copy first so a DB failure below still leaves a usable fallback.
    pendingFacebookPageSelections.set(token, entry);
    if (!supabase) return;
    try {
        const { error } = await supabase.from("fb_page_selections").insert({
            selection_token: token,
            payload: {
                userAccessToken: entry.userAccessToken,
                userName: entry.userName || "",
                pages: entry.pages,
            },
            user_name: entry.userName || null,
            expires_at: new Date(entry.expiresAt).toISOString(),
        });
        if (error) {
            console.error(
                "[FB] fb_page_selections insert failed, in-memory fallback active:",
                error.message
            );
            return;
        }
        // DB write succeeded — the DB is now the source of truth; drop
        // the map copy so a stale fallback can't shadow it.
        pendingFacebookPageSelections.delete(token);
    } catch (e: any) {
        console.error(
            "[FB] fb_page_selections insert failed, in-memory fallback active:",
            e?.message || e
        );
    }
}

// Best-effort delete of a stashed selection (DB row + map copy).
async function deleteFbPageSelection(token: string): Promise<void> {
    pendingFacebookPageSelections.delete(token);
    if (!supabase) return;
    try {
        const { error } = await supabase
            .from("fb_page_selections")
            .delete()
            .eq("selection_token", token);
        if (error) {
            console.error("[FB] fb_page_selections delete failed:", error.message);
        }
    } catch (e: any) {
        console.error("[FB] fb_page_selections delete failed:", e?.message || e);
    }
}

// Reads a stashed selection. Returns { entry, expired }: entry is null
// when not found OR expired; `expired` tells the caller which status to
// use (404 not-found vs 410 expired) so the modal keeps its distinction.
async function getFbPageSelection(
    token: string
): Promise<{ entry: PendingFacebookSelection | null; expired: boolean }> {
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from("fb_page_selections")
                .select("payload, user_name, expires_at")
                .eq("selection_token", token)
                .maybeSingle();
            if (error) {
                console.error(
                    "[FB] fb_page_selections lookup failed, trying in-memory fallback:",
                    error.message
                );
            } else if (data) {
                const expiresAt = new Date(data.expires_at).getTime();
                if (expiresAt < Date.now()) {
                    void deleteFbPageSelection(token);
                    return { entry: null, expired: true };
                }
                const p: any = data.payload || {};
                return {
                    entry: {
                        userAccessToken: typeof p.userAccessToken === "string" ? p.userAccessToken : "",
                        userName: typeof p.userName === "string" && p.userName
                            ? p.userName
                            : (typeof data.user_name === "string" ? data.user_name : ""),
                        pages: Array.isArray(p.pages) ? p.pages : [],
                        expiresAt,
                    },
                    expired: false,
                };
            }
            // No DB row: fall through to the map (covers selections stashed
            // while the DB write failed, or before the SQL was run).
        } catch (e: any) {
            console.error(
                "[FB] fb_page_selections lookup failed, trying in-memory fallback:",
                e?.message || e
            );
        }
    }
    const entry = pendingFacebookPageSelections.get(token) || null;
    if (!entry) return { entry: null, expired: false };
    if (entry.expiresAt < Date.now()) {
        pendingFacebookPageSelections.delete(token);
        return { entry: null, expired: true };
    }
    return { entry, expired: false };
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
    await owned(supabase
        .from("connected_accounts")
        .delete()
        .eq("platform", "facebook_reels")
        .is("access_token", null), await getOwnerId());

    const upsertPayload = {
        platform: "facebook_reels",
        user_id: await getOwnerId(),
        account_name: pageName,
        access_token: encryptTokenValue(pageAccessToken), // P1 (C3): encrypted at rest (AES-256-GCM)
        refresh_token: encryptTokenValue(null),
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

    // P2: audit the connect here (not in the callback) so both the
    // single-Page auto-connect and the multi-Page selection flow log it.
    await logAudit({ userId: await getOwnerId(), ip: null }, "account.connect", "connected_account", null, { platform: "facebook_reels", account_name: pageName });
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
    // Analytics (2026-12-04): read_insights was added for total views,
    // REMOVED in hotfix v1.4.1 (permission not configured on the Meta app
    // → Meta hard-errored the whole login dialog), then RE-ADDED in v1.4.2
    // after the user added the permission in the Meta portal
    // (Use Cases → Manage everything on your Page → Permissions and features,
    // 2026-12-04 ~09:14 WIB).
    const scopes = "pages_show_list,pages_read_engagement,pages_manage_posts,read_insights";
    // P1 (H3): crypto-random single-use state (was Math.random, never verified).
    const state = issueOAuthState(res, "facebook-reels");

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
    // Callback URLs carry single-use ?state=...&code=... — never let the
    // browser cache or replay them from history/bfcache.
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.set("Pragma", "no-cache");
    const { code, error: oauthError, error_description } = req.query;

    if (oauthError || !code) {
        console.error("[FacebookReels] OAuth denied or no code:", oauthError, error_description);
        // NOTE: this is Meta refusing (error=access_denied), NOT a state
        // mismatch — the state check below never runs in this branch. Pass
        // Meta's reason through as detail so the toast shows it instead of
        // a generic message. Common causes: the user cancelled the Meta
        // dialog, or the Meta app is still in dev mode / the permission
        // isn't approved for this login.
        const detailParam = error_description
            ? `&detail=${encodeURIComponent(String(error_description))}`
            : (oauthError ? `&detail=${encodeURIComponent(String(oauthError))}` : "");
        return res.redirect(`/app/accounts?error=facebook_reels_auth_denied${detailParam}`);
    }

    // P1 (H3): verify the single-use state BEFORE exchanging the code.
    // "replay" = this callback URL was already consumed (reload / stale
    // tab): the account is already linked and the code is spent, so skip
    // the exchange and report success instead of an error.
    const stateResult = await verifyOAuthState(req, res, "facebook-reels");
    if (stateResult === "replay") {
        console.log("[OAuth] Facebook Reels callback replay — account already connected, redirecting with success");
        return res.redirect("/app/accounts?success=facebook_reels_connected");
    }
    if (stateResult !== "ok") {
        console.error("[OAuth] Facebook Reels callback state mismatch — refusing login CSRF attempt");
        return res.redirect(`/app/accounts?error=facebook_reels_auth_denied&detail=state_mismatch`);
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

        // Fetch the logged-in Facebook user's name so the Page selection
        // modal can show "Login sebagai: <name>". Reels can ONLY publish
        // to Pages, never to a personal profile — the name just tells the
        // user WHICH Facebook login these Pages belong to. Display-only:
        // a failed lookup must not block the connect flow.
        let fbUserName = "";
        try {
            const meRes = await fetch(
                `https://graph.facebook.com/v23.0/me?fields=name&access_token=<redacted>`
            );
            const meData: any = await meRes.json();
            if (typeof meData?.name === "string" && meData.name) {
                fbUserName = meData.name;
            }
        } catch {
            /* ignore — name is display-only */
        }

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
        // DB-backed stash (in-memory Map only as fallback if the DB
        // write fails) — see stashFbPageSelection.
        await stashFbPageSelection(selectionToken, {
            userAccessToken,
            userName: fbUserName,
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
app.get("/api/auth/facebook-reels/pending/:token", async (req, res) => {
    const { token } = req.params;
    const { entry, expired } = await getFbPageSelection(token || "");
    if (!entry) {
        return res.status(expired ? 410 : 404).json({
            error: expired
                ? "Page selection expired. Please reconnect Facebook Reels."
                : "Page selection has expired or was not found. Please reconnect Facebook Reels.",
        });
    }
    res.json({
        pages: entry.pages.map((p) => ({ id: p.id, name: p.name })),
        userName: entry.userName || null,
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

    const { entry, expired } = await getFbPageSelection(token);
    if (!entry) {
        return res.status(expired ? 410 : 404).json({
            error: expired
                ? "Page selection expired. Please reconnect Facebook Reels."
                : "Page selection has expired or was not found. Please reconnect Facebook Reels.",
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
        await deleteFbPageSelection(token);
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

// --- P0 (C1): safe account shape ------------------------------------------
// connected_accounts rows carry OAuth access/refresh tokens. The browser
// must NEVER receive them: strip them here and expose only a boolean
// `hasToken` (used by the UI to tell a real connected row apart from a
// half-finished OAuth placeholder row). All account reads go through this.
function toSafeAccount(row: any) {
  if (!row) return row;
  const hasToken = !!(row.access_token || row.refresh_token);
  return {
    id: row.id,
    platform: row.platform,
    account_name: row.account_name,
    accountName: row.account_name || row.username || "",
    username: row.username,
    avatar_url: row.avatar_url,
    avatarUrl: row.avatar_url,
    status: row.status,
    external_id: row.external_id,
    platform_account_id: row.platform_account_id,
    expires_at: row.expires_at,
    token_expires_at: row.token_expires_at,
    expiresAt: row.expires_at || row.token_expires_at,
    created_at: row.created_at,
    createdAt: row.created_at,
    hasToken,
    has_token: hasToken,
    // How this account connected: "instagram_direct" (Instagram Login,
    // graph.instagram.com) or undefined for legacy rows, which all came
    // via a Facebook Page (graph.facebook.com). The frontend shows the
    // method in the account detail popup.
    authMethod: row.payload?.auth_method ?? null,
  };
}

// GET /api/app-data — the single authenticated read the frontend needs
// (replaces all direct Supabase reads from the browser, P0 C1 step 3).
// Returns raw snake_case rows for contents/trends/analytics/logs plus
// token-stripped accounts.
app.get("/api/app-data", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const [contentsRes, accountsRes, trendsRes, analyticsRes, logsRes] = await Promise.all([
      owned(supabase.from("contents").select("*").order("created_at", { ascending: false }), ownerId),
      owned(supabase.from("connected_accounts").select("id, platform, account_name, status, external_id, created_at, expires_at, access_token, refresh_token, payload"), ownerId),
      owned(supabase.from("trend_ideas").select("*").order("created_at", { ascending: false }), ownerId),
      owned(supabase.from("content_analytics").select("*"), ownerId),
      owned(supabase.from("upload_logs").select("*").order("created_at", { ascending: false }).limit(50), ownerId),
    ]);
    for (const r of [contentsRes, accountsRes, trendsRes, analyticsRes, logsRes]) {
      if (r.error) throw r.error;
    }
    // Account groups: fetched separately so a not-yet-migrated table
    // (42P01 / PGRST205) degrades to [] instead of failing the whole
    // app-data load.
    let groups: any[] = [];
    try {
      const groupsRes = await owned(
        supabase.from("account_groups").select("id, name, account_ids, created_at").order("created_at", { ascending: true }),
        ownerId
      );
      if (!groupsRes.error) groups = groupsRes.data || [];
    } catch { /* missing table pre-migration — groups stay empty */ }
    res.json({
      accounts: (accountsRes.data || []).map(toSafeAccount),
      contents: contentsRes.data || [],
      trendIdeas: trendsRes.data || [],
      contentAnalytics: analyticsRes.data || [],
      uploadLogs: logsRes.data || [],
      accountGroups: groups,
    });
  } catch (e: any) {
    console.error("[app-data] load error:", e?.message || e);
    res.status(500).json({ error: "Failed to load app data" });
  }
});

// GET /api/adminwok/overview — AdminWok Dashboard v1 (read-only overview).
// OWNER-ONLY: requireAuth alone is not enough — the session must belong to
// the owner. Verified two ways (either passes): the session user id is the
// single owner id from getOwnerId() (P2 ownership pattern), or the session
// email is OWNER_EMAIL (the register-time owner identity). A non-owner
// session gets 403 JSON and no data at all — the check runs BEFORE any
// table is read, so nothing leaks. There is no other admin account and no
// role management in v1; register stays owner-only-once (P0/P3).
// Returns user + connected-account counts and lists plus the latest
// audit_log entries. Never returns password hashes or email-verification
// token hashes — the app_users select lists only safe columns. No new
// tables, no migration.
app.get("/api/adminwok/overview", async (req: any, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const sessionUser = req.user as { id?: string; email?: string } | undefined;
  const ownerId = await getOwnerId();
  const isOwner =
    (typeof sessionUser?.id === "string" && ownerId !== null && sessionUser.id === ownerId) ||
    (typeof sessionUser?.email === "string" && sessionUser.email.toLowerCase() === OWNER_EMAIL);
  if (!isOwner) return res.status(403).json({ error: "Forbidden" });
  try {
    const ownerIdForRows = await ownerIdForReq(req);
    const [usersRes, accountsRes, auditRes] = await Promise.all([
      supabase.from("app_users")
        .select("id, email, whatsapp, email_verified, created_at")
        .order("created_at", { ascending: true }),
      owned(supabase.from("connected_accounts")
        .select("id, platform, account_name, status, created_at")
        .order("created_at", { ascending: true }), ownerIdForRows),
      owned(supabase.from("audit_log")
        .select("id, action, target_type, target_id, success, created_at")
        .order("created_at", { ascending: false })
        .limit(20), ownerIdForRows),
    ]);
    for (const r of [usersRes, accountsRes, auditRes]) {
      if (r.error) throw r.error;
    }
    const users = usersRes.data || [];
    const accounts = accountsRes.data || [];
    const byPlatform: Record<string, number> = {
      youtube: 0, tiktok: 0, instagram: 0, facebook_reels: 0,
    };
    for (const a of accounts) {
      if (typeof a.platform === "string" && a.platform in byPlatform) byPlatform[a.platform] += 1;
    }
    res.json({
      counts: {
        totalUsers: users.length,
        verifiedUsers: users.filter((u: any) => u.email_verified === true).length,
        totalAccounts: accounts.length,
        accountsByPlatform: byPlatform,
      },
      users: users.map((u: any) => ({
        ...u,
        // No role column (v1 schema): the owner is the OWNER_EMAIL
        // identity; every other account is a tester created by the owner.
        role: typeof u.email === "string" && u.email.toLowerCase() === OWNER_EMAIL ? "owner" : "tester",
      })),
      accounts: accounts.map((a: any) => ({
        id: a.id,
        platform: a.platform,
        account_name: a.account_name,
        status: a.status,
        created_at: a.created_at,
      })),
      recentActivity: auditRes.data || [],
    });
  } catch (e: any) {
    console.error("[adminwok/overview] load error:", e?.message || e);
    res.status(500).json({ error: "Failed to load AdminWok overview" });
  }
});

// POST /api/adminwok/users — owner creates a tester account (v1.5.0, #10).
// OWNER-ONLY (same two-way check as /api/adminwok/overview). This is the
// ONLY way to create accounts now that public self-registration is hidden:
// the public POST /api/auth/register still exists for first-owner
// bootstrap only (it 403s once any user exists), and the Login page no
// longer links to it. Tester accounts are created email_verified=true —
// the owner vouches for the address — so they can log in immediately;
// they can change their password from Settings (email-verified) or via forgot-password.
// Password policy (validatePassword) applies here too.
app.post("/api/adminwok/users", async (req: any, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const sessionUser = req.user as { id?: string; email?: string } | undefined;
  const ownerId = await getOwnerId();
  const isOwner =
    (typeof sessionUser?.id === "string" && ownerId !== null && sessionUser.id === ownerId) ||
    (typeof sessionUser?.email === "string" && sessionUser.email.toLowerCase() === OWNER_EMAIL);
  if (!isOwner) return res.status(403).json({ error: "Forbidden" });
  const body: any = req.body || {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Invalid email address" });
  }
  if (email.toLowerCase() === OWNER_EMAIL) {
    return res.status(400).json({ error: "That email is the owner account" });
  }
  // Secure-coding hardening (batch 2): a missing field must error
  // explicitly instead of falling into validatePassword("") and producing
  // the misleading "Password must be 8-128 characters" message.
  if (!password) return res.status(400).json({ error: "Password is required" });
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ error: passwordError });
  if (whatsapp && !/^[+0-9][0-9+ ()-]{5,30}$/.test(whatsapp)) {
    return res.status(400).json({ error: "Enter a valid WhatsApp number" });
  }
  try {
    const { data: existing, error: checkError } = await supabase
      .from("app_users")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (checkError) throw checkError;
    if (existing) return res.status(400).json({ error: "Email already registered" });
    const passwordHash = await bcrypt.hash(password, 12);
    const { data: created, error: insertError } = await supabase
      .from("app_users")
      .insert({
        email,
        password_hash: passwordHash,
        whatsapp: whatsapp || null,
        email_verified: true,
      })
      .select("id, email")
      .single();
    if (insertError) throw insertError;
    await logAudit({ userId: sessionUser?.id ?? null, ip: auditActor(req).ip }, "auth.admin_create_user", "app_user", created.id, { email: created.email });
    return res.status(201).json({ id: created.id, email: created.email, role: "tester" });
  } catch (e: any) {
    console.error("[adminwok/users] create error:", e?.message || e);
    return res.status(503).json({ error: "Could not create the account" });
  }
});

// --- Daily database backup (v1.6.0, free replacement for Supabase PITR) ---
// Supabase Free has NO automatic backups and NO point-in-time recovery
// (Pro $25/mo = daily backups 7 days; PITR add-on ~$100/mo). If a row is
// wrongly deleted today it cannot be restored — so the server dumps every
// table itself into one dated JSON file in a NEW private Storage bucket
// `backups`, and a daily cron on the VM triggers it (the Fly trial machine
// stops every ~5 min, so no in-server setInterval).
//
// OWNER-ONLY, two ways in (same trust as the rest of adminwok):
//  - session owner (the two-way isOwner check from /api/adminwok/overview), or
//  - the shared X-API-Key (the daily cron has no session cookie; the key is
//    the owner's bot credential and already grants full read/write via v1).
// The dump contains password hashes + encrypted OAuth tokens: it is NEVER
// logged and NEVER returned through any API route — endpoints return only
// filenames + row counts. The bucket stays private (service-role only);
// there is deliberately no public download route for dumps.
//
// Restore (POST /api/adminwok/restore, session-owner only) never deletes
// anything: without confirm it returns a dry-run preview (rows that would
// be re-inserted per table); with confirm: true it re-inserts only rows
// whose primary key is missing. A blind wipe+replace is not offered.
const BACKUP_BUCKET = "backups";
const BACKUP_RETENTION_DAYS = 30;
const BACKUP_PAGE_SIZE = 1000;
// Every table the server reads/writes (see the CREATE TABLE files) plus the
// legacy analytics_snapshots table. `key` is the primary-key column used by
// restore to detect missing rows. A table that does not exist yet (its SQL
// was never run) is skipped with a warning, never a failed backup.
const BACKUP_TABLES: { table: string; key: string }[] = [
  { table: "app_users", key: "id" },
  { table: "app_settings", key: "key" },
  { table: "connected_accounts", key: "id" },
  { table: "scheduled_uploads", key: "id" },
  { table: "contents", key: "id" },
  { table: "account_groups", key: "id" },
  { table: "audit_log", key: "id" },
  { table: "oauth_states", key: "state" },
  { table: "fb_page_selections", key: "selection_token" },
  { table: "ig_account_selections", key: "selection_token" },
  { table: "quota_usage", key: "usage_date" },
  { table: "platform_analytics_snapshots", key: "id" },
  { table: "content_platform_analytics", key: "id" },
  { table: "content_analytics", key: "id" },
  { table: "trend_ideas", key: "id" },
  { table: "upload_logs", key: "id" },
  { table: "analytics_snapshots", key: "id" },
];
const BACKUP_FILENAME_RE = /^clipforge-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.json$/;
let backupInProgress = false;
let backupBucketReady = false;

function backupFileName(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `clipforge-backup-${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}-${p(d.getUTCMinutes())}-${p(d.getUTCSeconds())}Z.json`;
}

async function ensureBackupBucket(): Promise<void> {
  if (backupBucketReady || !supabase) return;
  const { data: existing, error: getErr } = await supabase.storage.getBucket(BACKUP_BUCKET);
  if (getErr && !/not found/i.test(getErr.message || "")) {
    throw new Error(`getBucket(backups) failed: ${getErr.message}`);
  }
  if (existing) {
    if ((existing as any).public !== false) {
      const { error: updErr } = await supabase.storage.updateBucket(BACKUP_BUCKET, { public: false });
      if (updErr) throw new Error(`Could not make backups bucket private: ${updErr.message}`);
      const { data: rechecked } = await supabase.storage.getBucket(BACKUP_BUCKET);
      if ((rechecked as any)?.public !== false) {
        throw new Error("backups bucket STILL PUBLIC after updateBucket — flip it via SQL: update storage.buckets set public = false where id = 'backups';");
      }
    }
    backupBucketReady = true;
    return;
  }
  const { error } = await supabase.storage.createBucket(BACKUP_BUCKET, {
    public: false, // private — dumps hold password hashes + encrypted tokens
    fileSizeLimit: 50 * 1024 * 1024,
  });
  if (error && !/already exists|duplicate/i.test(error.message || "")) throw error;
  backupBucketReady = true;
}

async function dumpAllTables(): Promise<{ tables: Record<string, any[]>; counts: Record<string, number>; skipped: string[] }> {
  const tables: Record<string, any[]> = {};
  const counts: Record<string, number> = {};
  const skipped: string[] = [];
  for (const { table } of BACKUP_TABLES) {
    const rows: any[] = [];
    let from = 0;
    try {
      for (;;) {
        const { data, error } = await supabase!
          .from(table)
          .select("*")
          .range(from, from + BACKUP_PAGE_SIZE - 1);
        if (error) throw error;
        const page = data || [];
        rows.push(...page);
        if (page.length < BACKUP_PAGE_SIZE) break;
        from += BACKUP_PAGE_SIZE;
      }
      tables[table] = rows;
      counts[table] = rows.length;
    } catch (e: any) {
      // Table missing (its SQL was never run) or unreadable: skip it and
      // keep the backup useful instead of failing the whole dump.
      console.warn(`[backup] skipping table ${table}:`, e?.message || e);
      skipped.push(table);
    }
  }
  return { tables, counts, skipped };
}

async function pruneOldBackups(now: Date): Promise<{ pruned: string[] }> {
  const pruned: string[] = [];
  try {
    const { data, error } = await supabase!.storage.from(BACKUP_BUCKET).list("", { limit: 1000 });
    if (error || !data) return { pruned };
    const cutoff = now.getTime() - BACKUP_RETENTION_DAYS * 24 * 3600 * 1000;
    const stale: string[] = [];
    for (const f of data) {
      const m = /^clipforge-backup-(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})Z\.json$/.exec(f.name || "");
      if (!m) continue; // never delete a file we did not create
      const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
      if (t < cutoff) stale.push(f.name);
    }
    if (stale.length > 0) {
      const { error: delErr } = await supabase!.storage.from(BACKUP_BUCKET).remove(stale);
      if (!delErr) pruned.push(...stale);
      else console.warn("[backup] prune failed:", delErr.message);
    }
  } catch (e: any) {
    console.warn("[backup] prune failed:", e?.message || e);
  }
  return { pruned };
}

// Owner check for the backup routes: session owner (same two-way check as
// /api/adminwok/overview) or the shared X-API-Key (the daily cron has no
// session). Returns the owner id for audit logging, or null when the caller
// is not the owner.
async function backupOwnerId(req: any): Promise<string | null> {
  const sessionUser = req.user as { id?: string; email?: string } | undefined;
  const ownerId = await getOwnerId();
  const sessionOwner =
    (typeof sessionUser?.id === "string" && ownerId !== null && sessionUser.id === ownerId) ||
    (typeof sessionUser?.email === "string" && sessionUser.email.toLowerCase() === OWNER_EMAIL);
  if (sessionOwner) return sessionUser?.id ?? ownerId;
  const configured = process.env.CLIPFORGE_API_KEY;
  const provided = req.headers?.["x-api-key"];
  if (configured && typeof provided === "string" && timingSafeEqualStr(provided, configured)) {
    return ownerId;
  }
  return null;
}

// POST /api/adminwok/backup — run a backup now. Owner-only (session or
// X-API-Key). One backup at a time; the daily cron + the Admin UI button
// both call this. Returns the filename + per-table row counts (never the
// dump itself). PUBLIC_API_PATHS exempts this path from requireAuth because
// the cron has no session — auth is enforced here, before any work.
app.post("/api/adminwok/backup", strictLimiter, async (req: any, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const ownerId = await backupOwnerId(req);
  if (!ownerId) return res.status(401).json({ error: "Unauthorized" });
  if (backupInProgress) return res.status(409).json({ error: "A backup is already running" });
  backupInProgress = true;
  try {
    await ensureBackupBucket();
    const now = new Date();
    const { tables, counts, skipped } = await dumpAllTables();
    const totalRows = Object.values(counts).reduce((a: number, b: number) => a + b, 0);
    const file = backupFileName(now);
    const payload = JSON.stringify({
      app: "clipforge",
      version: 1,
      created_at: now.toISOString(),
      counts,
      skipped,
      tables,
    });
    const { error: upErr } = await supabase.storage.from(BACKUP_BUCKET).upload(
      file,
      Buffer.from(payload, "utf-8"),
      { contentType: "application/json", upsert: false }
    );
    if (upErr) throw upErr;
    const { pruned } = await pruneOldBackups(now);
    await logAudit({ userId: ownerId, ip: auditActor(req).ip }, "admin.backup", "backup", file, { rows: totalRows, tables: Object.keys(counts).length, pruned: pruned.length });
    return res.json({ ok: true, file, created_at: now.toISOString(), rows: totalRows, counts, skipped, pruned });
  } catch (e: any) {
    console.error("[adminwok/backup] failed:", e?.message || e);
    return res.status(503).json({ error: "Backup failed" });
  } finally {
    backupInProgress = false;
  }
});

// GET /api/adminwok/backups — list available dumps (filename, size, date).
// Session-owner only (requireAuth applies; the cron never needs this).
// Row counts live INSIDE the dump file, so they are not listed here.
app.get("/api/adminwok/backups", async (req: any, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const sessionUser = req.user as { id?: string; email?: string } | undefined;
  const ownerId = await getOwnerId();
  const isOwner =
    (typeof sessionUser?.id === "string" && ownerId !== null && sessionUser.id === ownerId) ||
    (typeof sessionUser?.email === "string" && sessionUser.email.toLowerCase() === OWNER_EMAIL);
  if (!isOwner) return res.status(403).json({ error: "Forbidden" });
  try {
    await ensureBackupBucket();
    const { data, error } = await supabase.storage.from(BACKUP_BUCKET).list("", { limit: 1000, sortBy: { column: "name", order: "desc" } });
    if (error) throw error;
    const files = (data || [])
      .filter((f: any) => BACKUP_FILENAME_RE.test(f.name || ""))
      .map((f: any) => ({ name: f.name, size: f.metadata?.size ?? null, created_at: f.created_at ?? null, updated_at: f.updated_at ?? null }));
    return res.json({ files });
  } catch (e: any) {
    console.error("[adminwok/backups] list failed:", e?.message || e);
    return res.status(503).json({ error: "Could not list backups" });
  }
});

// POST /api/adminwok/restore — restore missing rows from a dump.
// Session-owner only. NEVER deletes or overwrites anything: it re-inserts
// only rows whose primary key is absent. Without confirm: true it returns
// a dry-run preview (per-table missing counts) and writes nothing; with
// confirm: true it performs the inserts and reports per-table
// inserted/failed counts. Body: { file: "<dump filename>", confirm: true }.
app.post("/api/adminwok/restore", strictLimiter, async (req: any, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  const sessionUser = req.user as { id?: string; email?: string } | undefined;
  const ownerId = await getOwnerId();
  const isOwner =
    (typeof sessionUser?.id === "string" && ownerId !== null && sessionUser.id === ownerId) ||
    (typeof sessionUser?.email === "string" && sessionUser.email.toLowerCase() === OWNER_EMAIL);
  if (!isOwner) return res.status(403).json({ error: "Forbidden" });
  const body: any = req.body || {};
  const file = typeof body.file === "string" ? body.file : "";
  const confirm = body.confirm === true;
  if (!BACKUP_FILENAME_RE.test(file)) {
    return res.status(400).json({ error: "Invalid backup file" });
  }
  try {
    await ensureBackupBucket();
    const { data: blob, error: dlErr } = await supabase.storage.from(BACKUP_BUCKET).download(file);
    if (dlErr || !blob) return res.status(404).json({ error: "Backup not found" });
    let dump: any;
    try {
      dump = JSON.parse(await blob.text());
    } catch {
      return res.status(400).json({ error: "Backup file is not valid JSON" });
    }
    if (!dump || dump.app !== "clipforge" || typeof dump.tables !== "object") {
      return res.status(400).json({ error: "Not a ClipForge backup file" });
    }
    // Per table: which dump rows are missing (by primary key)?
    const preview: Record<string, number> = {};
    const missing: Record<string, any[]> = {};
    for (const { table, key } of BACKUP_TABLES) {
      const rows: any[] = Array.isArray(dump.tables?.[table]) ? dump.tables[table] : [];
      if (rows.length === 0) continue;
      const keys = rows.map((r: any) => r?.[key]).filter((k: any) => k !== undefined && k !== null);
      if (keys.length === 0) continue;
      // Fetch existing keys in chunks (PostgREST .in() lists stay small).
      const existing = new Set<string>();
      for (let i = 0; i < keys.length; i += 500) {
        const chunk = keys.slice(i, i + 500);
        const { data, error } = await supabase.from(table).select(key).in(key, chunk as any);
        if (error) throw new Error(`Could not read ${table}: ${error.message}`);
        for (const r of data || []) existing.add(String((r as any)[key]));
      }
      const miss = rows.filter((r: any) => !existing.has(String(r?.[key])));
      if (miss.length > 0) {
        preview[table] = miss.length;
        missing[table] = miss;
      }
    }
    const totalMissing = Object.values(preview).reduce((a: number, b: number) => a + b, 0);
    if (!confirm) {
      return res.json({ dry_run: true, file, would_restore: preview, total: totalMissing });
    }
    // Confirmed: re-insert missing rows only, table by table, in small
    // batches. A failed batch is reported, never retried blindly, and
    // never blocks the other tables.
    const inserted: Record<string, number> = {};
    const failed: Record<string, string> = {};
    for (const { table } of BACKUP_TABLES) {
      const rows = missing[table];
      if (!rows || rows.length === 0) continue;
      let done = 0;
      let lastErr = "";
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100);
        const { error } = await supabase.from(table).insert(chunk);
        if (error) { lastErr = error.message; break; }
        done += chunk.length;
      }
      if (done > 0) inserted[table] = done;
      if (lastErr) failed[table] = lastErr;
    }
    const totalInserted = Object.values(inserted).reduce((a: number, b: number) => a + b, 0);
    await logAudit({ userId: sessionUser?.id ?? null, ip: auditActor(req).ip }, "admin.restore", "backup", file, { inserted: totalInserted, failed_tables: Object.keys(failed) });
    return res.json({ dry_run: false, file, inserted, failed, total_inserted: totalInserted });
  } catch (e: any) {
    console.error("[adminwok/restore] failed:", e?.message || e);
    return res.status(503).json({ error: "Restore failed" });
  }
});

// --- Contents CRUD via server (replaces direct Supabase writes from the
// browser, P0 C1 step 3). Only whitelisted columns are accepted.
const CONTENT_WRITE_FIELDS = [
  "title", "description", "caption", "hashtags", "thumbnail_url", "video_url",
  "platforms", "platform", "schedule_date", "schedule_time", "visibility", "status",
];

function pickContentFields(body: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const f of CONTENT_WRITE_FIELDS) {
    if (body && Object.prototype.hasOwnProperty.call(body, f)) out[f] = body[f];
  }
  // DEF-01 (2026-12-04, QA QA-2026-1204-01): the Upload Center posts
  // schedule_date: "" when no date is picked (Post Now / Save as Draft —
  // the form initialises scheduleDate to ""). Postgres rejects "" for a
  // DATE column ("invalid input syntax for type date"), which 500'd every
  // draft save. An empty date/time means "no schedule" — drop the fields
  // so the insert uses the column default instead of failing.
  if (out.schedule_date === "") delete out.schedule_date;
  if (out.schedule_time === "") delete out.schedule_time;
  return out;
}

app.post("/api/contents", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const payload = pickContentFields(req.body);
    if (!payload.status) payload.status = "scheduled";
    // DEF-10: never store a blank title — the Library and Queue must agree.
    if (typeof payload.title !== "string" || !payload.title.trim()) payload.title = "Untitled Video";
    // DEF-11: idempotency — a retried submit (double-click, timeout retry,
    // bot retry after a partial failure) with the same key returns the
    // existing row instead of creating a duplicate. Key lives in the
    // payload JSONB so no migration is needed; window is 24 hours.
    const idemKey = (typeof req.headers["idempotency-key"] === "string" && req.headers["idempotency-key"]) ||
      (typeof (req.body || {}).idempotency_key === "string" && (req.body || {}).idempotency_key) || null;
    const extraPayload: Record<string, any> = {};
    if (idemKey) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: existing } = await supabase.from("contents").select("*").eq("user_id", ownerId).filter("payload->>idempotency_key", "eq", idemKey).gte("created_at", since).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (existing) return res.status(200).json(existing);
      extraPayload.idempotency_key = idemKey;
    }
    // DEF-11: trace repurposes — the copy records which Library row it
    // came from, so a same-title/same-URL row is explainable, not a mystery.
    if (typeof (req.body || {}).repurpose_of === "string" && (req.body || {}).repurpose_of) {
      extraPayload.repurpose_of = (req.body as any).repurpose_of;
    }
    if (Object.keys(extraPayload).length > 0) {
      payload.payload = { ...((req.body || {}).payload && typeof (req.body as any).payload === "object" ? (req.body as any).payload : {}), ...extraPayload };
    }
    payload.user_id = ownerId; // P2: stamp the owner (pickContentFields never accepts user_id from the client)
    const { data, error } = await supabase.from("contents").insert(payload).select().single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (e: any) {
    console.error("[contents] insert error:", e?.message || e);
    // DEF-01 follow-up: surface the real reason instead of a generic
    // message — the old "Failed to create content" hid the cause for a
    // whole day (QA 2026-12-04). The endpoint is authenticated and the
    // message names a column/type, never a secret.
    res.status(500).json({ error: `Failed to create content: ${e?.message || "unknown error"}` });
  }
});

app.patch("/api/contents/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const payload = pickContentFields(req.body);
    const { data, error } = await owned(supabase.from("contents").update(payload).eq("id", req.params.id), ownerId).select().single();
    if (error) throw error;
    res.json(data);
  } catch (e: any) {
    console.error("[contents] update error:", e?.message || e);
    res.status(500).json({ error: "Failed to update content" });
  }
});

app.delete("/api/contents/:id", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const { error } = await owned(supabase.from("contents").delete().eq("id", req.params.id), ownerId);
    if (error) throw error;
    res.json({ success: true });
  } catch (e: any) {
    console.error("[contents] delete error:", e?.message || e);
    res.status(500).json({ error: "Failed to delete content" });
  }
});

// POST /api/upload-logs — append-only publish log (replaces the direct
// browser insert in the store's legacy processing flow).
app.post("/api/upload-logs", async (req, res) => {
  if (!supabase) return res.status(503).json({ error: "Storage offline" });
  try {
    const ownerId = await ownerIdForReq(req);
    const body: any = req.body || {};
    const payload: Record<string, any> = {};
    for (const f of ["content_id", "platform", "status", "message", "uploaded_video_url", "uploaded_video_id"]) {
      if (Object.prototype.hasOwnProperty.call(body, f)) payload[f] = body[f];
    }
    payload.user_id = ownerId; // P2: stamp the owner
    const { data, error } = await supabase.from("upload_logs").insert(payload).select().single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (e: any) {
    console.error("[upload-logs] insert error:", e?.message || e);
    res.status(500).json({ error: "Failed to write upload log" });
  }
});

app.get("/api/accounts", async (req, res) => {
    try {
        if (!supabase) return res.json([]);
        const ownerId = await ownerIdForReq(req);
        const { data, error } = await owned(supabase
          .from("connected_accounts")
          .select("id, platform, account_name, status, external_id, created_at, expires_at, access_token, refresh_token, payload"), ownerId);
        if (error) throw error;
        res.json((data || []).map(toSafeAccount));
    } catch (e) {
        res.status(500).json({ error: "Failed to fetch accounts" });
    }
});

app.delete("/api/accounts/:id", async (req, res) => {
    try {
        if (!supabase) return res.status(500).json({ error: "Supabase not initialized" });
        const ownerId = await ownerIdForReq(req);
        const { data: current } = await owned(supabase.from("connected_accounts").select("id, platform").eq("id", req.params.id), ownerId).single();
        await owned(supabase.from("connected_accounts").delete().eq("id", req.params.id), ownerId);
        await logAudit(auditActor(req), "account.disconnect", "connected_account", req.params.id, { platform: (current as any)?.platform ?? null });
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: "Failed to delete account" });
    }
});

// --- System Health Monitoring ---
// (Dihapus: definisi /api/health kedua. Sudah digabung ke definisi tunggal
// di atas pada bagian "Health check" — Express hanya menjalankan handler
// pertama, dan definisi ini memakai nama env yang salah
// SUPABASE_URL/SUPABASE_ANON_KEY. Jangan tambah /api/health lagi di sini.)

// P1 (H1): multer rejections (file too large, wrong type) must answer
// JSON with the right status, not Express's default HTML 500 page.
// Registered after all API routes and before the JSON 404 handler.
app.use("/api/*", (err: any, _req: any, res: any, next: any) => {
  if (!err) return next();
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      error: `Video file exceeds the ${VIDEO_MAX_BYTES / 1024 / 1024}MB limit`,
      code: "FILE_TOO_LARGE",
    });
  }
  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message || "Upload rejected" });
  }
  return res.status(500).json({ error: "Upload failed" });
});

// Unknown /api/* paths return JSON 404 — never the SPA HTML (P0, audit
// L2). Registered after all API routes and before the SPA catch-all, so
// it only catches paths no route claimed.
app.use("/api/*", (_req, res) => {
  res.status(404).json({ error: "Not found" });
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
      // Vite emits content-hashed files under /assets/; they are
      // immutable — cache them for a year so slow networks don't
      // re-download the whole bundle on every visit.
      app.use(express.static(distPath, {
        // DEF-04: "/" must fall through to the app.get("*") below so
        // index.html is always served with Cache-Control: no-cache.
        // express.static otherwise serves dist/index.html itself for "/"
        // with default headers, letting browsers keep a stale shell (old
        // title + old version badge) after a deploy.
        index: false,
        setHeaders: (res, filePath) => {
          // PWA: serve the manifest with its proper MIME type.
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json');
          }
          // DEF-04: sw.js + manifest must revalidate every load so a new
          // service worker is picked up promptly after deploy (browsers
          // cap SW-script caching at 24h).
          // Machine-readable public files (robots/llms/ARD): long edge
          // cache so crawlers/audits never wait on the slow origin.
          if (/(robots\.txt|llms\.txt|ard\.json)$/.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
          }
          if (filePath.endsWith('sw.js') || filePath.endsWith('.webmanifest')) {
            res.setHeader("Cache-Control", "no-cache");
          }
          if (filePath.includes('/fonts/') && filePath.endsWith('.woff2')) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
          // Landing assets: landing.js/css are cache-busted with ?v=,
          // poster/icons/og change rarely — 30d cache (Lighthouse
          // cache-insight) instead of the 4h CDN default.
          if (/landing\.(js|css)$/.test(filePath) || filePath.endsWith('flow-poster.webp')) {
            // Versioned with ?v= in landing.html — immutable is safe.
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else if (filePath.endsWith('og.png') || filePath.includes('/icons/')) {
            res.setHeader("Cache-Control", "public, max-age=2592000");
          }
          if (/\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.(js|css|png|jpg|jpeg|webp|svg|woff2?)$/.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }));
      // A missing hashed chunk must 404, not fall through to index.html:
      // after a deploy the old chunk hash no longer exists in dist, and
      // serving HTML as JS turns a clean missing-file into a confusing
      // import failure. The ErrorBoundary auto-reload then fetches a
      // fresh index + bundle instead.
      // uploadin.id root serves the Perfect10-style landing
      // (public/landing.html + landing.css/js, animated cat GIF in hero;
      // beta form is the separate /join page posting to /api/beta-join)
      // while clipforge-ai.fly.dev keeps serving the app
      // (TikTok review URLs untouched). API + legal pages work on both hosts.
      app.get("/", (req, res, next) => {
        const host = (req.hostname || "").toLowerCase();
        if (host === "uploadin.id" || host === "www.uploadin.id") {
          return res.sendFile(path.join(distPath, "landing.html"), {
            headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" },
          });
        }
        return next();
      });
      // Beta form is its own page (public/join.html + join.js, posts to
      // /api/beta-join); landing Join Beta Tester buttons link here.
      app.get("/join", (req, res, next) => {
        const host = (req.hostname || "").toLowerCase();
        if (host === "uploadin.id" || host === "www.uploadin.id") {
          return res.sendFile(path.join(distPath, "join.html"), {
            headers: { "Cache-Control": "no-cache" },
          });
        }
        return next();
      });
      // Public web-app demo (public/demo.html + demo.js, generic data).
      // Scripts are external same-origin files, so the strict CSP
      // (script-src 'self') needs no relaxation for this route.
      app.get("/demo", (_req, res) => {
        res.sendFile(path.join(distPath, "demo.html"), {
          headers: { "Cache-Control": "no-cache" },
        });
      });
      // ARD manifest (Agentic Resource Discovery): public resources only.
      // Explicit route because express.static ignores dotfile paths.
      app.get("/.well-known/ard.json", (_req, res) => {
        res.type("application/json; charset=utf-8");
        res.sendFile(path.join(distPath, "ard.json"), {
          headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
        });
      });
      app.get("/.well-known/agent-skills/uploadin-publish/SKILL.md", (_req, res) => {
        res.type("text/markdown; charset=utf-8");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.sendFile(path.join(distPath, "agent-skills/uploadin-publish/SKILL.md"), {
          headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
        });
      });
      app.get("/llms.txt", (_req, res) => {
        res.type("text/plain; charset=utf-8");
        res.sendFile(path.join(distPath, "llms.txt"), {
          headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
        });
      });
      // Static legal pages (plain HTML, no JS) for platform review checkers.
      app.get("/privacy-policy", (_req, res) => {
        res.sendFile(path.join(distPath, "privacy-policy.html"), {
          headers: { "Cache-Control": "no-cache" },
        });
      });
      app.get("/terms-of-service", (_req, res) => {
        res.sendFile(path.join(distPath, "terms-of-service.html"), {
          headers: { "Cache-Control": "no-cache" },
        });
      });
      app.get("/assets/*", (_req, res) => {
        res.status(404).send("Not found");
      });
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"), {
          headers: { "Cache-Control": "no-cache" },
        });
      });
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
      // Hacker fix #1: probe the sessions table at boot so the log says
      // plainly whether revocation is active or still JWT-only.
      if (supabase) {
        supabase.from("app_sessions").select("id").limit(1).then(({ error }: any) => {
          if (error && isMissingTableError(error)) noteSessionsTableMissing();
          else if (error) console.error("[auth/sessions] boot probe error:", error.message);
          else console.log("[auth/sessions] app_sessions table OK — server-side revocation active.");
        }).catch(() => {});
      }
    });
  } catch (error) {
    console.error("Critical server startup error:", error);
    // Even if Vite fails, we should try to keep the API server alive if possible,
    // but usually a startup error here is fatal.
    process.exit(1);
  }
}

startServer();
