/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Link } from 'react-router-dom';

/**
 * AuthFooter (v1.7.0, #8)
 *
 * Shared "Terms | Privacy | Docs" footer under the public auth pages
 * (Login, Forgot Password, Reset Password) — mirrors Wahdx's auth
 * footer. Every link goes to a real public page, never a dead button.
 * Static, no assets, no JS beyond the router links.
 */
export default function AuthFooter() {
  return (
    <p className="mt-6 text-center text-xs font-bold text-neo-text/50">
      <Link to="/terms" className="hover:text-neo-text transition-colors">
        Terms
      </Link>
      <span className="mx-2 text-neo-text/20">|</span>
      <Link to="/privacy" className="hover:text-neo-text transition-colors">
        Privacy
      </Link>
      <span className="mx-2 text-neo-text/20">|</span>
      <Link to="/docs" className="hover:text-neo-text transition-colors">
        Docs
      </Link>
    </p>
  );
}
