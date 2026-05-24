/**
 * Cloudflare Pages Function — /api/contact
 *
 * Receives the contact-modal form submission from any KYE Protocol™
 * page, validates + spam-filters it, and forwards it to a
 * transactional mail provider (provider-agnostic). No user mail
 * client involved.
 *
 * Required environment variables (set on the kye-protocol Pages project):
 *   MAIL_PROVIDER_API_KEY  — API key for the chosen transactional-mail
 *                            provider (the provider is NOT a KYE sub-
 *                            processor yet; user must choose + onboard
 *                            one before this function will actually
 *                            send. Until then, every submission falls
 *                            back to the client-side mailto: handler).
 *   MAIL_PROVIDER_API_URL  — Full POST URL of the provider's send API.
 *                            Must be configured alongside the key.
 *   CONTACT_TO             — Recipient address (default: info@kyeprotocol.com).
 *   CONTACT_FROM           — Verified sender on the chosen provider.
 *
 * If MAIL_PROVIDER_API_KEY OR MAIL_PROVIDER_API_URL is unset, the
 * function returns { ok: false, fallback: "mailto" } and the client
 * falls back to a mailto: link — never silently drops a submission.
 *
 * Rate-limit: 5 submissions per IP per 5 minutes via in-memory Map.
 * Pages Functions are stateless across invocations on cold isolates so
 * this is best-effort; a real rate-limiter would use Cloudflare KV.
 */

import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";
import { dispatchComms } from "./_lib/comms-dispatch.js";

const BUCKETS = new Map(); // ip -> { count, windowStart }
const WINDOW_MS = 5 * 60 * 1000;
const MAX_PER_WINDOW = 5;

