import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';

export default function Terms() {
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
          <h1 className="text-3xl md:text-4xl font-black text-neo-text mb-2">Terms of Service</h1>
          <p className="text-sm text-neo-text/50 mb-10">Last updated: May 17, 2025</p>

          <div className="space-y-8 text-neo-text/80 leading-relaxed">
            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">1. Acceptance of Terms</h2>
              <p>
                By accessing or using ClipForge AI ("the Service"), you agree to be bound by these Terms of Service. 
                If you do not agree to these terms, you may not use the Service. The Service is an automation platform 
                that assists content creators in scheduling, managing, and distributing video content to third-party 
                platforms including YouTube and TikTok.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">2. User Responsibilities</h2>
              <p className="mb-3">By using ClipForge AI, you acknowledge and agree that:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>You are solely responsible for all content you upload, schedule, or distribute through the Service.</li>
                <li>You must comply with all applicable platform policies, including YouTube's Terms of Service, TikTok's Terms of Service, and their respective Community Guidelines.</li>
                <li>You will not upload, schedule, or distribute any content that is illegal, infringes copyright or intellectual property rights, or violates any third-party rights.</li>
                <li>You will not use the Service to distribute spam, misleading content, or content that promotes violence, harassment, or discrimination.</li>
                <li>You are responsible for maintaining the security of your account credentials and connected platform accounts.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">3. Platform Automation Disclaimer</h2>
              <p>
                ClipForge AI is a content scheduling and distribution automation tool. The Service interacts with 
                third-party platform APIs (including YouTube Data API and TikTok Content Posting API) on your behalf. 
                You acknowledge that:
              </p>
              <ul className="list-disc pl-6 space-y-2 mt-3">
                <li>The Service operates within the terms and rate limits set by third-party platforms.</li>
                <li>Third-party platforms may change their APIs, policies, or terms at any time, which may affect Service functionality.</li>
                <li>Publishing outcomes (visibility, reach, availability) are determined by the target platform, not by ClipForge AI.</li>
                <li>The Service does not guarantee that content will be published, remain published, or achieve any specific visibility or performance.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">4. Prohibited Uses</h2>
              <p className="mb-3">You may not use the Service to:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Violate any applicable laws or regulations.</li>
                <li>Upload or distribute copyrighted material without proper authorization.</li>
                <li>Engage in any form of platform manipulation, including artificial engagement, fake accounts, or coordinated inauthentic behavior.</li>
                <li>Distribute malware, phishing content, or any harmful software.</li>
                <li>Circumvent platform rate limits or restrictions through the Service.</li>
                <li>Abuse or spam the Service or connected platforms.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">5. Account Suspension and Termination</h2>
              <p>
                We reserve the right to suspend or terminate your access to the Service at any time, without prior 
                notice, if we reasonably believe that you have violated these Terms, engaged in abusive behavior, 
                or used the Service in a manner that could harm other users or third-party platforms. Upon termination, 
                your right to use the Service ceases immediately.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">6. Limitation of Liability</h2>
              <p>
                To the maximum extent permitted by applicable law, ClipForge AI and its operators shall not be liable 
                for any indirect, incidental, special, consequential, or punitive damages, including but not limited to 
                loss of profits, data, audience, or platform standing, arising from your use of the Service. The Service 
                is provided "as is" and "as available" without warranties of any kind, either express or implied.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">7. Intellectual Property</h2>
              <p>
                You retain all ownership rights to content you upload through the Service. By using the Service, 
                you grant ClipForge AI a limited, non-exclusive license to process, store temporarily, and transmit 
                your content solely for the purpose of providing the Service (scheduling and publishing to your 
                connected accounts).
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">8. Changes to Terms</h2>
              <p>
                We may update these Terms of Service from time to time. We will notify users of significant changes 
                by updating the "Last updated" date at the top of this page. Continued use of the Service after changes 
                constitutes acceptance of the updated terms.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-black text-neo-text mb-3">9. Contact</h2>
              <p>
                If you have questions about these Terms of Service, please contact us at:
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
          <Link to="/privacy" className="hover:text-neo-text transition-colors font-bold">Privacy Policy</Link>
          <span className="text-neo-text/20">|</span>
          <Link to="/docs" className="hover:text-neo-text transition-colors font-bold">Docs</Link>
          <span className="text-neo-text/20">|</span>
          <Link to="/app" className="hover:text-neo-text transition-colors font-bold">Back to App</Link>
        </div>
      </main>
    </div>
  );
}
