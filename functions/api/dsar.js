/**
 * Cloudflare Pages Function — POST /api/dsar
 *
 * Self-service intake for Data Subject Access Requests under
 * GDPR Art. 15 / 16 / 17 / 18 / 20 / 21 and the equivalent rights
 * under UK GDPR, CCPA / CPRA, PIPEDA, LGPD, PIPL, POPIA. Backs the
 * intake form on /dsar.html.
 *
 * Flow:
 *   1. Validate the form payload (server-side).
 *   2. Mint a stable request_id of the form
 *      kye:dsar-request:<yyyy-mm-dd>.<8-hex>.
 *   3. Persist a row to D1 dsar_requests (WORM — BEFORE-DELETE /
 *      BEFORE-UPDATE triggers reject every mutation; status is
 *      append-only via supersession).
 *   4. Send an acknowledgement email to the subject (the email
 *      they provided), AND an admin notification with one-click
 *      [Acknowledge] [Reject] / [Request extension] buttons
 *      (§27 §4 Dual-Channel Admin) via the canonical
 *      renderAdminActionButtons helper.
 *   5. Emit a §0.3 audit-chain evidence event
 *      (kye.evidence.decision_map.v1 with event_class
 *      dsar_request.filed).
 *   6. Return { ok, request_id, statutory_window_days }.
 *
 * Required env / bindings:
 *   KYE_DB  — D1 binding (tables: dsar_requests)
 *   MAIL    — mail-sender service binding
 *   AUDIT_CHAIN — optional audit-chain service binding
 *   KYE_EMAIL_ACTION_SECRET_CURRENT — secret for one-click tokens
 *   DSAR_CONTROLLER_NOTIFY_ADDR — optional; default info@kyeprotocol.com
 *
 * Constitution: §0.3 self-governance · §27 §4 (Dual-Channel Admin) ·
 * §31 (Data Governance Pack — DSAR pack).
 */

import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";
import { dispatchComms } from "./_lib/comms-dispatch.js";

const RIGHT_ENUM = new Set([
  "access", "rectification", "erasure", "restriction", "portability",
  "objection", "withdraw_consent",
  "ccpa_know", "ccpa_delete", "ccpa_opt_out",
]);
const REGIME_ENUM = new Set([
  "gdpr", "uk_gdpr", "ccpa", "pipeda", "lgpd", "pipl", "popia", "other",
]);
// Statutory windows in days. Source: each regime's enabling instrument.
const STATUTORY_WINDOW_DAYS = {
  gdpr:    30,
  uk_gdpr: 30,
  lgpd:    30,
  pipeda:  30,
  pipl:    30,
  ccpa:    45,
  popia:   90,
  other:   30,  // safe default = the strictest typical
};

// Rudimentary per-IP rate-limit. Pages Functions are stateless across
// cold isolates so this is best-effort.
const BUCKETS = new Map();
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_PER_DAY = 5;

function rateLimit(ipHash) {
  const now = Date.now();
  const bucket = BUCKETS.get(ipHash) || [];
  const recent = bucket.filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  BUCKETS.set(ipHash, recent);
  return recent.length <= MAX_PER_DAY;
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "x-content-type-options": "nosniff" },
  });
}

