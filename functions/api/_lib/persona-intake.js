/**
 * Shared persona-intake handler — single canonical implementation for
 * trainer-apply, partner-apply, auditor-onboard, and any future
 * persona-specific intake. Constitution §0 — every persona intake
 * shares the same pattern (validate → rate-limit → persist → audit
 * emit → admin email with action buttons → auto-reply).
 *
 * Usage:
 *
 *   import { handleIntake } from "./_lib/persona-intake.js";
 *
 *   export const onRequestPost = (ctx) => handleIntake(ctx, {
 *     persona: "trainer",
 *     table: "trainer_applications",
 *     sku_id: "KYE-TRAINER-APPLY-001",
 *     label: "Trainer application",
 *     adminPanelUrl: "https://admin.kyeprotocol.com/trainer-applications.html",
 *     event_family: "internal.trainer.application",
 *     custom_fields: ["audience", "sectors"],
 *   });
 */
import { renderAdminActionButtons } from "./admin-action-buttons.js";
import { dispatchComms } from "./comms-dispatch.js";

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com",
  "hotmail.com", "hotmail.co.uk", "outlook.com", "outlook.co.uk",
  "live.com", "live.co.uk", "msn.com", "icloud.com", "me.com", "mac.com",
  "aol.com", "protonmail.com", "proton.me", "pm.me", "gmx.com",
]);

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

