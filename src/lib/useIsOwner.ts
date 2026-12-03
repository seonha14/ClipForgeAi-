/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * useIsOwner — is the current session the owner? Reads GET /api/auth/me
 * (is_owner: session email === OWNER_EMAIL). Defaults to false until the
 * server says otherwise, so owner-only UI (Admin menu / card) stays hidden
 * for non-owner sessions. This only hides UI — the real guard is the route
 * (Admin.tsx redirects non-owners) and the API (/api/adminwok/overview
 * returns 403 for non-owners).
 */

import { useState, useEffect } from 'react';

export function useIsOwner(): boolean {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!cancelled && body && body.is_owner === true) setIsOwner(true);
      })
      .catch(() => {
        // Unknown owner status — stay hidden. The Admin page itself
        // redirects on a non-owner / 403 answer.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return isOwner;
}