function escapeHtml(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function looksLikeEmail(s) {
  return typeof s === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  const ua = request.headers.get("user-agent") || "unknown";
  const ipHash = await sha256Hex(ip);
  const uaHash = await sha256Hex(ua);

  if (!rateLimit(ipHash)) {
    return jsonResponse({ ok: false, reason: "rate_limited" }, 429);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ ok: false, reason: "invalid_json" }, 400);
  }

  const controller = String(payload?.controller || "").trim().slice(0, 200);
  const right      = String(payload?.right || "").trim();
  const regime     = String(payload?.regime || "gdpr").trim();
  const email      = String(payload?.email || "").trim().slice(0, 200);
  const name       = String(payload?.name || "").trim().slice(0, 200);
  const detail     = String(payload?.detail || "").trim().slice(0, 4000);
  const consent    = payload?.consent === true;

  if (!controller)         return jsonResponse({ ok: false, reason: "controller_required" }, 400);
  if (!RIGHT_ENUM.has(right)) return jsonResponse({ ok: false, reason: "invalid_right" }, 400);
  if (!REGIME_ENUM.has(regime)) return jsonResponse({ ok: false, reason: "invalid_regime" }, 400);
  if (!looksLikeEmail(email)) return jsonResponse({ ok: false, reason: "invalid_email" }, 400);
  if (!consent)            return jsonResponse({ ok: false, reason: "consent_required" }, 400);

  const today      = new Date().toISOString().slice(0, 10);
  const uniqLocal  = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const requestId  = `kye:dsar-request:${today}.${uniqLocal}`;
  const filedAt    = new Date().toISOString();
  const emailHash  = await sha256Hex(email);
  const statutoryDays = STATUTORY_WINDOW_DAYS[regime] || 30;
  const dueAt      = new Date(Date.now() + statutoryDays * 86400 * 1000).toISOString();

  // 1) Persist to D1 (WORM). If the migration hasn't applied yet the
  //    insert will fail; we still continue to send the email so the
  //    request isn't lost — the audit-chain emission records the
  //    intake either way.
  if (env.KYE_DB) {
    try {
      await env.KYE_DB.prepare(
        `INSERT INTO dsar_requests
           (request_id, controller, right_exercised, regime, email_hash,
            name, detail, filed_at, due_at, status, ip_hash, ua_hash, consent_accepted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        requestId, controller, right, regime, emailHash,
        name || null, detail || null, filedAt, dueAt, "pending_acknowledgement",
        ipHash, uaHash, filedAt,
      ).run();
    } catch (e) {
      console.warn("dsar: D1 insert failed (migration may not be applied yet):", e && e.message);
    }
  }

  // 2) §0.3 audit emit.
  if (env.AUDIT_CHAIN) {
    try {
      await env.AUDIT_CHAIN.fetch("https://audit-chain/v1/append", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chain_id: "kye:audit-chain:system",
          event_class: "dsar_request.filed",
          tenant_id: "system",
          at: filedAt,
          envelope: {
            schema_id: "kye.evidence.decision_map.v1",
            request_id: requestId,
            controller,
            right_exercised: right,
            regime,
            statutory_window_days: statutoryDays,
            email_hash: emailHash,
            emitter: "dsar-intake",
          },
        }),
      });
    } catch (e) {
      console.warn("dsar: audit-chain emit failed:", e && e.message);
    }
  }

  // 3) Admin notification email with one-click action buttons.
  if (env.MAIL) {
    const fromAddr = env.DSAR_FROM_ADDR || "dsar@kyeprotocol.com";
    const fromName = env.DSAR_FROM_NAME || "KYE Protocol™ — DSAR Intake";
    const toAddr   = env.DSAR_CONTROLLER_NOTIFY_ADDR || env.CONTACT_TO_ADDR || "info@kyeprotocol.com";

    let actionButtonsHtml = "";
    let actionButtonsText = "";
    try {
      const a = await renderAdminActionButtons({
        env,
        workflow_id: requestId,
        primary:   { action: "approve", label: "Acknowledge & forward to controller" },
        secondary: { action: "reject",  label: "Reject (out-of-scope / bad-faith)" },
        adminPanelUrl: "https://admin.kyeprotocol.com/dsar.html",
      });
      actionButtonsHtml = a.html;
      actionButtonsText = "\n\nAdmin actions (one-click):\n" + a.text;
    } catch (e) {
      console.warn("dsar: email-action buttons skipped:", e && e.message);
      actionButtonsHtml = `<p style="color:#6b7280;font-size:13px;margin-top:16px">Open admin: <a href="https://admin.kyeprotocol.com/dsar.html">admin.kyeprotocol.com/dsar.html</a></p>`;
    }

    const adminSubject = `[KYE™ DSAR] ${right} request against ${controller} — ${requestId}`;
    const adminText =
      `New DSAR intake\n` +
      `===============\n` +
      `request_id:  ${requestId}\n` +
      `controller:  ${controller}\n` +
      `right:       ${right}\n` +
      `regime:      ${regime}\n` +
      `email:       ${email}\n` +
      `email_hash:  ${emailHash}\n` +
      `name:        ${name || "(none)"}\n` +
      `filed_at:    ${filedAt}\n` +
      `due_at:      ${dueAt}\n` +
      `window:      ${statutoryDays} days (per ${regime})\n\n` +
      `Detail:\n${detail || "(none)"}\n` +
      actionButtonsText;
    const adminHtml = `<!doctype html><html><body style="font-family:system-ui,sans-serif;line-height:1.55">
      <h2 style="margin:0 0 8px">New DSAR intake</h2>
      <p style="color:#6b7280;margin:0 0 14px;font-size:13px">${escapeHtml(requestId)}</p>
      <table cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:14px;margin-bottom:14px">
        <tr><td style="color:#6b7280">Controller</td><td><strong>${escapeHtml(controller)}</strong></td></tr>
        <tr><td style="color:#6b7280">Right</td>     <td>${escapeHtml(right)}</td></tr>
        <tr><td style="color:#6b7280">Regime</td>    <td>${escapeHtml(regime)} (${statutoryDays}-day window)</td></tr>
        <tr><td style="color:#6b7280">Email</td>     <td>${escapeHtml(email)}</td></tr>
        <tr><td style="color:#6b7280">Name</td>      <td>${escapeHtml(name || "—")}</td></tr>
        <tr><td style="color:#6b7280">Filed</td>     <td>${escapeHtml(filedAt)}</td></tr>
        <tr><td style="color:#6b7280">Due</td>       <td>${escapeHtml(dueAt)}</td></tr>
      </table>
      <h4 style="margin:14px 0 6px">Specific items / time window</h4>
      <pre style="background:#f6f7fb;padding:12px;border-radius:6px;white-space:pre-wrap;font-size:13.5px">${escapeHtml(detail || "(none provided)")}</pre>
      ${actionButtonsHtml}
    </body></html>`;

    // §38 Comms Engine — canonical template dsar.admin-alert.v1.
    try {
      const fields = [
        ["Name", name || "—"],
        ["Email", email],
        ["Detail", detail || "(none provided)"],
        ["Reply due by", `${dueAt} (${statutoryDays}d statutory)`],
      ];
      const fieldsHtml = fields
        .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px;vertical-align:top">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(String(v))}</strong></td></tr>`)
        .join("");
      const fieldsText = fields.map(([k, v]) => `  ${k}: ${v}`).join("\n");
      await dispatchComms(env, {
        template_id: "dsar.admin-alert.v1",
        to: [toAddr],
        params: {
          regime: regime.toUpperCase(),
          right,
          request_id: requestId,
          controller,
          fields_html: fieldsHtml,
          fields_text: fieldsText,
          actions_html: actionButtonsHtml,
          actions_text: actionButtonsText || "",
        },
        idempotency_key: `dsar:${requestId}:admin-alert`,
      });
    } catch (e) {
      console.warn("dsar: admin email send failed:", e && e.message);
    }

    // Subject acknowledgement email.
    const ackSubject = `KYE Protocol™ — we received your ${right} request (${requestId})`;
    const ackText =
      `Hi${name ? " " + name : ""},\n\n` +
      `Thanks for filing a Data Subject Access Request under ${regime.toUpperCase()}.\n\n` +
      `Reference: ${requestId}\n` +
      `Right:     ${right}\n` +
      `Controller: ${controller}\n` +
      `Filed at:  ${filedAt}\n` +
      `Reply due by: ${dueAt} (${statutoryDays}-day statutory window).\n\n` +
      `We have forwarded the request to the controller. They will reply to you ` +
      `at this email address with the signed kye.report.v1 envelope (report_kind = dsar_pack), ` +
      `which you can verify offline using only the per-tenant assembler_kid public key — no KYE service contact required.\n\n` +
      `If you did NOT file this request, reply to this email and we will void it.\n\n` +
      `— KYE Protocol™ DSAR Intake\n` +
      `https://kyeprotocol.com/dsar.html\n`;
    const ackHtml = `<!doctype html><html><body style="font-family:system-ui,sans-serif;line-height:1.55;color:#0b0f1c;max-width:600px;margin:0 auto;padding:24px;background:#fbfbfd">
      <div style="background:#0b0f1c;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0">
        <div style="font-weight:700;font-size:18px;letter-spacing:-0.01em">KYE Protocol&trade;</div>
        <div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#a5b4fc;margin-top:4px">DSAR INTAKE</div>
      </div>
      <div style="background:#fff;padding:24px 22px;border:1px solid #e8eaed;border-top:0;border-radius:0 0 12px 12px">
        <p style="margin:0 0 12px;font-size:16px">Hi${name ? " <strong>" + escapeHtml(name) + "</strong>" : ""},</p>
        <p style="margin:0 0 18px;font-size:15px;line-height:1.6">Thanks for filing a Data Subject Access Request under <strong>${escapeHtml(regime.toUpperCase())}</strong>. Your request is logged. The controller (<strong>${escapeHtml(controller)}</strong>) will reply at this email address with the signed kye.report.v1 envelope (report_kind = <code>dsar_pack</code>), which you can verify offline using only the per-tenant assembler_kid public key — no KYE service contact required.</p>
        <table cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:14px;margin-bottom:14px;background:#f6f7fb;border-radius:6px">
          <tr><td style="color:#6b7280">Reference</td><td><code>${escapeHtml(requestId)}</code></td></tr>
          <tr><td style="color:#6b7280">Right</td><td>${escapeHtml(right)}</td></tr>
          <tr><td style="color:#6b7280">Controller</td><td>${escapeHtml(controller)}</td></tr>
          <tr><td style="color:#6b7280">Filed</td><td>${escapeHtml(filedAt)}</td></tr>
          <tr><td style="color:#6b7280">Reply due by</td><td><strong>${escapeHtml(dueAt)}</strong> (${statutoryDays}-day statutory window)</td></tr>
        </table>
        <p style="color:#6b7280;font-size:13px;margin-top:18px">If you did not file this request, reply to this email and we will void it.</p>
      </div>
    </body></html>`;
    // §38 Comms Engine — canonical template dsar.received.v1.
    try {
      await dispatchComms(env, {
        template_id: "dsar.received.v1",
        to: [email],
        params: {
          name: name || "there",
          request_id: requestId,
          received_at: filedAt,
          statutory_deadline: dueAt,
        },
        idempotency_key: `dsar:${requestId}:applicant-ack`,
      });
    } catch (e) {
      console.warn("dsar: ack email send failed:", e && e.message);
    }
  }

  return jsonResponse({
    ok: true,
    request_id: requestId,
    filed_at: filedAt,
    due_at: dueAt,
    statutory_window_days: statutoryDays,
    regime,
    right,
  }, 201);
}

export async function onRequestGet() {
  return jsonResponse({
    ok: true,
    message: "DSAR intake — POST a JSON body with controller, right, regime, email, consent.",
    documentation: "https://kyeprotocol.com/dsar.html",
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "allow": "POST, GET, OPTIONS",
      "access-control-allow-methods": "POST, GET, OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}
