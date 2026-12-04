import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';

export default function Privacy() {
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
            <Lock size={18} className="text-brand-cyan" />
            <span className="text-sm font-black text-neo-text uppercase tracking-wider">Upload in</span>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-6 py-12 md:py-16">
        <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-8 md:p-12" style={{ boxShadow: '6px 6px 0px 0px #1a1a1a' }}>
          <h1 className="text-3xl md:text-4xl font-black text-neo-text mb-2">Privacy Policy</h1>
          <p className="text-sm text-neo-text/50 mb-10">Last updated: May 17, 2025</p>

          <div className="space-y-8 text-neo-text/80 leading-relaxed">
            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">1. Overview</h2>
              <p>
                ClipForge AI ("we", "our", "the Service") is committed to protecting your privacy. This Privacy Policy 
                explains what data we collect, how we use it, and your rights regarding your personal information. 
                We only collect and process data that is necessary to provide our content scheduling and distribution service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">2. OAuth Account Connections</h2>
              <p className="mb-3">
                To publish content on your behalf, ClipForge AI connects to your third-party platform accounts 
                (YouTube, TikTok) via OAuth 2.0 authentication. When you connect an account:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>You are redirected to the platform's official authorization page (Google or TikTok).</li>
                <li>You explicitly grant specific permissions required for content publishing.</li>
                <li>We never see or store your platform password.</li>
                <li>You can revoke access at any time from your platform's account settings or from within ClipForge AI.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">3. Data We Store</h2>
              <p className="mb-3">When you use ClipForge AI, we store the following data:</p>
              
              <div className="space-y-4">
                <div className="p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                  <h3 className="font-black text-neo-text text-sm mb-2">Access & Refresh Tokens</h3>
                  <p className="text-sm">
                    OAuth tokens provided by YouTube/TikTok that allow us to publish content on your behalf. 
                    These are stored securely and are only used to authenticate API requests for content publishing and scheduling.
                  </p>
                </div>

                <div className="p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                  <h3 className="font-black text-neo-text text-sm mb-2">Connected Account Metadata</h3>
                  <p className="text-sm">
                    Basic account information provided by the platform during OAuth (e.g., account name, channel ID, 
                    avatar URL). This is used to display your connected accounts in the dashboard.
                  </p>
                </div>

                <div className="p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                  <h3 className="font-black text-neo-text text-sm mb-2">Uploaded Media Metadata</h3>
                  <p className="text-sm">
                    Information about content you schedule or publish through the Service, including titles, descriptions, 
                    hashtags, scheduled times, publishing status, and storage URLs. We do not permanently store your 
                    video files after successful publishing.
                  </p>
                </div>

                <div className="p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                  <h3 className="font-black text-neo-text text-sm mb-2">Analytics Data</h3>
                  <p className="text-sm">
                    Performance metrics retrieved from connected platforms (views, likes, engagement) to display 
                    in your analytics dashboard. This data belongs to your platform accounts and is only cached 
                    for display purposes.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">4. How We Use Your Data</h2>
              <p className="mb-3">Your data is used exclusively for the following purposes:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Scheduling and publishing content to your connected platform accounts.</li>
                <li>Displaying your publishing queue, history, and analytics in the dashboard.</li>
                <li>Refreshing authentication tokens to maintain active connections.</li>
                <li>Providing error messages and status updates about your publishing jobs.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">5. Data We Do NOT Collect or Sell</h2>
              <div className="p-4 bg-emerald-50 border-2 border-emerald-200 rounded-lg">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 font-black mt-0.5">&#10003;</span>
                    <span>We do <strong>not</strong> sell, rent, or share your personal data with third parties for marketing or advertising purposes.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 font-black mt-0.5">&#10003;</span>
                    <span>We do <strong>not</strong> use your data for targeted advertising.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 font-black mt-0.5">&#10003;</span>
                    <span>We do <strong>not</strong> collect data beyond what is necessary to provide the Service.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 font-black mt-0.5">&#10003;</span>
                    <span>We do <strong>not</strong> track users across other websites or services.</span>
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">6. Disconnecting Accounts & Data Deletion</h2>
              <p>
                You can disconnect your platform accounts at any time from the Connected Accounts page within ClipForge AI. 
                When you disconnect an account:
              </p>
              <ul className="list-disc pl-6 space-y-2 mt-3">
                <li>OAuth tokens for that account are immediately deleted from our database.</li>
                <li>We can no longer access or publish to that platform account.</li>
                <li>Historical publishing records (metadata only) may be retained for your reference but can be deleted upon request.</li>
              </ul>
              <p className="mt-3">
                You may also revoke access directly from your Google Account settings or TikTok Account settings at any time.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">7. Data Security</h2>
              <p>
                We take reasonable measures to protect your data, including:
              </p>
              <ul className="list-disc pl-6 space-y-2 mt-3">
                <li>OAuth tokens are stored in a secured database with row-level security policies.</li>
                <li>All data transmission occurs over HTTPS/TLS encrypted connections.</li>
                <li>Access to production data is restricted to authorized personnel only.</li>
                <li>We use industry-standard hosting providers (Supabase, Cloudflare) with SOC 2 compliance.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">8. Third-Party Services</h2>
              <p className="mb-3">ClipForge AI integrates with the following third-party services:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Google/YouTube:</strong> For YouTube Shorts publishing and analytics. Subject to <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer" className="text-brand-cyan underline hover:no-underline">Google's Privacy Policy</a>.</li>
                <li><strong>TikTok:</strong> For TikTok video publishing. Subject to <a href="https://www.tiktok.com/legal/privacy-policy" target="_blank" rel="noreferrer" className="text-brand-cyan underline hover:no-underline">TikTok's Privacy Policy</a>.</li>
                <li><strong>Supabase:</strong> Database hosting and authentication infrastructure.</li>
                <li><strong>Cloudflare R2:</strong> Temporary media file storage during the upload process.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">9. Children's Privacy</h2>
              <p>
                ClipForge AI is not intended for use by children under the age of 13. We do not knowingly collect 
                personal information from children under 13. If you believe a child has provided us with personal 
                information, please contact us and we will delete it.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">10. Changes to This Policy</h2>
              <p>
                We may update this Privacy Policy from time to time. We will notify users of significant changes 
                by updating the "Last updated" date at the top of this page. We encourage you to review this policy 
                periodically.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">11. Contact</h2>
              <p>
                If you have questions about this Privacy Policy, want to request data deletion, or have concerns 
                about your data, please contact us at:
              </p>
              <div className="mt-3 p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                <p className="font-bold text-neo-text">ClipForge AI Privacy Team</p>
                <p className="text-sm text-neo-text/60 mt-1">Email: privacy@clipforge.ai</p>
              </div>
            </section>
          </div>
        </div>

        {/* Footer links */}
        <div className="mt-8 flex items-center justify-center gap-6 text-sm text-neo-text/50">
          <Link to="/terms" className="hover:text-neo-text transition-colors font-bold">Terms of Service</Link>
          <span className="text-neo-text/20">|</span>
          <Link to="/docs" className="hover:text-neo-text transition-colors font-bold">Docs</Link>
          <span className="text-neo-text/20">|</span>
          <Link to="/app" className="hover:text-neo-text transition-colors font-bold">Back to App</Link>
        </div>
      </main>
    </div>
  );
}
