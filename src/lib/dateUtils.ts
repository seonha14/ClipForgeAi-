/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Defensive utilities for handling scheduled-upload timestamps.
 *
 * Every function in this module is engineered to never throw on invalid input.
 * UI code, the Zustand store, and any other call site can pass user-provided
 * strings, possibly-empty form fields, null/undefined database rows, or
 * already-parsed Date instances and always get a well-formed result.
 */

import { format } from "date-fns";

/**
 * Parse a value into a Date, or return null if the value is empty or unparseable.
 *
 * Returns null for null, undefined, '', non-string/non-Date inputs, and any
 * input that produces an Invalid Date (NaN epoch). Never throws.
 */
export function parseScheduledAt(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (value === "") return null;

  try {
    let d: Date;
    if (value instanceof Date) {
      d = value;
    } else if (typeof value === "string" || typeof value === "number") {
      d = new Date(value);
    } else {
      return null;
    }
    return Number.isFinite(d.getTime()) ? d : null;
  } catch {
    return null;
  }
}

/**
 * Returns true iff the value can be parsed into a finite Date.
 */
export function isValidScheduledAt(value: unknown): boolean {
  return parseScheduledAt(value) !== null;
}

/**
 * Format a scheduled-at value with date-fns. If the input cannot be parsed,
 * or if date-fns itself throws on a pathological format string, returns the
 * fallback ('Not scheduled' by default). Never throws to the caller.
 */
export function formatScheduledAt(
  value: unknown,
  fmt: string,
  fallback: string = "Not scheduled"
): string {
  const parsed = parseScheduledAt(value);
  if (!parsed) return fallback;
  try {
    return format(parsed, fmt);
  } catch {
    return fallback;
  }
}

/**
 * Combine an HTML date input value (yyyy-MM-dd) with an HTML time input value
 * (HH:mm) into an ISO-8601 timestamp. Returns null if either piece is missing
 * or empty, or if the combined string cannot be parsed into a valid Date.
 *
 * Pads single-digit hour values so '9:30' becomes '09:30'. Never throws.
 */
export function combineDateAndTime(
  dateStr: string | undefined | null,
  timeStr: string | undefined | null
): string | null {
  if (!dateStr || !timeStr) return null;
  if (typeof dateStr !== "string" || typeof timeStr !== "string") return null;

  const trimmedDate = dateStr.trim();
  const trimmedTime = timeStr.trim();
  if (!trimmedDate || !trimmedTime) return null;

  // Normalise 'H:mm' -> 'HH:mm'. Anything more exotic is left as-is and the
  // parseScheduledAt step below will reject it.
  let normalisedTime = trimmedTime;
  const timeMatch = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmedTime);
  if (timeMatch) {
    const hh = timeMatch[1].padStart(2, "0");
    const mm = timeMatch[2];
    const ss = timeMatch[3];
    normalisedTime = ss ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  }

  const combined = `${trimmedDate}T${normalisedTime}`;
  const parsed = parseScheduledAt(combined);
  if (!parsed) return null;

  try {
    return parsed.toISOString();
  } catch {
    return null;
  }
}
