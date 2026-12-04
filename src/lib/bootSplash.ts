/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Boot splash driver (revision batch 3, v1.7.0).
 *
 * The splash itself is pure inline HTML+CSS in index.html (zero extra
 * network requests, CSS-only animations). These two functions are the
 * only JS that touches it, and they live in the app bundle — no extra
 * JS file for the splash, no new dependency.
 *
 * Progress is stage-driven by REAL boot events, never a fake timer:
 *   30  = entry chunk downloaded + React mounted (main.tsx)
 *   50  = session check started (AppShell: GET /api/auth/me)
 *   70  = session OK, initial data loading (AppShell)
 *   100 = initial data ready — app is really usable (AppShell)
 * Before the bundle runs, the bar is indeterminate (sliding) — the
 * honest "still connecting" state while the trial machine cold-starts.
 *
 * All functions are no-ops when the splash node is gone, so calling
 * them from any route is safe.
 */

const SPLASH_ID = "boot-splash";

function splashEl(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return document.getElementById(SPLASH_ID);
}

/** Advance the bar to a real boot milestone (0-100). Switches the bar
 *  from indeterminate (sliding) to determinate (filled to pct). */
export function setBootProgress(pct: number): void {
  const splash = splashEl();
  if (!splash) return;
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  splash.setAttribute("data-boot-stage", String(clamped));
  const fill = splash.querySelector<HTMLElement>(".boot-splash__fill");
  if (!fill) return;
  fill.classList.remove("is-indeterminate");
  fill.style.width = `${clamped}%`;
}

/** Fade the splash out and remove it from the DOM. Call only when the
 *  app is really ready (or the route's content has mounted). */
export function hideBootSplash(): void {
  const splash = splashEl();
  if (!splash || splash.classList.contains("boot-splash--done")) return;
  splash.classList.add("boot-splash--done");
  const remove = () => splash.remove();
  splash.addEventListener("transitionend", remove, { once: true });
  // Cleanup fallback for the fade-out only (NOT progress): if the
  // transition event never fires, the (already invisible, inert) node
  // is still removed.
  window.setTimeout(remove, 600);
}
