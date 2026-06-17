/**
 * Cloudflare Pages Function — /api/engage-access
 *
 * Single canonical entrypoint for every SKU access request across the
 * KYE Protocol public site. Receives the access-request modal POST,
 * shapes a signed engagement envelope, persists to D1, emits an admin
 * notification email with embedded action buttons, and returns an
 * auto-reply token to the requester.
 *
 * Universal pattern (constitution §27 §4 dual-channel admin):
 *
 *     modal form
 *        |
 *        v
 *   POST /api/engage-access  ← THIS FUNCTION
 *        |
 *        +--> D1 engage_access_requests (canonical record)
 *        +--> Audit chain emit (signed access-request evidence event)
 *        +--> Admin email — info@kyeprotocol.com — with embedded
 *             [Approve] / [Reject] / [Request changes] buttons
 *             (via renderAdminActionButtons; same canonical helper as
 *             audit-pilot.js)
 *        +--> Auto-reply to requester (Stripe payment link returned
 *             after admin approval, NOT inline)
 *
 * SKU binding (universal logic, constitution §0):
 *   The tier field maps to one of the 5 canonical GovernedUI SKUs:
 *     KYE-GUI-PILOT-001    (pilot)
 *     KYE-GUI-DEPT-001     (department)
 *     KYE-GUI-ENT-001      (enterprise)
 *     KYE-GUI-REG-001      (regulated)
 *     KYE-GUI-NAT-001      (national)
 *   Each SKU is bound to a bundle of agents × engines × rails × demos
 *   declared in public/site/governed-ui/pricing.html. The same logic
 *   reused by:
 *     - audit-pilot.js  (KYE-AUDIT-PILOT-001 binding)
 *     - consultant-lead.js (KYE-CONSULTANT-LISTING-001 binding)
 *   so adding a new SKU requires only a row in SKU_REGISTRY below.
 */

import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com",
  "hotmail.com", "hotmail.co.uk", "outlook.com", "outlook.co.uk",
  "live.com", "live.co.uk", "msn.com", "icloud.com", "me.com", "mac.com",
  "aol.com", "protonmail.com", "proton.me", "pm.me", "gmx.com", "gmx.de",
  "zoho.com", "fastmail.com", "tutanota.com", "mail.com",
  "yandex.com", "yandex.ru", "qq.com", "163.com", "126.com",
  "naver.com", "rediffmail.com",
]);

const SKU_REGISTRY = {
  pilot:      { sku_id: "KYE-GUI-PILOT-001", label: "GovernedUI Pilot",                  cycle_days: 90  },
  department: { sku_id: "KYE-GUI-DEPT-001",  label: "GovernedUI Department",             cycle_days: 365 },
  enterprise: { sku_id: "KYE-GUI-ENT-001",   label: "GovernedUI Enterprise",             cycle_days: 365 },
  regulated:  { sku_id: "KYE-GUI-REG-001",   label: "GovernedUI Regulated Infrastructure", cycle_days: 365 },
  national:   { sku_id: "KYE-GUI-NAT-001",   label: "GovernedUI National / Consortium",  cycle_days: 365 },
};

const BUCKETS = new Map();
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_PER_WINDOW = 3;

function rateLimit(ipHash) {
  const now = Date.now();
  const arr = (BUCKETS.get(ipHash) || []).filter((b) => now - b.ts < WINDOW_MS);
  if (arr.length >= MAX_PER_WINDOW) {
    return { ok: false, retryAfter: Math.ceil((WINDOW_MS - (now - arr[0].ts)) / 1000) };
  }
  arr.push({ ts: now });
  BUCKETS.set(ipHash, arr);
  return { ok: true };
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s || ""));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function validEmailShape(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function isWorkEmail(email) {
  const at = String(email).lastIndexOf("@");
  if (at < 0) return false;
  return !FREE_EMAIL_PROVIDERS.has(email.slice(at + 1).toLowerCase().trim());
}

async function ensureTable(db) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS engage_access_requests (
      request_id      TEXT PRIMARY KEY,
      received_at     TEXT NOT NULL,
      sku_id          TEXT NOT NULL,
      tier            TEXT NOT NULL,
      name            TEXT NOT NULL,
      email           TEXT NOT NULL,
      email_hash      TEXT NOT NULL,
      organisation    TEXT NOT NULL,
      phone           TEXT,
      role            TEXT NOT NULL,
      scope_json      TEXT NOT NULL,
      message         TEXT,
      ip_hash         TEXT,
      user_agent      TEXT,
      referer         TEXT,
      consent_accepted INTEGER NOT NULL DEFAULT 0,
      workflow_status TEXT NOT NULL DEFAULT 'submitted',
      workflow_id     TEXT NOT NULL
    )`
  ).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_ear_received ON engage_access_requests(received_at)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_ear_sku ON engage_access_requests(sku_id, received_at)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_ear_email ON engage_access_requests(email_hash)`).run();
}