function isWorkEmail(email) {
  const at = String(email).lastIndexOf("@");
  if (at < 0) return false;
  return !FREE_EMAIL_PROVIDERS.has(email.slice(at + 1).toLowerCase().trim());
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function ensureTable(db, table, customFields) {
  const cols = [
    "application_id TEXT PRIMARY KEY",
    "received_at TEXT NOT NULL",
    "sku_id TEXT NOT NULL",
    "name TEXT NOT NULL",
    "email TEXT NOT NULL",
    "email_hash TEXT NOT NULL",
    "organisation TEXT NOT NULL",
    "phone TEXT",
    "role TEXT",
    "message TEXT",
    "ip_hash TEXT",
    "workflow_status TEXT NOT NULL DEFAULT 'submitted'",
    "workflow_id TEXT NOT NULL",
    ...customFields.map((f) => `${f} TEXT`),
  ];
  await db.prepare(`CREATE TABLE IF NOT EXISTS ${table} (${cols.join(", ")})`).run();
}

async function sendAdminEmail(env, opts, row, actions) {
  const fields = [
    ["SKU", opts.sku_id],
    ["Name", row.name],
    ["Email", row.email],
    ["Organisation", row.organisation],
    ["Phone", row.phone || "—"],
    ["Role", row.role || "—"],
    ...opts.custom_fields.map((k) => [k, row[k] || "—"]),
  ];
  const fieldsHtml = fields
    .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(v)}</strong></td></tr>`)
    .join("");
  const fieldsText = fields.map(([k, v]) => `  ${k}: ${v}`).join("\n");
  await dispatchComms(env, {
    template_id: "persona-intake.admin-alert.v1",
    to: [env.CONTACT_TO || "info@kyeprotocol.com"],
    params: {
      label: opts.label,
      organisation: row.organisation,
      fields_html: fieldsHtml,
      fields_text: fieldsText,
      actions_html: actions.html,
      actions_text: actions.text,
    },
    idempotency_key: `intake:${opts.persona}:${row.application_id}:admin-alert`,
  });
}

async function sendAutoReply(env, opts, row) {
  await dispatchComms(env, {
    template_id: "persona-intake.applicant-confirmation.v1",
    to: [row.email],
    params: {
      name: row.name,
      label: opts.label,
      application_id: row.application_id,
    },
    idempotency_key: `intake:${opts.persona}:${row.application_id}:applicant-confirmation`,
  });
}

async function emitAuditEvent(env, opts, row) {
  if (!env.AUDIT_CHAIN_BASE_URL) return;
  try {
    await fetch(`${env.AUDIT_CHAIN_BASE_URL}/v1/audit/append`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.AUDIT_CHAIN_AUTH_HEADER && { authorization: env.AUDIT_CHAIN_AUTH_HEADER }),
      },
      body: JSON.stringify({
        event_family_id: opts.event_family,
        source_event_id: row.application_id,
        emitted_at: row.received_at,
        actor_id: `kye:user:public:${row.email_hash}`,
        tenant_id: row.organisation,
        target_system: `${opts.persona}-intake`,
        payload_summary: `persona=${opts.persona} sku=${opts.sku_id} org=${row.organisation}`,
        audit_chain_ref: `kye:audit:platform:${opts.persona}:${row.application_id}`,
      }),
    });
  } catch { /* best-effort */ }
}

/**
 * @param {object} ctx - Pages Function context with request + env
 * @param {object} opts
 * @param {string} opts.persona - canonical persona id (trainer | partner | auditor)
 * @param {string} opts.table - D1 table name
 * @param {string} opts.sku_id - SKU code bound to this intake
 * @param {string} opts.label - human-readable intake label
 * @param {string} opts.adminPanelUrl - admin queue URL
 * @param {string} opts.event_family - audit-chain event family id
 * @param {string[]} opts.custom_fields - persona-specific column names
 */
export async function handleIntake(ctx, opts) {
  const { request, env } = ctx;
  try {
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "json_parse_failed" }, 400); }

    if (body.website && String(body.website).trim() !== "") {
      return jsonResponse({ ok: true, application_id: "discarded" });
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const organisation = String(body.organisation || "").trim();
    if (!name || !email || !organisation) {
      return jsonResponse({ ok: false, error: "missing_required_field" }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ ok: false, error: "invalid_email" }, 400);
    }
    if (!isWorkEmail(email)) {
      return jsonResponse({ ok: false, error: "work_email_required" }, 400);
    }
    if (!body.consent_accepted) {
      return jsonResponse({ ok: false, error: "consent_required" }, 400);
    }

    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const ipHash = (await sha256Hex(ip)).slice(0, 32);
    const rl = rateLimit(ipHash);
    if (!rl.ok) {
      return jsonResponse({ ok: false, error: "rate_limited", retry_after_seconds: rl.retryAfter }, 429);
    }

    const applicationId = crypto.randomUUID();
    const receivedAt = new Date().toISOString();
    const workflowId = `kye:${opts.persona}:application:${applicationId}`;

    const row = {
      application_id: applicationId,
      received_at: receivedAt,
      sku_id: opts.sku_id,
      name, email,
      email_hash: (await sha256Hex(email)).slice(0, 32),
      organisation,
      phone: String(body.phone || "").trim(),
      role: String(body.role || "").trim(),
      message: String(body.message || "").trim(),
      ip_hash: ipHash,
      workflow_id: workflowId,
    };
    for (const f of opts.custom_fields) {
      row[f] = String(body[f] || "").trim();
    }

    if (env.KYE_DB) {
      await ensureTable(env.KYE_DB, opts.table, opts.custom_fields);
      const cols = ["application_id", "received_at", "sku_id", "name", "email", "email_hash", "organisation", "phone", "role", "message", "ip_hash", "workflow_id", ...opts.custom_fields];
      const placeholders = cols.map(() => "?").join(", ");
      const vals = cols.map((c) => row[c] || null);
      await env.KYE_DB.prepare(
        `INSERT INTO ${opts.table} (${cols.join(", ")}, workflow_status) VALUES (${placeholders}, 'submitted')`
      ).bind(...vals).run();
    }

    await emitAuditEvent(env, opts, row);

    const actions = await renderAdminActionButtons({
      env, workflow_id: workflowId,
      primary:   { action: "approve",         label: `Approve ${opts.label}` },
      secondary: { action: "request_changes", label: "Request changes" },
      adminPanelUrl: opts.adminPanelUrl,
    });

    await sendAdminEmail(env, opts, row, actions);
    await sendAutoReply(env, opts, row);

    return jsonResponse({ ok: true, application_id: applicationId, sku_id: opts.sku_id });
  } catch (e) {
    return jsonResponse({ ok: false, error: "internal_error", message: String(e?.message || e) }, 500);
  }
}
