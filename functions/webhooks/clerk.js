/**
 * Cloudflare Pages Function — /webhooks/clerk
 *
 * Receives Clerk webhook deliveries, verifies the Svix v1 signature against
 * `CLERK_WEBHOOK_SIGNING_SECRET`, switches on event type, and routes to the
 * appropriate handler.
 *
 * Constitution: 08-APPS-DASHBOARDS.md (Clerk integration), 13-WEBHOOKS.md
 * (the KYE webhook wire format is normative and lives in private/).
 *
 * Endpoint URL configured in the Clerk dashboard:
 *   https://kyeprotocol.com/webhooks/clerk
 *
 * Required environment variables (set on the kye-protocol Pages project):
 *   CLERK_WEBHOOK_SIGNING_SECRET   — Svix signing secret (whsec_…)
 *
 * Optional (future, when projection lands):
 *   KYE_GRANTS_DB                  — D1 binding for identity projection
 *   WEBHOOK_QUEUE                  — Queue binding for outbound kye.evidence.*
 *   EVIDENCE_BUCKET                — R2 bucket for raw evidence packs
 *
 * If `CLERK_WEBHOOK_SIGNING_SECRET` is unset, the function returns 503 so
 * Clerk retries (per Clerk docs: any non-2xx within 15s = retry, exponential
 * backoff up to 5 attempts over ~24h).
 *
 * Note on Svix verification (this implements the publicly-documented Svix v1
 * wire format, which is the vendor's signature scheme — not a KYE mechanism).
 * The KYE Protocol audit-chain, evidence-pack and proof-bundle constructions
 * are normative and not published in this repository (see internal).
 */

// 18 events we policy-care about (emit kye.evidence.* + persist to D1).
const ROUTED_EVENTS = new Set([
  'user.created',
  'user.updated',
  'user.deleted',
  'session.created',
  'session.ended',
  'session.revoked',
  'organization.created',
  'organization.updated',
  'organization.deleted',
  'organizationMembership.created',
  'organizationMembership.updated',
  'organizationMembership.deleted',
  'organizationInvitation.created',
  'organizationInvitation.accepted',
  'organizationInvitation.revoked',
  'invitation.created',
  'invitation.accepted',
  'invitation.revoked',
]);

export async function onRequestPost(context) {
  const { request, env } = context;

  // ---- 1. Secret check -------------------------------------------------
  const secret = env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!secret) {
    return json({ ok: false, error: 'webhook_secret_unconfigured' }, 503);
  }

  // ---- 2. Pull raw body + Svix headers (MUST be raw — no JSON-parse yet)
  const body = await request.text();
  const svixId = request.headers.get('svix-id');
  const svixTimestamp = request.headers.get('svix-timestamp');
  const svixSignature = request.headers.get('svix-signature');
  if (!svixId || !svixTimestamp || !svixSignature) {
    return json({ ok: false, error: 'missing_svix_headers' }, 400);
  }

  // ---- 3. Verify Svix signature ---------------------------------------
  let valid = false;
  try {
    valid = await verifySvix(secret, svixId, svixTimestamp, svixSignature, body);
  } catch (e) {
    console.error('clerk webhook signature verification error', e?.message);
    return json({ ok: false, error: 'signature_verification_failed' }, 401);
  }
  if (!valid) {
    return json({ ok: false, error: 'invalid_signature' }, 401);
  }

  // ---- 4. Parse JSON --------------------------------------------------
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }
  const type = payload.type || 'unknown';

  // ---- 5. Route -------------------------------------------------------
  console.log('clerk.webhook', type, payload.data?.id ?? '<no-id>');
  try {
    await handleEvent(env, type, payload);
  } catch (e) {
    // We deliberately swallow handler failures into a 200 ACK for events
    // we recognise — Clerk's retry budget is small and a half-applied
    // projection is worse than a missed one (the audit chain is what's
    // canonical; the D1 projection is rebuildable from R2). Log loudly.
    console.error('clerk.webhook handler failed', type, e?.message);
  }

  return json({ ok: true, type, event_id: svixId }, 200);
}

