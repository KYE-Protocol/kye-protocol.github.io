/**
 * Cloudflare Pages Function — /api/expert-review
 *
 * Replaces the prior client-only "open GitHub Discussions in new tab"
 * flow on /expert-wall.html with a real submit + list backend.
 *
 * POST  /api/expert-review            — submit a review (anonymous IP rate-limited)
 * GET   /api/expert-review?status=published   — list published reviews (public)
 * GET   /api/expert-review?status=pending     — list pending (auth required, owners only)
 * PATCH /api/expert-review/:id        — moderate (auth required)
 *
 * Storage: D1 binding `KYE_DB` with schema:
 *   CREATE TABLE expert_reviews (
 *     id           TEXT PRIMARY KEY,        -- ulid
 *     submitted_at TEXT NOT NULL,           -- ISO-8601
 *     name         TEXT NOT NULL,
 *     role         TEXT NOT NULL,
 *     affiliation  TEXT NOT NULL,
 *     artefact     TEXT NOT NULL,
 *     review_text  TEXT NOT NULL,
 *     verdict      TEXT NOT NULL,           -- approved|approved_with_suggestions|changes_requested|under_discussion
 *     status       TEXT NOT NULL DEFAULT 'pending',  -- pending|published|rejected
 *     moderated_by TEXT,                    -- KYEID of moderator (when status != pending)
 *     moderated_at TEXT,
 *     ip_hash      TEXT NOT NULL,           -- one-way derived bucket id for rate limiting; never the raw IP
 *     audit_event_id TEXT NOT NULL          -- foreign reference to the AI Call Ledger entry emitted on submission
 *   );
 *   CREATE INDEX expert_reviews_status_published_idx ON expert_reviews(status, submitted_at);
 *
 * Rate limiting: per ip_hash, 3 submissions / 24h. Honeypot field `website`.
 *
 * When the D1 binding is absent (preview env / not yet provisioned), the
 * function falls back to "501 not_provisioned" with a clear hint — same
 * pattern as the email binding in contact.js. Real wiring lives in
 * `private/runtime/d1/migrations/009_expert_reviews.sql`.
 */

const RATE = { window_h: 24, max: 3 };
const MAX_REVIEW_LEN = 6000;
const VERDICTS = new Set([
  "approved",
  "approved_with_suggestions",
  "changes_requested",
  "under_discussion",
]);

function jsonResponse(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...extra },
  });
}

function badRequest(error, hint) {
  return jsonResponse({ ok: false, error, hint }, 400);
}

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function ulid() {
  const t = Date.now().toString(36).padStart(10, "0").toUpperCase();
  const r = crypto.getRandomValues(new Uint8Array(10));
  const rs = Array.from(r)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return (t + rs).slice(0, 26);
}

import { dispatchComms } from "./_lib/comms-dispatch.js";
import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emitAuditEvent(env, payload) {
  // Best-effort emit to the AI Call Ledger (Queue binding `KYE_AUDIT`).
  // The audit event itself is the source of truth; the row in
  // expert_reviews holds a reference to it. If the queue binding is
  // absent (early/preview), we synthesise an id and log to console so
  // the submit path doesn't fail. This satisfies the "every privileged
  // action emits a kye.evidence.audit_event.v1" rule from §17 / §18.
  const eventId = ulid();
  const evt = {
    schema: "kye.evidence.audit_event.v1",
    id: eventId,
    actor: payload.actor,
    action: payload.action,
    resource: payload.resource,
    outcome: payload.outcome,
    detail: payload.detail || {},
    emitted_at: new Date().toISOString(),
  };
  try {
    if (env.KYE_AUDIT && typeof env.KYE_AUDIT.send === "function") {
      env.KYE_AUDIT.send(evt);
    } else {
      console.log("audit_event (no queue binding)", JSON.stringify(evt));
    }
  } catch (e) {
    console.warn("audit emit failed:", String(e?.message || e));
  }
  return eventId;
}

async function rateLimitCheck(env, ipHash) {
  if (!env.KYE_DB) return { ok: true };
  const cutoff = new Date(Date.now() - RATE.window_h * 3600 * 1000).toISOString();
  const { results } = await env.KYE_DB.prepare(
    "SELECT COUNT(*) AS n FROM expert_reviews WHERE ip_hash = ? AND submitted_at >= ?",
  )
    .bind(ipHash, cutoff)
    .all();
  const n = results?.[0]?.n ?? 0;
  if (n >= RATE.max) {
    return { ok: false, retry_after_seconds: RATE.window_h * 3600 };
  }
  return { ok: true };
}

