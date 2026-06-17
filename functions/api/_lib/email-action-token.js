/**
 * Canonical HMAC-signed email-action token library.
 *
 * Constitution §27 §4 (Dual-Channel Admin) + §27 §7 (Email-Action
 * Token). The platform-wide default for any admin decision that
 * needs to be one-clickable from email.
 *
 * Schema: kye.commercial.email_action_token.v1 — but the same shape
 * is used for every admin domain (commercial-lifecycle, expert
 * review, consultant approval, key rotation, deploy gate, etc.).
 *
 * Token format:
 *
 *   base64url(JSON{workflow_id, action, exp, kid, nonce}) + "." +
 *   base64url(HMAC-SHA256(payload_b64, secret))
 *
 * - workflow_id  — opaque ID of the row this action applies to
 *                  (kye:commercial-workflow:... | kye:expert-review:...
 *                  | kye:consultant:... etc). Bound; can't be swapped.
 * - action       — bounded action string (approve | reject | activate
 *                  | refund | reissue | mark_paid | cancel | grant |
 *                  revoke | deny | sign | publish | rotate). Bound to
 *                  the token; a stolen approve link cannot be reused
 *                  as a reject.
 * - exp          — unix-seconds expiry. Default 7 days.
 * - kid          — signing-key ID. Lets us rotate the symmetric secret
 *                  without invalidating in-flight tokens.
 * - nonce        — random 16-32 hex chars. Used as the single-use key
 *                  in the email_action_token_used D1 table.
 *
 * Single-use enforcement: callers MUST insert `sha256(token)` into
 * `email_action_token_used` before processing. The table has a
 * UNIQUE constraint on the hash; second use fails on insert.
 *
 * Two environment variables (set on BOTH kye-protocol and kye-admin
 * Pages projects; rotation policy: every 90 days):
 *
 *   KYE_EMAIL_ACTION_SECRET_CURRENT   — primary signing key
 *   KYE_EMAIL_ACTION_SECRET_PREVIOUS  — previous key, kept during
 *                                       overlap window (verify-only)
 *
 * The current-key kid is `current`; previous-key kid is `previous`.
 */

const TOKEN_VERSION = "v1";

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

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}

function randomNonce(bytes = 16) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a).map(b => b.toString(16).padStart(2, "0")).join("");
}

const DEFAULT_TTL_SECONDS = {
  approve:     7 * 24 * 60 * 60,
  reject:      7 * 24 * 60 * 60,
  // request_changes is the canonical persona-intake secondary action (every
  // trainer/partner/auditor/foundry/subscriber/poc/engage-access admin email
  // mints an approve + request_changes pair via renderAdminActionButtons) and
  // is in the admin queue-handler ALLOWED_ACTIONS set. It was missing here, so
  // every persona-intake admin-email mint threw unknown_action:request_changes
  // → HTTP 500. Added to close that wiring gap (modal-wiring §0.29).
  request_changes: 7 * 24 * 60 * 60,
  activate:   30 * 24 * 60 * 60,
  refund:     60 * 24 * 60 * 60,
  reissue:    14 * 24 * 60 * 60,
  mark_paid:  30 * 24 * 60 * 60,
  cancel:     14 * 24 * 60 * 60,
  grant:       7 * 24 * 60 * 60,
  revoke:     30 * 24 * 60 * 60,
  deny:        7 * 24 * 60 * 60,
  sign:        7 * 24 * 60 * 60,
  publish:     7 * 24 * 60 * 60,
  rotate:      7 * 24 * 60 * 60,
};

const KNOWN_ACTIONS = new Set(Object.keys(DEFAULT_TTL_SECONDS));

function ttlFor(action, override) {
  if (typeof override === "number" && override > 0) return override;
  return DEFAULT_TTL_SECONDS[action] ?? 7 * 24 * 60 * 60;
}

/**
 * Mint a one-click action token.
 *
 * @param {object}   opts
 * @param {object}   opts.env             - Worker env with KYE_EMAIL_ACTION_SECRET_CURRENT
 * @param {string}   opts.workflow_id     - row ID this action targets
 * @param {string}   opts.action          - bounded action string (see KNOWN_ACTIONS)
 * @param {number}   [opts.ttlSeconds]    - override default TTL
 * @returns {Promise<string>} the token string
 */