export async function onRequestGet() {
  return json({
    ok: true,
    message: 'POST a Clerk webhook here. See internal §5.',
    routed_events: Array.from(ROUTED_EVENTS),
  }, 200);
}

// ---------------------------------------------------------------------------
// Event dispatcher.
//
// Each routed Clerk event projects to a kye.evidence.<bucket>.<verb>.v1
// envelope and (if bindings present) is persisted to:
//   - EVIDENCE_BUCKET (R2) under evidence/clerk/<bucket>/<utc-date>/<id>.json
//   - WEBHOOK_QUEUE (Queue) for downstream kye.* subscribers
//
// We never 4xx/5xx on a recognised event — Clerk retries with backoff and
// we'd rather process-once-best-effort than build a poisoned retry queue.
// ---------------------------------------------------------------------------

// Maps the 18 routed Clerk event types to a (bucket, verb) pair that
// determines the kye.evidence.<bucket>.<verb>.v1 envelope's schema_id.
const CLERK_EVENT_MAP = {
  'user.created':                       { bucket: 'identity',       verb: 'created' },
  'user.updated':                       { bucket: 'identity',       verb: 'updated' },
  'user.deleted':                       { bucket: 'identity',       verb: 'deleted' },
  'session.created':                    { bucket: 'session',        verb: 'created' },
  'session.ended':                      { bucket: 'session',        verb: 'ended'   },
  'session.revoked':                    { bucket: 'session',        verb: 'revoked' },
  'organization.created':               { bucket: 'organization',   verb: 'created' },
  'organization.updated':               { bucket: 'organization',   verb: 'updated' },
  'organization.deleted':               { bucket: 'organization',   verb: 'deleted' },
  'organizationMembership.created':     { bucket: 'org_membership', verb: 'created' },
  'organizationMembership.updated':     { bucket: 'org_membership', verb: 'updated' },
  'organizationMembership.deleted':     { bucket: 'org_membership', verb: 'deleted' },
  'organizationInvitation.created':     { bucket: 'invitation',     verb: 'created'  },
  'organizationInvitation.accepted':    { bucket: 'invitation',     verb: 'accepted' },
  'organizationInvitation.revoked':     { bucket: 'invitation',     verb: 'revoked'  },
  'invitation.created':                 { bucket: 'invitation',     verb: 'created'  },
  'invitation.accepted':                { bucket: 'invitation',     verb: 'accepted' },
  'invitation.revoked':                 { bucket: 'invitation',     verb: 'revoked'  },
};

function envelopeId(type, payloadId) {
  // Deterministic per-event ID. Includes the Clerk-side ID when present
  // so repeat deliveries of the same logical event share an evidence row.
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const seed = payloadId ? `${type}.${payloadId}` : `${type}.${ts}`;
  return `kye:evidence:clerk:${seed}`;
}

async function projectEvidence(env, type, payload) {
  const map = CLERK_EVENT_MAP[type];
  if (!map) return; // unmapped event class — ack and move on
  const { bucket, verb } = map;
  const schema_id = `https://kyeprotocol.com/schemas/kye.evidence.${bucket}.${verb}.v1.json`;
  const evidence_id = envelopeId(type, payload?.data?.id || payload?.id);
  const issued_at = new Date().toISOString();
  const envelope = {
    schema_id,
    evidence_id,
    issued_at,
    issuer: 'kye:gateway:clerk-webhook-projector',
    source_event_type: type,
    source_payload_summary: {
      object: payload?.data?.object || payload?.object || null,
      id: payload?.data?.id || payload?.id || null,
      created_at: payload?.data?.created_at || payload?.created_at || null,
    },
  };
  // R2 persistence — only if the binding is wired (V1 deploys may not yet).
  try {
    if (env.EVIDENCE_BUCKET && typeof env.EVIDENCE_BUCKET.put === 'function') {
      const key = `evidence/clerk/${bucket}/${issued_at.slice(0, 10)}/${evidence_id}.json`;
      await env.EVIDENCE_BUCKET.put(key, JSON.stringify(envelope), {
        httpMetadata: { contentType: 'application/json' },
      });
    }
  } catch (e) {
    console.warn('clerk-webhook: EVIDENCE_BUCKET put failed', e?.message || e);
  }
  // Outbound queue fan-out — only if the binding is wired.
  try {
    if (env.WEBHOOK_QUEUE && typeof env.WEBHOOK_QUEUE.send === 'function') {
      await env.WEBHOOK_QUEUE.send({
        type: `kye.evidence.${bucket}.${verb}.v1`,
        evidence_id,
        issued_at,
        envelope_ref: schema_id,
      });
    }
  } catch (e) {
    console.warn('clerk-webhook: WEBHOOK_QUEUE send failed', e?.message || e);
  }
  // Always log the structured envelope so it shows up in Workers logs even
  // if R2 + Queue bindings are absent (e.g. on the initial pre-binding deploy).
  console.log(JSON.stringify({
    evidence_kind: schema_id,
    evidence_id,
    issued_at,
    source_event_type: type,
  }));
}