function rateLimit(ip) {
  const now = Date.now();
  const b = BUCKETS.get(ip);
  if (!b || now - b.windowStart > WINDOW_MS) {
    BUCKETS.set(ip, { count: 1, windowStart: now });
    return { ok: true };
  }
  if (b.count >= MAX_PER_WINDOW) {
    return { ok: false, retryAfter: Math.ceil((WINDOW_MS - (now - b.windowStart)) / 1000) };
  }
  b.count++;
  return { ok: true };
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build a multipart/alternative MIME body for the Cloudflare
 * send_email binding. UTF-8 subject is B-encoded so trademark
 * glyphs survive every client.
 */
function buildMime({ from, to, replyTo, subject, text, html }) {
  const boundary = "kye-" + Math.random().toString(36).slice(2);
  const subjectB64 = "=?UTF-8?B?" + btoa(unescape(encodeURIComponent(subject))) + "?=";
  const date = new Date().toUTCString();
  const messageId = `<${crypto.randomUUID()}@kyeprotocol.com>`;
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    replyTo ? `Reply-To: ${replyTo}` : null,
    `Subject: ${subjectB64}`,
    `Date: ${date}`,
    `Message-ID: ${messageId}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].filter(Boolean).join("\r\n");
  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    text,
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    html,
    `--${boundary}--`,
    "",
  ].join("\r\n");
  return headers + "\r\n\r\n" + body;
}

function badRequest(message) {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status: 400,
    headers: { "content-type": "application/json", "content-disposition": "inline" },
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";

  // Rate limit
  const rl = rateLimit(ip);
  if (!rl.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: "rate_limited", retry_after_seconds: rl.retryAfter }),
      { status: 429, headers: { "content-type": "application/json", "retry-after": String(rl.retryAfter) } },
    );
  }

  // Parse body (accept JSON or x-www-form-urlencoded)
  let payload;
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      payload = await request.json();
    } else {
      const fd = await request.formData();
      payload = Object.fromEntries(fd.entries());
    }
  } catch {
    return badRequest("invalid_body");
  }

  // Honeypot — bots fill every field they see. The 'website' field is hidden
  // via CSS in the form; if it's non-empty, drop the submission silently.
  if (payload.website) {
    return new Response(JSON.stringify({ ok: true, ignored: "honeypot" }), {
      status: 200,
      headers: { "content-type": "application/json", "content-disposition": "inline" },
    });
  }

  // Required fields
  const required = ["name", "email", "organisation", "phone", "position", "message"];
  for (const f of required) {
    if (!payload[f] || String(payload[f]).trim().length === 0) {
      return badRequest(`missing_field:${f}`);
    }
  }
  const emailStr = String(payload.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr) || emailStr.length > 320) {
    return badRequest("invalid_email");
  }
  if (!payload.accept) {
    return badRequest("terms_not_accepted");
  }
  if (String(payload.message).length > 8000) {
    return badRequest("message_too_long");
  }

  const fromAddr = env.CONTACT_FROM_ADDR || "noreply@kyeprotocol.com";
  const fromName = env.CONTACT_FROM_NAME || "KYE Protocol™";
  const toAddr   = env.CONTACT_TO_ADDR   || "m.marandi@gmail.com";
  const topic    = payload.topic || "general";
  const subject  = `[KYE Protocol™] ${topic} — ${payload.name}`;

  // Hard requirement: Cloudflare send_email binding. No external
  // transactional-mail provider — Cloudflare Email is the entire
  // mail path (outbound via send_email binding, inbound via Email
  // Routing). If the binding isn't attached we surface a 503 so the
  // client can fall back to a mailto: link.
  if (!env.MAIL) {
    return new Response(
      JSON.stringify({ ok: false, fallback: "mailto", error: "mail_binding_unconfigured" }),
      { status: 503, headers: { "content-type": "application/json", "content-disposition": "inline" } },
    );
  }

  const acceptedAt = new Date().toISOString();

  // §27 §4 Dual-Channel Admin — for typed application topics
  // (partner, trainer, auditor), embed one-click Approve/Reject
  // buttons in the admin notification. The canonical email-action
  // dispatcher at admin.kyeprotocol.com/email-action routes via
  // the topic-keyed URN prefix. General contact topics get no
  // buttons (nothing actionable).
  const PARTNER_LIKE_TOPICS = new Set(["partner", "trainer", "auditor"]);
  let actionButtonsHtml = "";
  let actionButtonsText = "";
  if (PARTNER_LIKE_TOPICS.has(topic)) {
    const submissionUuid = crypto.randomUUID();
    const workflowId = `kye:${topic}-application:${submissionUuid}`;
    const adminPanelUrl = `https://admin.kyeprotocol.com/applications/${topic}.html`;
    const primaryLabel  = `Approve ${topic}`;
    try {
      const actions = await renderAdminActionButtons({
        env,
        workflow_id: workflowId,
        primary:   { action: "approve", label: primaryLabel },
        secondary: { action: "reject",  label: "Reject" },
        adminPanelUrl,
      });
      actionButtonsHtml = actions.html;
      actionButtonsText = "\nAdmin actions (one-click):\n" + actions.text;
    } catch (e) {
      console.warn(`contact: email-action buttons skipped for topic '${topic}':`, e && e.message);
      actionButtonsHtml = `<p style="color:#6b7280;font-size:13px;margin-top:16px">Open queue: <a href="${adminPanelUrl}" style="color:#6366f1">${adminPanelUrl}</a></p>`;
    }
  }

  const textBody =
    `From: ${payload.name} <${payload.email}>\n` +
    `Company: ${payload.organisation}\n` +
    `Phone:   ${payload.phone}\n` +
    `Role:    ${payload.position}\n` +
    `Topic:   ${topic}\n` +
    `IP:      ${ip}\n` +
    `\n${payload.message}\n` +
    `\n---\nAccepted T&C + privacy: ${acceptedAt}\n` +
    `User-Agent: ${request.headers.get("user-agent") || "unknown"}\n` +
    `Referer:    ${request.headers.get("referer") || "unknown"}\n` +
    actionButtonsText;

  const htmlBody = `<!doctype html><html><body style="font-family:system-ui,sans-serif;line-height:1.55">
    <h3 style="margin:0 0 8px">${escapeHtml(subject)}</h3>
    <p style="color:#6b7280;margin:0 0 14px;font-size:13px">Submitted ${acceptedAt} from ${escapeHtml(ip)}</p>
    <table cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:14px;margin-bottom:14px">
      <tr><td style="color:#6b7280">From</td>     <td><strong>${escapeHtml(payload.name)}</strong> &lt;${escapeHtml(payload.email)}&gt;</td></tr>
      <tr><td style="color:#6b7280">Company</td>  <td>${escapeHtml(payload.organisation)}</td></tr>
      <tr><td style="color:#6b7280">Phone</td>    <td>${escapeHtml(payload.phone)}</td></tr>
      <tr><td style="color:#6b7280">Role</td>     <td>${escapeHtml(payload.position)}</td></tr>
      <tr><td style="color:#6b7280">Topic</td>    <td>${escapeHtml(topic)}</td></tr>
    </table>
    <h4 style="margin:14px 0 6px">Message</h4>
    <pre style="font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:#f6f7fb;padding:12px;border-radius:6px;white-space:pre-wrap">${escapeHtml(payload.message)}</pre>
    ${actionButtonsHtml}
    <p style="color:#94a3b8;font-size:11px;margin-top:18px">UA: ${escapeHtml(request.headers.get("user-agent") || "")}</p>
    <p style="color:#94a3b8;font-size:11px">Referer: ${escapeHtml(request.headers.get("referer") || "")}</p>
  </body></html>`;

  let id;
  try {
    // §38 Comms Engine — canonical template contact.inbound.v1.
    const dispatch = await dispatchComms(env, {
      template_id: "contact.inbound.v1",
      to: [toAddr],
      params: {
        name: payload.name,
        email: payload.email,
        organisation: payload.company || payload.organisation || "",
        message: payload.message || "",
      },
      idempotency_key: `contact:${id || crypto.randomUUID()}:inbound`,
    });
    const resp = { ok: dispatch.ok, status: dispatch.status || (dispatch.ok ? 200 : 502) };
    if (!resp.ok) {
      const detail = JSON.stringify(dispatch);
      console.error("mail-sender returned", resp.status, detail);
      return new Response(
        JSON.stringify({ ok: false, fallback: "mailto", error: "send_failed_cf", status: resp.status }),
        { status: 502, headers: { "content-type": "application/json", "content-disposition": "inline" } },
      );
    }
    id = crypto.randomUUID();
  } catch (e) {
    console.error("cf mail-sender error", e?.message || String(e));
    return new Response(
      JSON.stringify({ ok: false, fallback: "mailto", error: "send_failed_cf", detail: e?.message || String(e) }),
      { status: 502, headers: { "content-type": "application/json", "content-disposition": "inline" } },
    );
  }

  // Submitter acknowledgement — every form submission gets a receipt
  // email from noreply@kyeprotocol.com with reply-to info@. Lightweight
  // version of the canonical expert-wall template (general contact
  // doesn't get the rich "what you unlock" / preview card / embed —
  // those are conversion-form scoped). Best-effort; failure is logged
  // but does not block the success response.
  try {
    const ackSubject = `KYE Protocol™ — we received your message`;
    const safeName = String(payload.name || "there").trim();
    const safeMsg = String(payload.message || "").trim();
    const previewMsg = safeMsg.length > 240 ? safeMsg.slice(0, 240) + "…" : safeMsg;

    const ackText =
      `Hi ${safeName},\n\n` +
      `Thanks for getting in touch. Your message is logged and a member of the team ` +
      `will reply within 3 business days (often sooner for sales + adoption topics).\n\n` +
      `WHILE YOU WAIT\n` +
      `──────────────\n` +
      `• Apply for an Audit Pilot™:  https://kyeprotocol.com/pilot-apply.html\n` +
      `• Browse the Evidence Pack demo:  https://kyeprotocol.com/evidence-pack-demo.html\n` +
      `• Read the whitepaper:  https://kyeprotocol.com/whitepaper.html\n` +
      `• Download the investor deck:  https://kyeprotocol.com/deck.html\n\n` +
      (safeMsg ? `WHAT YOU TOLD US\n────────────────\n${safeMsg}\n\n` : "") +
      `RECEIPT\n───────\n` +
      `Message ID:  ${id}\n` +
      `Submitted:   ${acceptedAt}\n` +
      `Topic:       ${topic}\n` +
      `Reply path:  info@kyeprotocol.com\n\n` +
      `If you didn't submit this, reply to this email and we'll void the entry.\n\n` +
      `— KYE Protocol™\n` +
      `https://kyeprotocol.com\n`;

    const ackHtml =
      `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0b0f1c;line-height:1.55;max-width:600px;margin:0 auto;padding:24px;background:#fbfbfd">` +
      `<div style="background:#0b0f1c;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;display:flex;align-items:center;justify-content:space-between">` +
        `<div style="font-weight:700;font-size:18px;letter-spacing:-0.01em">KYE Protocol&trade;</div>` +
        `<div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#a5b4fc">Contact</div>` +
      `</div>` +
      `<div style="background:#fff;padding:24px 22px;border:1px solid #e8eaed;border-top:0;border-radius:0 0 12px 12px">` +
        `<p style="margin:0 0 12px;font-size:16px">Hi <strong>${escapeHtml(safeName)}</strong>,</p>` +
        `<p style="margin:0 0 18px;font-size:15px;line-height:1.6">Thanks for getting in touch. Your message is logged and a member of the team will reply within <strong>3 business days</strong> (often sooner for sales + adoption topics).</p>` +

        `<h3 style="margin:0 0 12px;font-size:13px;letter-spacing:0.04em;color:#0b0f1c">While you wait</h3>` +
        `<ul style="margin:0 0 22px;padding-left:22px;font-size:14px;line-height:1.7;color:#0b0f1c">` +
          `<li><a href="https://kyeprotocol.com/pilot-apply.html" style="color:#6366f1;text-decoration:none">Apply for an Audit Pilot&trade;</a></li>` +
          `<li><a href="https://kyeprotocol.com/evidence-pack-demo.html" style="color:#6366f1;text-decoration:none">Browse the Evidence Pack demo</a></li>` +
          `<li><a href="https://kyeprotocol.com/whitepaper.html" style="color:#6366f1;text-decoration:none">Read the whitepaper</a></li>` +
          `<li><a href="https://kyeprotocol.com/deck.html" style="color:#6366f1;text-decoration:none">Download the investor deck</a></li>` +
        `</ul>` +

        (safeMsg
          ? `<h3 style="margin:0 0 8px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#555a72">What you told us</h3>` +
            `<blockquote style="margin:0 0 22px;padding:10px 14px;border-left:3px solid #6366f1;background:#f6f7fb;border-radius:0 6px 6px 0;font-size:13.5px;line-height:1.55;color:#0b0f1c">${escapeHtml(previewMsg)}</blockquote>`
          : "") +

        `<hr style="margin:24px 0 18px;border:0;border-top:1px solid #e8eaed">` +
        `<table style="width:100%;border-collapse:collapse;font-size:12px;color:#555a72">` +
          `<tr><td style="padding:3px 0;width:120px">Message ID</td><td style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#0b0f1c">${escapeHtml(id)}</td></tr>` +
          `<tr><td style="padding:3px 0">Submitted</td><td>${escapeHtml(acceptedAt)}</td></tr>` +
          `<tr><td style="padding:3px 0">Topic</td><td>${escapeHtml(topic)}</td></tr>` +
        `</table>` +
        `<p style="margin:18px 0 0;font-size:11.5px;color:#8993b0;line-height:1.5">If you didn't submit this, reply to this email and we'll void the entry. Replies go to <a href="mailto:info@kyeprotocol.com" style="color:#6366f1">info@kyeprotocol.com</a>.</p>` +
      `</div>` +
      `<p style="margin:14px 0 0;font-size:11px;color:#8993b0;text-align:center">KYE Protocol&trade; &middot; <a href="https://kyeprotocol.com" style="color:#6366f1">kyeprotocol.com</a></p>` +
      `</div>`;

    // §38 Comms Engine — canonical template contact.applicant-ack.v1.
    await dispatchComms(env, {
      template_id: "contact.applicant-ack.v1",
      to: [payload.email],
      params: { name: payload.name || "there", message_id: id },
      idempotency_key: `contact:${id}:applicant-ack`,
    });
  } catch (e) {
    console.error("contact submitter ack failed", e?.message || String(e));
  }

  // Banking-grade audit trail: persist every accepted contact submission
  // to D1 so we can prove who reached out and when. The binding is
  // optional — older deploys without the binding still succeed at
  // sending mail.
  if (env.KYE_DB) {
    try {
      // Schema authority: private/runtime/d1/migrations/011_contact_submissions.sql
      // applied before every Pages deploy (deploy-cloudflare-pages.yml).
      const ipHash = await sha256Hex(ip + ":" + acceptedAt.slice(0, 10));
      const uaHash = await sha256Hex(request.headers.get("user-agent") || "");
      const emailHash = await sha256Hex(String(payload.email).toLowerCase());
      await env.KYE_DB.prepare(
        `INSERT INTO contact_submissions (id, name, email, email_hash, organisation, phone, position, topic, message_len, ip_hash, ua_hash, provider_message_id, accepted_at, received_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).bind(
        id || crypto.randomUUID(),
        String(payload.name).slice(0, 200),
        String(payload.email).slice(0, 200),
        emailHash,
        String(payload.organisation || "").slice(0, 200),
        String(payload.phone || "").slice(0, 50),
        String(payload.position || "").slice(0, 100),
        topic,
        String(payload.message).length,
        ipHash,
        uaHash,
        id || null,
        acceptedAt,
        new Date().toISOString(),
      ).run();
    } catch (e) {
      // Persistence failure does NOT block the user response; the mail
      // already sent. Log so the deploy operator can recover.
      console.error("contact-db error", e?.message || String(e));
    }
  }

  return new Response(
    JSON.stringify({ ok: true, message_id: id }),
    { status: 200, headers: { "content-type": "application/json", "content-disposition": "inline" } },
  );
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, message: "POST a contact form here. See /docs for the contract." }),
    { headers: { "content-type": "application/json", "content-disposition": "inline" } },
  );
}