export async function mintEmailActionToken({ env, workflow_id, action, ttlSeconds }) {
  if (!env?.KYE_EMAIL_ACTION_SECRET_CURRENT) throw new Error("email_action_secret_missing");
  if (typeof workflow_id !== "string" || workflow_id.length < 3) throw new Error("invalid_workflow_id");
  if (!KNOWN_ACTIONS.has(action)) throw new Error(`unknown_action:${action}`);

  const payload = {
    workflow_id,
    action,
    exp: Math.floor(Date.now() / 1000) + ttlFor(action, ttlSeconds),
    kid: "current",
    nonce: randomNonce(),
  };
  const payloadB64 = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSha256(env.KYE_EMAIL_ACTION_SECRET_CURRENT, payloadB64);
  return `${payloadB64}.${b64urlEncode(sig)}`;
}

/**
 * Verify a token. Returns the decoded payload on success; throws otherwise.
 *
 * Caller MUST also enforce single-use by inserting `sha256(token)` into
 * the `email_action_token_used` D1 table. This library does NOT touch D1
 * — it's a pure crypto utility so it can be unit-tested without bindings.
 *
 * @param {object} opts
 * @param {object} opts.env   - Worker env with both secrets
 * @param {string} opts.token - the token string from the URL
 * @returns {Promise<{ workflow_id: string, action: string, exp: number, kid: string, nonce: string }>}
 */
export async function verifyEmailActionToken({ env, token }) {
  if (typeof token !== "string" || !token.includes(".")) throw new Error("malformed_token");
  const [payloadB64, sigB64] = token.split(".");
  if (!payloadB64 || !sigB64) throw new Error("malformed_token");

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(b64urlDecode(payloadB64)));
  } catch {
    throw new Error("malformed_payload");
  }

  if (typeof payload?.workflow_id !== "string") throw new Error("missing_workflow_id");
  if (typeof payload?.action !== "string") throw new Error("missing_action");
  if (typeof payload?.exp !== "number") throw new Error("missing_exp");
  if (typeof payload?.kid !== "string") throw new Error("missing_kid");
  if (typeof payload?.nonce !== "string") throw new Error("missing_nonce");

  if (!KNOWN_ACTIONS.has(payload.action)) throw new Error("unknown_action");
  if (payload.exp < Math.floor(Date.now() / 1000)) throw new Error("token_expired");

  // Resolve the right secret by kid.
  let secret;
  if (payload.kid === "current") {
    secret = env?.KYE_EMAIL_ACTION_SECRET_CURRENT;
  } else if (payload.kid === "previous") {
    secret = env?.KYE_EMAIL_ACTION_SECRET_PREVIOUS;
  } else {
    throw new Error(`unknown_kid:${payload.kid}`);
  }
  if (!secret) throw new Error(`secret_missing_for_kid:${payload.kid}`);

  const expected = await hmacSha256(secret, payloadB64);
  const provided = b64urlDecode(sigB64);
  if (!constantTimeEqualBytes(expected, provided)) throw new Error("bad_signature");

  return payload;
}

/**
 * Compute the canonical hash that callers should INSERT into
 * `email_action_token_used` for single-use enforcement.
 *
 * @param {string} token
 * @returns {Promise<string>} hex SHA-256 of the whole token string
 */
export async function tokenHash(token) {
  return sha256Hex(token);
}

/**
 * Build the absolute admin URL to consume this token. The handler on
 * admin.kyeprotocol.com routes (action, workflow_id) to the right
 * canonical handler.
 *
 * @param {object} opts
 * @param {string} opts.token
 * @param {string} [opts.baseUrl] - default https://admin.kyeprotocol.com
 * @returns {string}
 */
export function buildEmailActionURL({ token, baseUrl = "https://admin.kyeprotocol.com" }) {
  return `${baseUrl}/email-action?token=${encodeURIComponent(token)}`;
}

export { TOKEN_VERSION, KNOWN_ACTIONS, DEFAULT_TTL_SECONDS };