// The expert_reviews schema is applied via the D1 migration (wrangler).
// linkedin_url is an optional later addition — add it idempotently
// (same self-heal pattern as moderator_note) so a pre-migration column
// gap never breaks submit or listing.
async function ensureLinkedinColumn(env) {
  try {
    await env.KYE_DB.prepare(`ALTER TABLE expert_reviews ADD COLUMN linkedin_url TEXT`).run();
  } catch (_) { /* column already exists */ }
}

// LinkedIn deep-link validation. OPTIONAL field. Host-anchored to
// linkedin.com over https only — we store a plain link, never fetch
// the profile or its photo. Returns the trimmed URL, or null.
function normalizeLinkedin(raw) {
  const v = String(raw || "").trim();
  if (!v) return { ok: true, value: null };
  if (v.length > 300 ||
      !/^https:\/\/([a-z]{2}\.|www\.)?linkedin\.com\/(in|pub)\/[A-Za-z0-9%._-]+\/?$/i.test(v)) {
    return { ok: false };
  }
  return { ok: true, value: v };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";

  let payload;
  try {
    const ct = request.headers.get("content-type") || "";
    payload = ct.includes("application/json")
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
  } catch {
    return badRequest("invalid_body");
  }

  if (payload.website) {
    return jsonResponse({ ok: true, ignored: "honeypot" });
  }

  const required = ["name", "role", "affiliation", "email", "artefact", "review_text", "verdict"];
  for (const f of required) {
    if (!payload[f] || String(payload[f]).trim().length === 0) {
      return badRequest(`missing_field:${f}`);
    }
  }
  // Email must be syntactically valid — basic RFC 5322 surface check
  // matching the HTML5 input[type=email] grammar. We DO NOT verify
  // deliverability here (that happens via the kye-mail-sender Worker on
  // first ack).
  const submitterEmailRaw = String(payload.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submitterEmailRaw) || submitterEmailRaw.length > 320) {
    return badRequest("invalid_email", "Provide a valid email address (max 320 chars). We use this to send your thank-you and embed code.");
  }
  if (!VERDICTS.has(String(payload.verdict))) {
    return badRequest("invalid_verdict", `must be one of: ${[...VERDICTS].join(", ")}`);
  }
  const reviewText = String(payload.review_text).trim();
  if (reviewText.length > MAX_REVIEW_LEN) {
    return badRequest("review_too_long", `max ${MAX_REVIEW_LEN} chars`);
  }
  const linkedinCheck = normalizeLinkedin(payload.linkedin);
  if (!linkedinCheck.ok) {
    return badRequest("invalid_linkedin", "LinkedIn must be a public profile URL, e.g. https://www.linkedin.com/in/your-handle");
  }
  const linkedinUrl = linkedinCheck.value;

  if (!env.KYE_DB) {
    return jsonResponse(
      {
        ok: false,
        error: "not_provisioned",
        hint: "D1 binding KYE_DB is not yet attached. Run private/runtime/d1/migrations/009_expert_reviews.sql against the kye-protocol D1 instance, then attach as KYE_DB in wrangler.toml / Pages project settings.",
      },
      503,
    );
  }

  // Schema authority: `private/runtime/d1/migrations/009_expert_reviews.sql`
  // is the SINGLE source of truth for the `expert_reviews` and
  // `expert_review_audit` tables. The previous runtime CREATE TABLE
  // self-heal was a competing definition — removed as part of the
  // zero-competing-systems consolidation. Apply migrations via
  // `wrangler d1 migrations apply kye-protocol` before deploying.

  const daySalt = new Date().toISOString().slice(0, 10);
  const ipHash = await sha256Hex(`${ip}|${daySalt}|expert-wall`);
  const rl = await rateLimitCheck(env, ipHash);
  if (!rl.ok) {
    return jsonResponse(
      { ok: false, error: "rate_limited", retry_after_seconds: rl.retry_after_seconds },
      429,
      { "retry-after": String(rl.retry_after_seconds) },
    );
  }

  const id = ulid();
  const submittedAt = new Date().toISOString();

  const auditId = emitAuditEvent(env, {
    actor: { kyeid: `kye:person:public:reviewer:${ipHash.slice(0, 12)}`, name: payload.name },
    action: "expert-review:submit",
    resource: `expert-wall:${payload.artefact}`,
    outcome: "accepted_pending_moderation",
    detail: { review_id: id, verdict: payload.verdict },
  });

  // submitter_email column lives in migration 009_expert_reviews.sql
  // (the single schema authority). No runtime ALTER needed.

  // submitterEmailRaw was already validated above (now required).
  const submitterEmail = submitterEmailRaw;

  await ensureLinkedinColumn(env);

  try {
    await env.KYE_DB.prepare(
      `INSERT INTO expert_reviews
       (id, submitted_at, name, role, affiliation, submitter_email, artefact, review_text, verdict, status, ip_hash, audit_event_id, linkedin_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
    )
      .bind(
        id,
        submittedAt,
        String(payload.name).trim(),
        String(payload.role).trim(),
        String(payload.affiliation).trim(),
        submitterEmail,
        String(payload.artefact).trim(),
        reviewText,
        String(payload.verdict),
        ipHash,
        auditId,
        linkedinUrl,
      )
      .run();
  } catch (e) {
    // Surface the actual cause to the client so the form can render an
    // actionable hint instead of the prior generic "Submission failed."
    // Hint is truncated to keep stack traces / DB internals out of the
    // public response body.
    return jsonResponse(
      {
        ok: false,
        error: "insert_failed",
        hint: String(e?.message || e).slice(0, 200),
        review_id: id,
      },
      500,
    );
  }

  // Notify the moderation queue inbox with one-click action buttons.
  // Both buttons carry HMAC-signed tokens (workflow_id =
  // `kye:expert-review:<id>`, action ∈ {approve, reject}) minted via
  // the canonical `renderAdminActionButtons` helper — same lib every
  // admin domain uses. Buttons land on the single canonical dispatcher
  // at admin.kyeprotocol.com/email-action, which verifies, enforces
  // single-use, then applies inline for the expert-review domain
  // (UPDATE expert_reviews → render confirmation page).
  // §0: removed the parallel EXPERT_ACTION_SECRET + expert-action-token.js
  // pair — there is exactly one email-action token system, end-to-end.
  if (env.MAIL && env.KYE_EMAIL_ACTION_SECRET_CURRENT) {
    try {
      const safeName       = String(payload.name).trim().slice(0, 200);
      const safeRole       = String(payload.role).trim().slice(0, 200);
      const safeAffil      = String(payload.affiliation).trim().slice(0, 200);
      const safeArtefact   = String(payload.artefact).trim().slice(0, 200);
      const verdictLabel   = String(payload.verdict).replace(/_/g, " ");

      const { html: actionsHtml, text: actionsText } = await renderAdminActionButtons({
        env,
        workflow_id: `kye:expert-review:${id}`,
        primary:   { action: "approve", label: "Approve & publish" },
        secondary: { action: "reject",  label: "Reject" },
        adminPanelUrl: "https://admin.kyeprotocol.com/expert-reviews.html",
      });

      // Mail to operator inbox (m.marandi@gmail.com is verified as a CF
      // Email destination; experts@kyeprotocol.com was the prior default
      // but has no routing rule on the zone, so CF Email Sending silently
      // dropped every notification). Override via EXPERT_NOTIFY_ADDR env
      // var on the Pages project when you wire a dedicated mailbox.
      // §38 Comms Engine — canonical expert-review.brief.v1.
      const briefFields = [
        ["Reviewer", safeName],
        ["Role", safeRole],
        ["Affiliation", safeAffil],
        ["LinkedIn", linkedinUrl || "—"],
        ["Artefact", safeArtefact],
        ["Verdict", verdictLabel],
      ];
      const briefFieldsHtml = briefFields
        .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(String(v))}</strong></td></tr>`)
        .join("");
      const briefFieldsText = briefFields.map(([k, v]) => `  ${k}: ${v}`).join("\n");
      const dispatchAdmin = await dispatchComms(env, {
        template_id: "expert-review.brief.v1",
        to: [env.EXPERT_NOTIFY_ADDR || "info@kyeprotocol.com"],
        params: {
          topic: safeArtefact,
          name: safeName,
          organisation: safeAffil,
          fields_html: briefFieldsHtml,
          fields_text: briefFieldsText,
          actions_html: actionsHtml,
          actions_text: actionsText,
        },
        idempotency_key: `expert-review:${id}:brief`,
      });
      const mailResp = { ok: dispatchAdmin.ok, status: dispatchAdmin.status || (dispatchAdmin.ok ? 200 : 502), text: async () => JSON.stringify(dispatchAdmin) };
      if (!mailResp.ok) {
        const bodyText = await mailResp.text().catch(() => "");
        // Persist the mail failure in audit so we don't fail-silent.
        await env.KYE_DB.prepare(
          `INSERT INTO expert_review_audit
             (id, review_id, action, actor, at, notes)
             VALUES (?, ?, 'mail_failed', 'system', ?, ?)`,
        ).bind(
          `audit_${crypto.randomUUID()}`,
          id,
          new Date().toISOString(),
          JSON.stringify({ status: mailResp.status, body: bodyText.slice(0, 800) }),
        ).run().catch(() => {});
        console.error("expert-review mail failed", mailResp.status, bodyText);
      }
    } catch (e) {
      // Submission row already persisted — mail failure must not block it.
      // We log to audit AND console so the moderator can still act.
      const msg = e?.message || String(e);
      await env.KYE_DB.prepare(
        `INSERT INTO expert_review_audit
           (id, review_id, action, actor, at, notes)
           VALUES (?, ?, 'mail_exception', 'system', ?, ?)`,
      ).bind(
        `audit_${crypto.randomUUID()}`,
        id,
        new Date().toISOString(),
        msg.slice(0, 800),
      ).run().catch(() => {});
      console.error("expert-review notification failed", msg);
    }
  }

  // Acknowledge the submitter via the §38 Comms Engine — canonical
  // expert-review.applicant-ack.v1. Background, fail-soft: the
  // submission row is already persisted, so an ack-mail failure must
  // never block or fail the response. The recognition copy (benefits,
  // embed snippet, what-happens-next) lives in the canonical
  // body.expert-review-applicant-ack block — the handler only passes
  // params, it does not author email markup (§38 red line).
  if (env.MAIL) {
    try {
      const safeName = String(payload.name).trim().slice(0, 200);
      const safeArtefact = String(payload.artefact).trim().slice(0, 200);

      const dispatchAck = await dispatchComms(env, {
        template_id: "expert-review.applicant-ack.v1",
        to: [submitterEmail],
        params: { name: safeName, brief_id: id, topic: safeArtefact },
        idempotency_key: `expert-review:${id}:applicant-ack`,
      });
      if (!dispatchAck.ok) {
        await env.KYE_DB.prepare(
          `INSERT INTO expert_review_audit (id, review_id, action, actor, at, notes) VALUES (?, ?, 'ack_mail_failed', 'system', ?, ?)`,
        ).bind(
          `audit_${crypto.randomUUID()}`,
          id,
          new Date().toISOString(),
          JSON.stringify({ dispatch: dispatchAck, to: submitterEmail }).slice(0, 800),
        ).run().catch(() => {});
      } else {
        await env.KYE_DB.prepare(
          `INSERT INTO expert_review_audit (id, review_id, action, actor, at, notes) VALUES (?, ?, 'ack_mail_sent', 'system', ?, ?)`,
        ).bind(
          `audit_${crypto.randomUUID()}`,
          id,
          new Date().toISOString(),
          submitterEmail,
        ).run().catch(() => {});
      }
    } catch (e) {
      console.error("expert-review submitter ack failed", e?.message || String(e));
    }
  }

  return jsonResponse({
    ok: true,
    id,
    status: "pending",
    message:
      "Thanks. Your review is queued for moderation. Check your inbox — we just sent your receipt with the embed code and what you unlock when published.",
  });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "published";
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 200);

  if (status !== "published") {
    // Moderation listing (pending / rejected) requires owners-only
    // authentication. The auth layer lives in admin.kyeprotocol.com;
    // until that doc lands (08-APPS-DASHBOARDS update), we refuse.
    return jsonResponse(
      {
        ok: false,
        error: "auth_required",
        hint: "Moderation listing is owners-only. Authenticate via admin.kyeprotocol.com.",
      },
      401,
    );
  }

  if (!env.KYE_DB) {
    // Graceful empty list — the page still renders with "no reviews
    // yet" rather than crashing. Mirrors the contact.js degraded path.
    return jsonResponse({ ok: true, items: [], not_provisioned: true });
  }

  await ensureLinkedinColumn(env);

  const { results } = await env.KYE_DB.prepare(
    `SELECT id, submitted_at, name, role, affiliation, artefact, review_text, verdict, linkedin_url
     FROM expert_reviews
     WHERE status = 'published'
     ORDER BY submitted_at DESC
     LIMIT ?`,
  )
    .bind(limit)
    .all();

  return jsonResponse({
    ok: true,
    items: (results || []).map((r) => ({
      id: r.id,
      submitted_at: r.submitted_at,
      name: r.name,
      role: r.role,
      affiliation: r.affiliation,
      artefact: r.artefact,
      review_text: r.review_text,
      verdict: r.verdict,
      linkedin: r.linkedin_url || "",
    })),
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "https://kyeprotocol.com",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "86400",
    },
  });
}
