/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { parseScheduledAt } from "./dateUtils";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(num: number | undefined | null): string {
  if (num === undefined || num === null) return "0";
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

export function formatDate(date: string | Date | null | undefined): string {
  const parsed = parseScheduledAt(date);
  if (!parsed) return "Not scheduled";
  try {
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Not scheduled";
  }
}

/**
 * Defensively coerce a hashtags value into a clean string array.
 *
 * The Library / Content store has historically held two shapes:
 *   - string[]  e.g. ["youtube", "tiktok"]   (current writer)
 *   - string    e.g. "#youtube #tiktok"      (legacy rows / hand-edited DB)
 *   - missing   undefined / null
 *
 * Any UI that calls `.join(...)`, `.map(...)`, `.length` on this field has
 * to survive all three. This helper is the single source of truth for that
 * coercion and must NOT mutate the persisted DB value — it only normalizes
 * for render and outbound payload construction.
 *
 * Splitting rule for strings: whitespace OR commas. A leading "#" on each
 * tag is stripped because the UI re-adds it where appropriate.
 */
export function normalizeHashtags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim().replace(/^#+/, ""))
      .filter((t) => t.length > 0);
  }
  if (typeof value === "string") {
    return value
      .split(/[\s,]+/)
      .map((t) => t.trim().replace(/^#+/, ""))
      .filter((t) => t.length > 0);
  }
  return [];
}

