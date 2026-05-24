/**
 * Cloudflare Pages Function — POST /api/v1/poc/apply
 *
 * Backs public/site/poc.html. Receives a Proof-of-Concept application,
 * shapes the canonical kye.poc.application.v1 envelope, persists to D1,
 * emits an admin email with embedded action buttons (approve / reject /
 * request-changes), and returns an auto-reply to the applicant.
 *
 * Universal pattern, constitution §27 §4 dual-channel admin — mirrors
 * audit-pilot.js + engage-access.js + consultant-lead.js. The same
 * canonical renderAdminActionButtons helper builds the email button
 * block; the same kye.poc.application.v1 schema declares the wire shape.
 *
 * Forms posting here:
 *   - public/site/poc.html (the only consumer at time of writing)
 */

import { renderAdminActionButtons } from "../../_lib/admin-action-buttons.js";

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com",
  "hotmail.com", "hotmail.co.uk", "outlook.com", "outlook.co.uk",
  "live.com", "live.co.uk", "msn.com", "icloud.com", "me.com", "mac.com",
  "aol.com", "protonmail.com", "proton.me", "pm.me", "gmx.com",
]);

const SKU_REGISTRY = {
  "discovery":  { sku_id: "KYE-POC-DISCOVERY-001",   label: "Discovery PoC" },
  "audit":      { sku_id: "KYE-POC-AUDIT-001",       label: "Audit Pilot PoC" },
  "reg":        { sku_id: "KYE-POC-REG-001",         label: "Regulated Infrastructure PoC" },
  "govops":     { sku_id: "KYE-POC-GOVOPS-001",      label: "GovOps PoC" },
  "edge":       { sku_id: "KYE-POC-EDGE-001",        label: "Edge Governance PoC" },
  "sandbox":    { sku_id: "KYE-POC-SANDBOX-001",     label: "Sandbox / Discovery PoC" },
  "undecided":  { sku_id: "KYE-POC-DISCOVERY-001",   label: "PoC — scope to be agreed" },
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

function isWorkEmail(email) {
  const at = String(email).lastIndexOf("@");
  if (at < 0) return false;
  return !FREE_EMAIL_PROVIDERS.has(email.slice(at + 1).toLowerCase().trim());
}

async function ensureTable(db) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS poc_applications (
      application_id  TEXT PRIMARY KEY,
      received_at     TEXT NOT NULL,
      sku_id          TEXT NOT NULL,
      tier            TEXT NOT NULL,
      name            TEXT NOT NULL,
      email           TEXT NOT NULL,
      email_hash      TEXT NOT NULL,
      company         TEXT NOT NULL,
      role            TEXT,
      workflow        TEXT,
      frameworks      TEXT,
      ip_hash         TEXT,
      workflow_status TEXT NOT NULL DEFAULT 'submitted',
      workflow_id     TEXT NOT NULL
    )`
  ).run();
}

import { dispatchComms } from "../../_lib/comms-dispatch.js";

async function sendAdminEmail(env, row, sku, actions) {
  const fields = [
    ["SKU", `${sku.sku_id} (${sku.label})`],
    ["Tier", row.tier],
    ["Name", row.name],
    ["Email", row.email],
    ["Company", row.company],
    ["Role", row.role || "—"],
    ["Frameworks", row.frameworks || "—"],
  ];
  const fieldsHtml = fields
    .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(v)}</strong></td></tr>`)
    .join("") +
    (row.workflow ? `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px;vertical-align:top">Workflow</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><pre style="margin:0;font-family:ui-monospace,Menlo,monospace;font-size:12px;white-space:pre-wrap">${escapeHtml(row.workflow)}</pre></td></tr>` : "");
  const fieldsText = `${fields.map(([k, v]) => `  ${k}: ${v}`).join("\n")}${row.workflow ? `\n\nWorkflow:\n${row.workflow}` : ""}`;
  await dispatchComms(env, {
    template_id: "poc-application.admin-alert.v1",
    to: [env.CONTACT_TO || "info@kyeprotocol.com"],
    params: {
      organisation: row.company,
      fields_html: fieldsHtml,
      fields_text: fieldsText,
      actions_html: actions.html,
      actions_text: actions.text,
    },
    idempotency_key: `poc:${row.application_id}:admin-alert`,
  });
}

async function sendAutoReply(env, row, sku) {
  void sku;
  await dispatchComms(env, {
    template_id: "poc-application.applicant-confirmation.v1",
    to: [row.email],
    params: {
      name: row.name,
      application_id: row.application_id,
    },
    idempotency_key: `poc:${row.application_id}:applicant-confirmation`,
  });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  try {
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "json_parse_failed" }, 400); }

    const tier = String(body.tier || "").toLowerCase().trim();
    const sku = SKU_REGISTRY[tier];
    if (!sku) return jsonResponse({ ok: false, error: "unknown_tier", valid: Object.keys(SKU_REGISTRY) }, 400);

    if (body.website && String(body.website).trim() !== "") {
      return jsonResponse({ ok: true, application_id: "discarded" });
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const company = String(body.company || "").trim();
    if (!name || !email || !company) return jsonResponse({ ok: false, error: "missing_required_field" }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse({ ok: false, error: "invalid_email" }, 400);
    if (!isWorkEmail(email)) return jsonResponse({ ok: false, error: "work_email_required" }, 400);

    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const ipHash = (await sha256Hex(ip)).slice(0, 32);
    const rl = rateLimit(ipHash);
    if (!rl.ok) return jsonResponse({ ok: false, error: "rate_limited", retry_after_seconds: rl.retryAfter }, 429);

    const applicationId = crypto.randomUUID();
    const receivedAt = new Date().toISOString();
    const workflowId = `kye:poc:application:${applicationId}`;

    const row = {
      application_id: applicationId,
      received_at: receivedAt,
      sku_id: sku.sku_id,
      tier,
      name, email,
      email_hash: (await sha256Hex(email)).slice(0, 32),
      company,
      role: String(body.role || "").trim(),
      workflow: String(body.workflow || "").trim(),
      frameworks: String(body.frameworks || "").trim(),
      ip_hash: ipHash,
      workflow_id: workflowId,
    };

    if (env.KYE_DB) {
      await ensureTable(env.KYE_DB);
      await env.KYE_DB.prepare(
        `INSERT INTO poc_applications (
          application_id, received_at, sku_id, tier, name, email, email_hash,
          company, role, workflow, frameworks, ip_hash, workflow_status, workflow_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
      ).bind(
        row.application_id, row.received_at, row.sku_id, row.tier, row.name,
        row.email, row.email_hash, row.company, row.role, row.workflow,
        row.frameworks, row.ip_hash, row.workflow_id,
      ).run();
    }

    const actions = await renderAdminActionButtons({
      env, workflow_id: workflowId,
      primary:   { action: "approve",         label: `Approve ${sku.label}` },
      secondary: { action: "request_changes", label: "Request changes" },
      adminPanelUrl: "https://admin.kyeprotocol.com/poc-applications.html",
    });

    await sendAdminEmail(env, row, sku, actions);
    await sendAutoReply(env, row, sku);

    return jsonResponse({ ok: true, application_id: applicationId, sku_id: sku.sku_id });
  } catch (e) {
    return jsonResponse({ ok: false, error: "internal_error", message: String(e?.message || e) }, 500);
  }
}

export function onRequestGet() {
  return jsonResponse({
    ok: true, service: "poc-apply", accepts: "POST",
    skus: Object.entries(SKU_REGISTRY).map(([tier, s]) => ({ tier, ...s })),
  });
}
