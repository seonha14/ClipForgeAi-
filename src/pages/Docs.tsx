/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Docs (v1.7.0, #8) — public getting-started page, same lane as
 * /terms and /privacy: eager, tiny, outside the app shell, no login.
 * Real content about this product (clipper + auto-post), no lorem ipsum.
 */

import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, BookOpen } from 'lucide-react';

export default function Docs() {
  return (
    <div className="min-h-screen bg-neo-bg font-sans">
      {/* Header */}
      <header className="border-b-3 border-neo-border bg-neo-surface sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            to="/app"
            className="flex items-center gap-2 text-neo-text/60 hover:text-neo-text transition-colors text-sm font-bold"
          >
            <ArrowLeft size={16} />
            <span>Back to App</span>
          </Link>
          <div className="flex items-center gap-2">
            <Shield size={18} className="text-brand-cyan" />
            <span className="text-sm font-black text-neo-text uppercase tracking-wider">Upload in</span>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-6 py-12 md:py-16">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8 md:p-12" style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg border-2 border-neo-border bg-brand-yellow text-neo-text">
              <BookOpen size={20} />
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-neo-text">Docs</h1>
          </div>
          <p className="text-sm text-neo-text/50 mb-10">Getting started with ClipForge — last updated: December 4, 2026</p>

          <div className="space-y-8 text-neo-text/80 leading-relaxed">
            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">1. What is ClipForge?</h2>
              <p>
                ClipForge is a clipper and auto-post tool for creators: upload a video once, and it
                publishes to YouTube Shorts, TikTok, Facebook Reels, and Instagram Reels. Paste a
                YouTube link into the clipper and it finds the best 60–90 second moments and cuts
                them into vertical clips with subtitles. ClipForge is an owner-only tool — accounts
                are created by the owner, there is no public signup.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">2. Connect your accounts</h2>
              <p className="mb-3">
                Open Profile (or Settings) and connect each platform with its own login:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>YouTube</strong> — Google OAuth. Tokens refresh automatically.</li>
                <li><strong>TikTok</strong> — TikTok OAuth. Tokens refresh automatically.</li>
                <li><strong>Instagram</strong> — log in directly with your Instagram Business/Creator account, or connect through Facebook Login.</li>
                <li><strong>Facebook Reels</strong> — connect a Facebook Page. Reels only publish to Pages, never to personal profiles.</li>
              </ul>
              <p className="mt-3">
                Instagram and Facebook tokens expire after about 60 days and do not refresh
                automatically — reconnect them when the app asks you to. You can group accounts
                (for example by niche) and pick a whole group at once when uploading.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">3. Upload a video</h2>
              <p className="mb-3">In the Upload Center:</p>
              <ol className="list-decimal pl-6 space-y-2">
                <li>Upload a video file (up to 100 MB).</li>
                <li>Pick one or more connected accounts, or an account group.</li>
                <li>Choose <strong>Publish Now</strong> or <strong>Schedule</strong> a time.</li>
                <li>Watch the Queue while it publishes, then find the finished post in the Library.</li>
              </ol>
              <p className="mt-3">
                Publishing is staggered 10 minutes between accounts (you can turn the delay off in
                Settings). Check the Analytics page for per-channel views, followers, and top videos.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">4. Limits to know</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li>TikTok posts stay private until the TikTok app passes its review.</li>
                <li>YouTube has a per-channel daily upload cap — a busy channel can hit it and will need to wait until the next day.</li>
                <li>Instagram allows about 25 posts per account per day.</li>
                <li>Videos must be 100 MB or smaller.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">5. Account &amp; security</h2>
              <ul className="list-disc pl-6 space-y-2">
                <li>Accounts are created by the owner only — there is no public signup.</li>
                <li>Passwords must be 8–128 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.</li>
                <li>Changing your password from Settings sends a verification link to your registered email — the new password only applies after you click it.</li>
                <li>Forgot-password links expire in 1 hour and can only be used once. The page always shows the same message whether the email is registered or not, so nobody can probe which emails have accounts.</li>
                <li>Your login session lasts up to 7 days. Use Log out on shared devices.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">6. Your data</h2>
              <p>
                Your data is stored in Supabase. Uploaded videos live in private storage and are
                deleted automatically after publishing. OAuth tokens are encrypted, and disconnecting
                an account removes its stored token. The database is backed up daily and backups are
                kept for 30 days.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">7. Contact</h2>
              <p>
                If you have questions about ClipForge, please contact us at:
              </p>
              <div className="mt-3 p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                <p className="font-bold text-neo-text">ClipForge AI Support</p>
                <p className="text-sm text-neo-text/60 mt-1">Email: support@clipforge.ai</p>
              </div>
            </section>
          </div>
        </div>

        {/* Footer links */}
        <div className="mt-8 flex items-center justify-center gap-6 text-sm text-neo-text/50">
          <Link to="/terms" className="hover:text-neo-text transition-colors font-bold">Terms of Service</Link>
          <span className="text-neo-text/20">|</span>
          <Link to="/privacy" className="hover:text-neo-text transition-colors font-bold">Privacy Policy</Link>
          <span className="text-neo-text/20">|</span>
          <Link to="/app" className="hover:text-neo-text transition-colors font-bold">Back to App</Link>
        </div>
      </main>
    </div>
  );
}
