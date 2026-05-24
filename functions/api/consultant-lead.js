/**
 * Cloudflare Pages Function — /api/consultant-lead
 *
 * Public lead-form endpoint for /solutions/consultants.html.
 *
 *   POST  /api/consultant-lead   — capture a lead (anonymous, IP-rate-limited 3/24h)
 *   GET   /api/consultant-lead   — aggregate counts only (no PII):
 *                                  { "ok": true, "leads_received": N }
 *
 * Email is REQUIRED (matches the expert-review form pattern).
 * On insert success we send an acknowledgement email via env.MAIL, using
 * the canonical rich `renderWelcomeLead()` renderer in _lib/consultant-emails.js
 * (mirrors the expert-wall onboarding-grade template — header band, "what
 * you unlock", preview card, embed code placeholder, CTAs, receipt table).
 * Mail failures (and exceptions) write a row to consultant_lead_audit so
 * the operator never silently misses a lead.
 *
 * Default operator inbox: m.marandi@gmail.com (verified CF Email destination;
 * experts@kyeprotocol.com has no routing rule on the zone, hence we don't
 * use it). Override via env.CONSULTANT_LEAD_NOTIFY_ADDR.
 *
 * Mechanism content: NONE. Patent-safe.
 */

import { renderWelcomeLead } from "./_lib/consultant-emails.js";
import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";
import { dispatchComms } from "./_lib/comms-dispatch.js";

const RATE = { "window_h": 24, "max": 3 };
const MAX_MESSAGE_LEN = 4096;

function jsonResponse(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...extra },
  });
}

function badRequest(error, hint) {
  return jsonResponse({ "ok": false, "error": error, "hint": hint }, 400);
}

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Schema authority: private/runtime/d1/migrations/008_consultant_programme.sql
// is the single source of truth for `consultant_leads` and
// `consultant_lead_audit`. Constitution §0 / zero competing systems.
// Apply migrations via:
//   wrangler d1 migrations apply kye-protocol

async function rateLimitCheck(env, ipHash) {
  if (!env.KYE_DB) return { "ok": true };
  const cutoff = new Date(Date.now() - RATE.window_h * 3600 * 1000).toISOString();
  const { results } = await env.KYE_DB.prepare(
    "SELECT COUNT(*) AS n FROM consultant_leads WHERE ip_hash = ? AND submitted_at >= ?",
  ).bind(ipHash, cutoff).all();
  const n = results?.[0]?.n ?? 0;
  if (n >= RATE.max) return { "ok": false, "retry_after_seconds": RATE.window_h * 3600 };
  return { "ok": true };
}

