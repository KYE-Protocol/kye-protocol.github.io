/**
 * Canonical one-click-unsubscribe token — the ONE signed-link primitive
 * for every opt-out across the KYE Comms Engine™ (§38).
 *
 * Constitution §38 Comms Rail + Hard-Rule (PECR / CAN-SPAM / GDPR Art. 21):
 * every marketing/operational edition KYE sends MUST carry a working
 * one-click unsubscribe. This lib is the single mint+verify pair:
 *
 *   - Senders (Pages Functions that dispatch a §62 report edition or any
 *     template referencing the marketing-unsubscribe footer) call
 *     buildUnsubscribeUrl() and pass the result as the `unsubscribe_url`
 *     template param. The comms engine rejects the dispatch if the
 *     required param is absent, so the link can never be forgotten.
 *   - The public verify endpoint (the sibling unsubscribe.js) calls
 *     verifyUnsubscribeToken() to authorise the suppression.
 *
 * §0 (Zero Competing Systems): there is exactly ONE unsubscribe-token
 * format. It is NOT the §27 admin email-action token (that routes to
 * admin.kyeprotocol.com and is action-bounded for privileged decisions);
 * this token is self-service, public, and carries only a recipient HASH —
 * never the raw email — so no PII rides in the URL, logs, or Referer.
 *
 * Token format:
 *   b64url(JSON{ h, c, exp, v:"u1" }) + "." + b64url(HMAC-SHA256(payloadB64, secret))
 *     h   — recipient_hash = sha256(lowercased email). Matches the comms
 *           engine's recipient hashing exactly, so the worker can suppress
 *           by hash without ever seeing the address.
 *     c   — category: "marketing" | "operational" (maps to the suppression
 *           reason: unsubscribe.marketing / unsubscribe.operational).
 *     exp — unix-seconds expiry. Default 365 days (unsubscribe links live
 *           in a recipient's inbox indefinitely).
 *     v   — format version, "u1".
 *
 * Secret: env.KYE_COMMS_UNSUB_SECRET — set on the kye-protocol Pages
 * project AND on any project that dispatches marketing/operational
 * editions. Rotation: 90 days; in-flight links keep working until exp,
 * so rotate by overlap (verify falls back to KYE_COMMS_UNSUB_SECRET_PREVIOUS).
 */

const TOKEN_VERSION = "u1";
const DEFAULT_TTL_SECONDS = 365 * 24 * 60 * 60;
const KNOWN_CATEGORIES = new Set(["marketing", "operational"]);

function b64urlEncode(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function hmacSha256(secret, input) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(input));
  return new Uint8Array(sig);
}

/** sha256 hex of the lowercased, trimmed email — identical to the comms engine. */
export async function recipientHash(email) {
  const norm = String(email || "").trim().toLowerCase();
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(norm));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}

/**
 * Mint an unsubscribe token bound to a recipient hash + category.
 * @param {object} opts
 * @param {string} opts.secret    - KYE_COMMS_UNSUB_SECRET
 * @param {string} opts.recipientHash - sha256(lowercased email)
 * @param {string} [opts.category="marketing"]
 * @param {number} [opts.ttlSeconds]
 * @returns {Promise<string>}
 */
export async function mintUnsubscribeToken({ secret, recipientHash: h, category = "marketing", ttlSeconds }) {
  if (typeof secret !== "string" || secret.length < 16) throw new Error("unsub_secret_missing");
  if (typeof h !== "string" || h.length !== 64) throw new Error("invalid_recipient_hash");
  if (!KNOWN_CATEGORIES.has(category)) throw new Error(`unknown_category:${category}`);
  const payload = {
    h,
    c: category,
    exp: Math.floor(Date.now() / 1000) + (ttlSeconds && ttlSeconds > 0 ? ttlSeconds : DEFAULT_TTL_SECONDS),
    v: TOKEN_VERSION,
  };
  const payloadB64 = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSha256(secret, payloadB64);
  return `${payloadB64}.${b64urlEncode(sig)}`;
}

/**
 * Verify a token. Returns { recipientHash, category } or throws.
 * @param {object} opts
 * @param {string} opts.token
 * @param {string} opts.secret
 * @param {string} [opts.secretPrevious] - overlap-window key during rotation
 */
export async function verifyUnsubscribeToken({ token, secret, secretPrevious }) {
  if (typeof token !== "string" || !token.includes(".")) throw new Error("malformed_token");
  const [payloadB64, sigB64] = token.split(".");
  if (!payloadB64 || !sigB64) throw new Error("malformed_token");

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(b64urlDecode(payloadB64)));
  } catch {
    throw new Error("malformed_payload");
  }
  if (payload?.v !== TOKEN_VERSION) throw new Error("unknown_token_version");
  if (typeof payload?.h !== "string" || payload.h.length !== 64) throw new Error("missing_recipient_hash");
  if (!KNOWN_CATEGORIES.has(payload?.c)) throw new Error("unknown_category");
  if (typeof payload?.exp !== "number") throw new Error("missing_exp");
  if (payload.exp < Math.floor(Date.now() / 1000)) throw new Error("token_expired");

  const provided = b64urlDecode(sigB64);
  for (const s of [secret, secretPrevious]) {
    if (!s) continue;
    const expected = await hmacSha256(s, payloadB64);
    if (constantTimeEqualBytes(expected, provided)) {
      return { recipientHash: payload.h, category: payload.c };
    }
  }
  throw new Error("bad_signature");
}

/**
 * Build the absolute unsubscribe URL to embed in an email footer's
 * `unsubscribe_url` param. The category drives which suppression reason
 * the click records.
 * @param {object} opts
 * @param {string} opts.secret
 * @param {string} opts.recipient        - raw email (hashed here; never embedded)
 * @param {string} [opts.category="marketing"]
 * @param {string} [opts.baseUrl="https://kyeprotocol.com"]
 * @returns {Promise<string>}
 */
export async function buildUnsubscribeUrl({ secret, recipient, category = "marketing", baseUrl = "https://kyeprotocol.com" }) {
  const h = await recipientHash(recipient);
  const token = await mintUnsubscribeToken({ secret, recipientHash: h, category });
  return `${baseUrl}/comms/unsubscribe?u=${encodeURIComponent(token)}`;
}

export { TOKEN_VERSION, KNOWN_CATEGORIES, DEFAULT_TTL_SECONDS };