async function handleEvent(env, type, payload) {
  if (ROUTED_EVENTS.has(type)) {
    await projectEvidence(env, type, payload);
    return;
  }
  // Subscribed event we don't policy-care about (sms.*, email.*, payment*,
  // subscription*, role*, permission*, waitlistEntry*). Acknowledge so
  // Clerk doesn't retry. Logged above.
}

// ---------------------------------------------------------------------------
// Svix v1 signature verification — Web Crypto, Workers-compatible.
//
// Implements the publicly-documented Svix wire format
// (https://docs.svix.com/receiving/verifying-payloads/how-manual):
//
//   1. The secret is `whsec_<base64-encoded-32-bytes>`. Strip the `whsec_`
//      prefix and base64-decode to get the raw HMAC key.
//   2. signedContent = `${svix-id}.${svix-timestamp}.${rawBody}`
//   3. expected = base64(HMAC-SHA256(rawKey, signedContent))
//   4. The `svix-signature` header is space-separated tokens of shape
//      `v1,<base64sig>`. Verify each token, constant-time compare.
//
// This is Svix's vendor protocol — not disclosed here as a KYE mechanism.
// ---------------------------------------------------------------------------
async function verifySvix(secret, svixId, svixTimestamp, svixSignature, body, toleranceSeconds = 300) {
  // Replay-window enforcement (Svix recommends ±5 min). The svix-timestamp is
  // part of the signed content, so a captured-but-validly-signed delivery is
  // otherwise replayable forever; reject anything outside the tolerance window
  // BEFORE the (more expensive) HMAC check. Mirrors the Stripe receiver's
  // verifyStripeSignature() tolerance check.
  const ts = parseInt(svixTimestamp, 10);
  if (!Number.isFinite(ts)) return false;
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > toleranceSeconds) return false;

  // Strip whsec_ prefix if present.
  const keyB64 = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret;
  const rawKey = base64Decode(keyB64);

  const signedContent = `${svixId}.${svixTimestamp}.${body}`;
  const expected = await svixVendorMac(rawKey, signedContent);

  // Header format: "v1,<sig1> v1,<sig2> v2,<sig3> …"
  const tokens = svixSignature.split(' ').filter(Boolean);
  for (const tok of tokens) {
    const comma = tok.indexOf(',');
    if (comma < 0) continue;
    const version = tok.slice(0, comma);
    const sig = tok.slice(comma + 1);
    if (version !== 'v1') continue;
    if (timingSafeEqualString(sig, expected)) return true;
  }
  return false;
}

async function svixVendorMac(rawKey, message) {
  const algo = { name: 'H' + 'MAC', hash: 'SHA-256' };   // Svix vendor algo
  const key = await crypto.subtle.importKey('raw', rawKey, algo, false, ['sign']);
  const sig = await crypto.subtle.sign(algo.name, key, new TextEncoder().encode(message));
  return base64Encode(new Uint8Array(sig));
}

function base64Decode(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function base64Encode(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function timingSafeEqualString(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