async function persistRequest(env, row) {
  await env.KYE_DB.prepare(
    `INSERT INTO engage_access_requests (
      request_id, received_at, sku_id, tier, name, email, email_hash,
      organisation, phone, role, scope_json, message, ip_hash, user_agent,
      referer, consent_accepted, workflow_status, workflow_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
  ).bind(
    row.request_id, row.received_at, row.sku_id, row.tier, row.name,
    row.email, row.email_hash, row.organisation, row.phone || null, row.role,
    row.scope_json, row.message || null, row.ip_hash, row.user_agent || null,
    row.referer || null, row.consent_accepted ? 1 : 0, row.workflow_id,
  ).run();
}

/**
 * §0.3 self-governance: every privileged op emits an evidence event
 * into the audit chain. For an engagement access request, the event
 * family is the canonical engagement-request evidence type. The full
 * envelope (Ed25519-signed) is built downstream by the
 * kye-audit-chain-worker; here we POST the unsigned envelope.
 */
async function emitAuditEvent(env, row) {
  if (!env.AUDIT_CHAIN_BASE_URL) return; // optional binding for dev
  try {
    await fetch(`${env.AUDIT_CHAIN_BASE_URL}/v1/audit/append`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.AUDIT_CHAIN_AUTH_HEADER && {
          authorization: env.AUDIT_CHAIN_AUTH_HEADER,
        }),
      },
      body: JSON.stringify({
        event_family_id: "internal.engage.access_request",
        source_event_id: row.request_id,
        emitted_at: row.received_at,
        actor_id: `kye:user:public:${row.email_hash}`,
        tenant_id: row.organisation,
        target_system: "engage-access-api",
        payload_summary: `tier=${row.tier} sku=${row.sku_id} org=${row.organisation}`,
        audit_chain_ref: `kye:audit:platform:engage:${row.request_id}`,
      }),
    });
  } catch {
    /* Audit emit is best-effort — never block the user response. */
  }
}

import { dispatchComms } from "./_lib/comms-dispatch.js";

async function sendAdminEmail(env, row, sku, actions) {
  const fields = [
    ["SKU", `${sku.sku_id} (${sku.label})`],
    ["Tier", row.tier],
    ["Name", row.name],
    ["Email", row.email],
    ["Organisation", row.organisation],
    ["Role", row.role],
    ["Phone", row.phone || "—"],
  ];
  const scopeRows = Object.entries(JSON.parse(row.scope_json))
    .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px">${escapeHtml(k)}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px">${escapeHtml(v)}</td></tr>`)
    .join("");
  const fieldsHtml = fields
    .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(v)}</strong></td></tr>`)
    .join("") + scopeRows;
  const fieldsText = `${fields.map(([k, v]) => `  ${k}: ${v}`).join("\n")}\n\nScope:\n${Object.entries(JSON.parse(row.scope_json)).map(([k, v]) => `  ${k}: ${v}`).join("\n")}${row.message ? `\n\nMessage:\n${row.message}` : ""}`;
  await dispatchComms(env, {
    template_id: "engage-access.admin-alert.v1",
    to: [env.CONTACT_TO || "info@kyeprotocol.com"],
    params: {
      sku_id: sku.sku_id,
      sku_label: sku.label,
      organisation: row.organisation,
      fields_html: fieldsHtml,
      fields_text: fieldsText,
      actions_html: actions.html,
      actions_text: actions.text,
    },
    idempotency_key: `engage-access:${row.request_id}:admin-alert`,
  });
}

async function sendAutoReply(env, row, sku) {
  await dispatchComms(env, {
    template_id: "engage-access.applicant-confirmation.v1",
    to: [row.email],
    params: {
      name: row.name,
      sku_label: sku.label,
      application_id: row.request_id,
    },
    idempotency_key: `engage-access:${row.request_id}:applicant-confirmation`,
  });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: "json_parse_failed" }, 400);
    }

    const tier = String(body.tier || "").toLowerCase().trim();
    const sku = SKU_REGISTRY[tier];
    if (!sku) {
      return jsonResponse({ ok: false, error: "unknown_tier", valid: Object.keys(SKU_REGISTRY) }, 400);
    }

    // Honeypot — bots fill the hidden field.
    if (body.website && String(body.website).trim() !== "") {
      return jsonResponse({ ok: true, request_id: "discarded" });
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const organisation = String(body.organisation || "").trim();
    const phone = String(body.phone || "").trim();
    const role = String(body.role || "").trim();
    const message = String(body.message || "").trim();
    if (!name || !email || !organisation || !role) {
      return jsonResponse({ ok: false, error: "missing_required_field" }, 400);
    }
    if (!validEmailShape(email)) {
      return jsonResponse({ ok: false, error: "invalid_email" }, 400);
    }
    if (!isWorkEmail(email)) {
      return jsonResponse({ ok: false, error: "work_email_required" }, 400);
    }
    if (!body.consent_accepted) {
      return jsonResponse({ ok: false, error: "consent_required" }, 400);
    }

    const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "0.0.0.0";
    const ipHash = (await sha256Hex(ip)).slice(0, 32);
    const rl = rateLimit(ipHash);
    if (!rl.ok) {
      return jsonResponse({ ok: false, error: "rate_limited", retry_after_seconds: rl.retryAfter }, 429);
    }

    const requestId = crypto.randomUUID();
    const receivedAt = new Date().toISOString();
    const emailHash = (await sha256Hex(email)).slice(0, 32);
    const workflowId = `kye:engage:access:${requestId}`;

    const scope = {
      agent_classes: String(body.agent_classes || "").trim() || "—",
      protected_systems: String(body.protected_systems || "").trim() || "—",
      business_units: String(body.business_units || "").trim() || "—",
      regulatory_exposure: String(body.regulatory_exposure || "").trim() || "—",
      deployment_topology: String(body.deployment_topology || "").trim() || "—",
    };

    const row = {
      request_id: requestId,
      received_at: receivedAt,
      sku_id: sku.sku_id,
      tier,
      name,
      email,
      email_hash: emailHash,
      organisation,
      phone,
      role,
      scope_json: JSON.stringify(scope),
      message,
      ip_hash: ipHash,
      user_agent: request.headers.get("user-agent") || null,
      referer: request.headers.get("referer") || null,
      consent_accepted: true,
      workflow_id: workflowId,
    };

    if (env.KYE_DB) {
      await ensureTable(env.KYE_DB);
      await persistRequest(env, row);
    }

    await emitAuditEvent(env, row);

    // Build admin action buttons — universal pattern, same helper used by
    // audit-pilot.js, consultant-lead.js, etc.
    const actions = await renderAdminActionButtons({
      env,
      workflow_id: workflowId,
      primary:   { action: "approve",       label: `Approve ${sku.label}` },
      secondary: { action: "request_changes", label: "Request changes" },
      adminPanelUrl: "https://admin.kyeprotocol.com/commercial-lifecycle.html",
    });

    await sendAdminEmail(env, row, sku, actions);
    await sendAutoReply(env, row, sku);

    return jsonResponse({
      ok: true,
      request_id: requestId,
      sku_id: sku.sku_id,
      next_step: "An admin will review your scope and reply within 2 business days with a tailored quote.",
    });
  } catch (e) {
    return jsonResponse({ ok: false, error: "internal_error", message: String(e?.message || e) }, 500);
  }
}

export function onRequestGet() {
  return jsonResponse({
    ok: true,
    service: "engage-access",
    accepts: "POST",
    skus: Object.entries(SKU_REGISTRY).map(([tier, s]) => ({ tier, ...s })),
  });
}