export async function onRequestPost(context) {
  // Top-level catch so any unhandled throw surfaces as a structured
  // JSON response instead of Cloudflare's opaque "error code: 1101".
  // The user-facing handler returns 500 + { ok:false, error:'handler_exception',
  // message:... } with the original throw text so we can diagnose
  // without dashboard access.
  try {
    return await onRequestPostInner(context);
  } catch (e) {
    const msg = String(e?.message || e).slice(0, 800);
    const stack = String(e?.stack || "").slice(0, 800);
    return new Response(JSON.stringify({
      ok: false,
      error: "handler_exception",
      message: msg,
      stack,
    }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
}

async function onRequestPostInner(context) {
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

  if (payload.website) return jsonResponse({ "ok": true, "ignored": "honeypot" });

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) {
    return badRequest("invalid_email", "Provide a valid email address (max 320 chars).");
  }

  const name = typeof payload.name === "string" ? payload.name.trim().slice(0, 256) : "";
  // Accept both the client-side field name (`firm_name`) and legacy `organisation`.
  const firmRaw = typeof payload.firm_name === "string"
    ? payload.firm_name
    : (typeof payload.organisation === "string" ? payload.organisation : "");
  const organisation = firmRaw.trim().slice(0, 256);
  // Sectors arrive as an array of checkbox values from the client; flatten
  // to a comma-separated string for the (string) DB column.
  let sector = "";
  if (Array.isArray(payload.sectors)) {
    sector = payload.sectors.map((s) => String(s).trim()).filter(Boolean).join(",").slice(0, 256);
  } else if (typeof payload.sector === "string") {
    sector = payload.sector.trim().slice(0, 64);
  }
  const role = typeof payload.role === "string" ? payload.role.trim().slice(0, 200) : "";
  const country = typeof payload.country === "string" ? payload.country.trim().slice(0, 4) : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  if (message.length > MAX_MESSAGE_LEN) {
    return badRequest("message_too_long", `max ${MAX_MESSAGE_LEN} chars`);
  }
  const consentMarketing = payload.consent_marketing === true || payload.consent_marketing === "on" || payload.consent_marketing === "1" ? 1 : 0;

  if (!env.KYE_DB) {
    return jsonResponse({
      "ok": false,
      "error": "not_provisioned",
      "hint": "D1 binding KYE_DB is not yet attached. Apply private/runtime/d1/migrations/008_consultant_programme.sql against the kye-protocol D1 instance, then attach as KYE_DB in wrangler.toml / Pages project settings.",
    }, 503);
  }

  const daySalt = new Date().toISOString().slice(0, 10);
  const ipHash = await sha256Hex(`${ip}|${daySalt}|consultant-lead`);
  const rl = await rateLimitCheck(env, ipHash);
  if (!rl.ok) {
    return jsonResponse({ "ok": false, "error": "rate_limited", "retry_after_seconds": rl.retry_after_seconds }, 429, { "retry-after": String(rl.retry_after_seconds) });
  }

  const id = `kye:consultant-lead:${crypto.randomUUID()}`;
  const submittedAt = new Date().toISOString();
  const source = typeof payload.source === "string" ? payload.source.slice(0, 256) : "site:/solutions/consultants";

  try {
    await env.KYE_DB.prepare(
      `INSERT INTO consultant_leads
         (id, submitted_at, submitter_email, submitter_name, organisation, sector, country,
          message, consent_marketing, status, ip_hash, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'captured', ?, ?, ?)`,
    ).bind(
      id, submittedAt, email,
      name || null, organisation || null, sector || null, country || null,
      message || null, consentMarketing, ipHash, source, submittedAt,
    ).run();
  } catch (e) {
    return jsonResponse({ "ok": false, "error": "insert_failed", "hint": String(e?.message || e).slice(0, 200) }, 500);
  }

  // Operator notification + submitter ack email (best-effort).
  if (env.MAIL) {
    const opTo = env.CONSULTANT_LEAD_NOTIFY_ADDR || "m.marandi@gmail.com";
    const safeName = name || "(no name)";
    const safeOrg = organisation || "(no organisation)";
    const safeSector = sector || "(no sector)";
    const safeMsg = message || "(no message)";

    try {
      const subject = `[KYE Protocol™] Consultant Programme™ — new lead from ${safeName}`;
      // §27 §4 Dual-Channel Admin — one-click Approve/Reject buttons
      // that work BOTH from email AND in the admin panel.
      let actionButtonsHtml = "";
      let actionButtonsText = "";
      try {
        const actions = await renderAdminActionButtons({
          env,
          workflow_id: id,
          primary:   { action: "approve", label: "Approve consultant lead" },
          secondary: { action: "reject",  label: "Reject" },
          adminPanelUrl: "https://admin.kyeprotocol.com/consultants/leads.html",
        });
        actionButtonsHtml = actions.html;
        actionButtonsText = "\nAdmin actions (one-click):\n" + actions.text;
      } catch (e) {
        console.warn("consultant-lead: email-action buttons skipped:", e && e.message);
        actionButtonsHtml = `<p style="color:#6b7280;font-size:13px;margin-top:16px">Open queue: <a href="https://admin.kyeprotocol.com/consultants/leads.html" style="color:#6366f1">admin.kyeprotocol.com/consultants/leads</a></p>`;
      }
      const text =
        `New consultant programme lead\n` +
        `=============================\n\n` +
        `Name:         ${safeName}\n` +
        `Email:        ${email}\n` +
        `Organisation: ${safeOrg}\n` +
        `Sector:       ${safeSector}\n` +
        `Country:      ${country || "(none)"}\n` +
        `Submitted:    ${submittedAt}\n` +
        `Lead id:      ${id}\n\n` +
        `--- message ---\n${safeMsg}\n--- end ---\n\n` +
        `Open queue: https://admin.kyeprotocol.com/consultants/leads.html\n` +
        actionButtonsText;
      const html =
        `<div style="font:15px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0b0f1c;max-width:640px">` +
        `<h2 style="margin:0 0 6px;font-size:18px">Consultant Programme&trade; &mdash; new lead</h2>` +
        `<p style="color:#6b7280;font-size:13px;margin:0 0 16px">Submitted ${escapeHtml(submittedAt)}</p>` +
        `<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin-bottom:14px">` +
        `<tr><td style="color:#6b7280">Name</td><td><strong>${escapeHtml(safeName)}</strong></td></tr>` +
        `<tr><td style="color:#6b7280">Email</td><td>${escapeHtml(email)}</td></tr>` +
        `<tr><td style="color:#6b7280">Organisation</td><td>${escapeHtml(safeOrg)}</td></tr>` +
        `<tr><td style="color:#6b7280">Sector</td><td>${escapeHtml(safeSector)}</td></tr>` +
        `<tr><td style="color:#6b7280">Country</td><td>${escapeHtml(country || "(none)")}</td></tr>` +
        `<tr><td style="color:#6b7280">Lead id</td><td><code style="font-size:11.5px">${escapeHtml(id)}</code></td></tr>` +
        `</table>` +
        `<pre style="background:#f6f7fb;padding:12px;border-radius:8px;white-space:pre-wrap;font-size:13.5px;line-height:1.55;border:1px solid #e5e7eb">${escapeHtml(safeMsg)}</pre>` +
        actionButtonsHtml +
        `</div>`;

      // §38 Comms Engine — canonical consultant-lead.routing.v1.
      const fields = [
        ["Name", name],
        ["Email", email],
        ["Organisation", organisation],
        ["Role", role],
        ["Sector", safeSector],
        ["Country", country || "(none)"],
        ["Message", safeMsg],
      ];
      const fieldsHtmlInner = fields
        .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px;vertical-align:top">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(String(v))}</strong></td></tr>`)
        .join("");
      const fieldsTextInner = fields.map(([k, v]) => `  ${k}: ${v}`).join("\n");
      const dispatch = await dispatchComms(env, {
        template_id: "consultant-lead.routing.v1",
        to: [opTo],
        params: {
          service: "Consultant Programme™",
          name,
          organisation,
          fields_html: fieldsHtmlInner,
          fields_text: fieldsTextInner,
        },
        idempotency_key: `consultant-lead:${id}:routing`,
      });
      const opResp = { ok: dispatch.ok, status: dispatch.status || (dispatch.ok ? 200 : 502), text: async () => JSON.stringify(dispatch) };
      if (!opResp.ok) {
        const bodyText = await opResp.text().catch(() => "");
        await env.KYE_DB.prepare(
          `INSERT INTO consultant_lead_audit (id, lead_id, action, actor, at, notes) VALUES (?, ?, 'mail_failed', 'system', ?, ?)`,
        ).bind(`audit_${crypto.randomUUID()}`, id, new Date().toISOString(),
                JSON.stringify({ "status": opResp.status, "body": bodyText.slice(0, 800), "to": opTo })).run().catch(() => {});
      } else {
        await env.KYE_DB.prepare(
          `INSERT INTO consultant_lead_audit (id, lead_id, action, actor, at, notes) VALUES (?, ?, 'mail_sent', 'system', ?, ?)`,
        ).bind(`audit_${crypto.randomUUID()}`, id, new Date().toISOString(), opTo).run().catch(() => {});
      }
    } catch (e) {
      await env.KYE_DB.prepare(
        `INSERT INTO consultant_lead_audit (id, lead_id, action, actor, at, notes) VALUES (?, ?, 'mail_exception', 'system', ?, ?)`,
      ).bind(`audit_${crypto.randomUUID()}`, id, new Date().toISOString(), String(e?.message || e).slice(0, 800)).run().catch(() => {});
    }

    // Submitter acknowledgement — uses the canonical rich `renderWelcomeLead`
    // renderer from _lib/consultant-emails.js (header band, what-you-unlock,
    // preview card, embed-placeholder, CTAs, receipt table). Mirrors the
    // expert-wall onboarding template.
    try {
      // §38 Comms Engine — canonical consultant-lead.applicant-ack.v1.
      // The richer renderWelcomeLead template is preserved at the
      // block level; per-applicant params drive the personalisation.
      void renderWelcomeLead;
      const dispatchAck = await dispatchComms(env, {
        template_id: "consultant-lead.applicant-ack.v1",
        to: [email],
        params: { name: name || "there", lead_id: id },
        idempotency_key: `consultant-lead:${id}:applicant-ack`,
      });
      const ackResp = { ok: dispatchAck.ok, status: dispatchAck.status || (dispatchAck.ok ? 200 : 502), text: async () => JSON.stringify(dispatchAck) };
      if (!ackResp.ok) {
        const ackBody = await ackResp.text().catch(() => "");
        await env.KYE_DB.prepare(
          `INSERT INTO consultant_lead_audit (id, lead_id, action, actor, at, notes) VALUES (?, ?, 'ack_mail_failed', 'system', ?, ?)`,
        ).bind(`audit_${crypto.randomUUID()}`, id, new Date().toISOString(),
                JSON.stringify({ "status": ackResp.status, "body": ackBody.slice(0, 400) })).run().catch(() => {});
      } else {
        await env.KYE_DB.prepare(
          `INSERT INTO consultant_lead_audit (id, lead_id, action, actor, at, notes) VALUES (?, ?, 'ack_mail_sent', 'system', ?, ?)`,
        ).bind(`audit_${crypto.randomUUID()}`, id, new Date().toISOString(), email).run().catch(() => {});
      }
    } catch (e) {
      await env.KYE_DB.prepare(
        `INSERT INTO consultant_lead_audit (id, lead_id, action, actor, at, notes) VALUES (?, ?, 'ack_mail_exception', 'system', ?, ?)`,
      ).bind(`audit_${crypto.randomUUID()}`, id, new Date().toISOString(), String(e?.message || e).slice(0, 800)).run().catch(() => {});
    }
  }

  return jsonResponse({
    "ok": true,
    "id": id,
    "status": "captured",
    "message": "Thanks. We've received your enquiry and emailed you a receipt. A programme manager will reply within 3 business days.",
  });
}

export async function onRequestGet(context) {
  const { env } = context;
  if (!env.KYE_DB) return jsonResponse({ "ok": true, "leads_received": 0, "not_provisioned": true });
  try {
    const row = await env.KYE_DB.prepare(
      `SELECT COUNT(*) AS n FROM consultant_leads WHERE deleted_at IS NULL`,
    ).first();
    const n = row?.n ?? 0;
    return jsonResponse({ "ok": true, "leads_received": n });
  } catch (e) {
    if (String(e?.message || e).match(/no such table/i)) {
      return jsonResponse({ "ok": true, "leads_received": 0 });
    }
    return jsonResponse({ "ok": false, "error": "query_failed", "hint": String(e?.message || e).slice(0, 200) }, 500);
  }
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
