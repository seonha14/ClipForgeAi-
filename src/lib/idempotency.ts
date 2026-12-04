// Idempotency keys must be ASCII-safe.
//
// v1.8.6 put the raw content title into the `Idempotency-Key` HTTP header
// (DEF-11). Any non-Latin-1 character in the title — em dash, curly quotes,
// emoji, non-Latin script — made fetch() throw synchronously ("String
// contains non ISO-8859-1 code point"), so Save as Draft died BEFORE
// /api/contents was ever called (v1.8.7 regression fix).
//
// Keys now travel in the JSON request body only (the server already reads
// body.idempotency_key), and are hashed to hex here so the value is safe in
// ANY transport — header or body, browser or bot — no matter what the
// title, filename or URL contains. Same logical submit still produces the
// same key, so the 24h dedupe window keeps working.
export function stableIdemKey(raw: string): string {
  // cyrb53 — small deterministic 53-bit x 2 hash, synchronous, no deps.
  // charCodeAt works on UTF-16 code units; identical input always gives
  // identical output, which is all an idempotency key needs.
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return `idem-${hex(h2)}${hex(h1)}`;
}
