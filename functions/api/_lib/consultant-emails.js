/**
 * consultant-emails.js — server-side renderers for KYE Consultant Programme™ mail.
 *
 * Each renderer is a pure function: `payload -> { subject, text, html }`.
 * No external dependencies, no fetches, no env access — the calling
 * handler in Agent B's territory wires the SMTP/MAIL service.
 *
 * Constraints (mandatory):
 *  - NO external CSS, NO web fonts (system stack only).
 *  - Max 600px wide.
 *  - Color contrast ≥ AA on white background.
 *  - Header band with KYE wordmark + "KYE Consultant Programme™" sub-band.
 *  - Body palette: #fbfbfd / #fff / #0b0f1c / #555a72 / #6366f1.
 *  - Plain-text version mirrors HTML structure.
 *  - Always includes a receipt table at the bottom.
 *  - Reply-to: info@kyeprotocol.com (set by caller).
 *
 * Stable signatures (do NOT change without updating the API handlers):
 *   renderWelcomeLead({ name, firm, message, lead_id, captured_at })
 *   renderCertificationAwarded({ name, firm, level, expires_at, evidence_pack_id, consultant_id, awarded_at })
 *   renderSuspended({ name, reason, can_reapply_at, consultant_id, suspended_at, appeal_email })
 *   renderTenantLinked({ consultant_name, consultant_id, tenant_name, tenant_id, scope, at, audience }) // audience: "consultant" | "tenant_owner"
 *   renderTenantRevoked({ consultant_name, consultant_id, tenant_name, tenant_id, at, by, reason, audience })
 */

// --------------------------------------------------------------------------
// Shared building blocks
// --------------------------------------------------------------------------

const PALETTE = {
  bg:      "#fbfbfd",
  card:    "#fff",
  ink:     "#0b0f1c",
  muted:   "#555a72",
  accent:  "#6366f1",
  border:  "#e8eaed",
  hairline:"#8993b0",
};

const FONT_STACK = "system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif";

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toISOString().replace("T", " ").slice(0, 19) + " UTC"; }
  catch { return String(iso); }
}

function fmtDay(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toISOString().slice(0, 10); }
  catch { return String(iso); }
}

/** Outer wrapper: 600px max, system font, light bg. */
function shell(innerHtml) {
  return (
    `<div style="font-family:${FONT_STACK};color:${PALETTE.ink};line-height:1.55;max-width:600px;margin:0 auto;padding:24px;background:${PALETTE.bg}">` +
    innerHtml +
    `<p style="margin:14px 0 0;font-size:11px;color:${PALETTE.hairline};text-align:center">KYE Protocol&trade; &middot; <a href="https://kyeprotocol.com" style="color:${PALETTE.accent}">kyeprotocol.com</a></p>` +
    `</div>`
  );
}

/** Header band — KYE wordmark + Consultant Programme sub-badge. */
function headerBand() {
  return (
    `<div style="background:${PALETTE.ink};color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;display:flex;align-items:center;justify-content:space-between">` +
    `<div style="font-weight:700;font-size:18px;letter-spacing:-0.01em">KYE Protocol&trade;</div>` +
    `<div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#a5b4fc">KYE Consultant Programme&trade;</div>` +
    `</div>`
  );
}

/** Body card opener (must be closed by bodyClose). */
function bodyOpen() {
  return `<div style="background:${PALETTE.card};padding:24px 22px;border:1px solid ${PALETTE.border};border-top:0;border-radius:0 0 12px 12px">`;
}
function bodyClose() { return `</div>`; }

/** Receipt table. rows is an array of [label, value]. */
function receiptHtml(rows) {
  const trs = rows.map(([k, v]) =>
    `<tr><td style="padding:3px 0;width:140px;color:${PALETTE.muted}">${escapeHtml(k)}</td><td style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:${PALETTE.ink};word-break:break-all">${escapeHtml(v)}</td></tr>`,
  ).join("");
  return (
    `<hr style="margin:24px 0 18px;border:0;border-top:1px solid ${PALETTE.border}">` +
    `<table style="width:100%;border-collapse:collapse;font-size:12px;color:${PALETTE.muted}">${trs}</table>`
  );
}

function receiptText(rows) {
  const w = 14;
  return rows.map(([k, v]) => `${(k + ":").padEnd(w)} ${v}`).join("\n");
}

function ctaPrimary(href, label) {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;padding:9px 16px;background:${PALETTE.accent};color:#fff;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px">${escapeHtml(label)}</a>`;
}
function ctaSecondary(href, label) {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;padding:9px 16px;background:#fff;color:${PALETTE.ink};border:1px solid ${PALETTE.border};border-radius:8px;text-decoration:none;font-weight:600;font-size:13px">${escapeHtml(label)}</a>`;
}

function footerLine(extra) {
  return `<p style="margin:18px 0 0;font-size:11.5px;color:${PALETTE.hairline};line-height:1.5">${extra || ""} Replies go to <a href="mailto:info@kyeprotocol.com" style="color:${PALETTE.accent}">info@kyeprotocol.com</a>.</p>`;
}

// --------------------------------------------------------------------------
// 1. Welcome lead — sent on form submission to /solutions/consultants.html
// --------------------------------------------------------------------------

export function renderWelcomeLead(payload) {
  const p = payload || {};
  const name = String(p.name || "there").trim();
  const firm = String(p.firm || "").trim();
  const role = String(p.role || "").trim();
  const message = String(p.message || "").trim();
  const leadId = String(p.lead_id || "");
  const capturedAt = p.captured_at || new Date().toISOString();

  // Embed snippet that will activate once the firm is approved + certified.
  // Pre-certification it renders empty (the widget displays a "preview blank"
  // placeholder). Mirrors the expert-wall ready-to-paste-embed pattern.
  const embedSnippet = `<iframe src="https://kyeprotocol.com/widgets/consultant-card/v1/?id=${encodeURIComponent(leadId)}" width="360" height="160" frameborder="0" loading="lazy" title="KYE Consultant Programme — firm card"></iframe>`;

  const subject = "Thanks — your KYE Consultant Programme™ enquiry is logged";

  const benefits = [
    ["Permanent attribution", "Every advisory action you sign is hash-linked to you. Cite-able in regulator response, board pack, court."],
    ["Signed certification pack", "On approval, your firm's certification pack is published in the public action chain — provable from the public API without contacting us."],
    ["Embeddable consultant card", "Paste on your firm site / LinkedIn article / proposals. Carries the signed pack as proof."],
    ["Marketplace listing", "Listed in the KYE Consultant Marketplace™ on certification — inbound demand + sector-search visibility."],
    ["Future feature: revenue share", "Tenants you bring in pay you a recurring share for the duration of the engagement (rolling out Q3)."],
  ];

  const trackUrl = `https://kyeprotocol.com/solutions/consultants.html#status?id=${encodeURIComponent(leadId)}`;

  const text =
    `Hi ${name},\n\n` +
    `Thanks for your interest in the KYE Consultant Programme™${firm ? ` on behalf of ${firm}` : ""}.\n\n` +
    `We'll be in touch within 2 business days. In the meantime — here's what you unlock when your firm is approved:\n\n` +
    `WHAT YOU UNLOCK\n` +
    `───────────────\n` +
    benefits.map((b, i) => `${i + 1}. ${b[0]}\n   ${b[1]}`).join("\n") + "\n\n" +
    `PREVIEW — how your listing will appear once approved\n` +
    `────────────────────────────────────────────────────\n` +
    `${name}${role ? `, ${role}` : ""}\n` +
    `${firm || "(firm pending)"}\n` +
    (message ? `“${message.slice(0, 200)}${message.length > 200 ? "…" : ""}”\n` : "") + "\n" +
    `EMBED CODE — ready to paste once approved\n` +
    `─────────────────────────────────────────\n` +
    `${embedSnippet}\n` +
    `(Renders a "preview blank" placeholder until your firm is certified — then activates live.)\n\n` +
    `WHAT HAPPENS NEXT\n` +
    `─────────────────\n` +
    `Within 2 business days a programme manager emails you with a 30-min scoping call invite. ` +
    `Founder-tier applications are reviewed personally; Partner-tier applications are routed to the GTM team.\n\n` +
    (message ? `WHAT YOU TOLD US\n────────────────\n${message}\n\n` : "") +
    `RECEIPT\n───────\n` +
    receiptText([
      ["Lead ID", leadId || "—"],
      ["Captured", fmtDate(capturedAt)],
      ["Tier", "pending review"],
      ["Event", "consultant.lead.captured"],
    ]) + "\n\n" +
    `See the Consultant Marketplace:  https://kyeprotocol.com/marketplace/consultants.html\n` +
    `Track your application:           ${trackUrl}\n\n` +
    `— KYE Protocol™ Consultant Programme™\n` +
    `https://kyeprotocol.com/solutions/consultants.html\n`;

  const benefitsHtml = benefits.map((b) =>
    `<li style="margin-bottom:10px"><strong>${escapeHtml(b[0])}</strong><br><span style="color:${PALETTE.muted};font-size:13.5px">${escapeHtml(b[1])}</span></li>`,
  ).join("");

  const html = shell(
    headerBand() +
    bodyOpen() +
    `<p style="margin:0 0 12px;font-size:16px">Hi <strong>${escapeHtml(name)}</strong>,</p>` +
    `<p style="margin:0 0 18px;font-size:15px;line-height:1.6">Thanks for your interest in the KYE Consultant Programme&trade;${firm ? ` on behalf of <strong>${escapeHtml(firm)}</strong>` : ""}. A member of the team will follow up within <strong>2 business days</strong>.</p>` +

    `<h3 style="margin:24px 0 12px;font-size:13px;letter-spacing:0.04em;color:${PALETTE.ink}">What KYE gives you as a consultant</h3>` +
    `<ol style="margin:0 0 22px;padding-left:22px;font-size:14px;line-height:1.65;color:${PALETTE.ink}">${benefitsHtml}</ol>` +

    `<h3 style="margin:0 0 10px;font-size:13px;letter-spacing:0.04em;color:${PALETTE.ink}">Read first</h3>` +
    `<div style="margin:0 0 22px;display:flex;gap:10px;flex-wrap:wrap">` +
      ctaPrimary("https://kyeprotocol.com/solutions/consultants.html", "Programme overview →") +
      ctaSecondary("https://kyeprotocol.com/solutions/consultants/brief.html", "Consultant brief") +
    `</div>` +

    (message
      ? `<h3 style="margin:0 0 8px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${PALETTE.muted}">What you told us</h3>` +
        `<blockquote style="margin:0 0 18px;padding:10px 14px;border-left:3px solid ${PALETTE.accent};background:${PALETTE.bg};border-radius:0 6px 6px 0;font-size:13.5px;line-height:1.55;color:${PALETTE.ink}">${escapeHtml(message)}</blockquote>`
      : "") +

    receiptHtml([
      ["Lead ID", leadId || "—"],
      ["Captured", fmtDate(capturedAt)],
      ["Event", "consultant.lead.captured"],
    ]) +
    footerLine("If you didn't submit this enquiry, ignore this email — we'll auto-purge the lead in 30 days.") +
    bodyClose(),
  );

  return { subject, text, html };
}

// --------------------------------------------------------------------------
// 2. Certification awarded
// --------------------------------------------------------------------------

export function renderCertificationAwarded(payload) {
  const p = payload || {};
  const name = String(p.name || "there").trim();
  const firm = String(p.firm || "").trim();
  const level = String(p.level || "certified").trim();
  const expiresAt = p.expires_at || null;
  const evidencePackId = String(p.evidence_pack_id || "");
  const consultantId = String(p.consultant_id || "");
  const awardedAt = p.awarded_at || new Date().toISOString();

  const listingUrl = `https://kyeprotocol.com/marketplace/consultants/${encodeURIComponent(consultantId)}.html`;
  const badgeEmbedUrl = `https://kyeprotocol.com/widgets/consultant-badge/v1/?id=${encodeURIComponent(consultantId)}`;
  const badgeSnippet = `<iframe src="${badgeEmbedUrl}" width="320" height="120" frameborder="0" loading="lazy" title="KYE Consultant Programme — certification badge"></iframe>`;

  const subject = `You're certified — KYE Consultant Programme™ (${level})`;

  const text =
    `Hi ${name},\n\n` +
    `You're now a ${level.toUpperCase()} consultant in the KYE Consultant Programme™${firm ? ` (${firm})` : ""}.\n\n` +
    `WHAT'S LIVE NOW\n` +
    `───────────────\n` +
    `• Your marketplace listing:  ${listingUrl}\n` +
    `• Your signed certification pack is published in the public action chain.\n` +
    `• Your console at admin.kyeprotocol.com is unlocked for cross-tenant attestation.\n\n` +
    `BADGE EMBED CODE\n` +
    `────────────────\n` +
    `${badgeSnippet}\n\n` +
    `Paste this on your firm site / LinkedIn article / proposal PDFs. The signed pack is fetched live — it cannot be faked or stale-cached.\n\n` +
    `RECEIPT\n───────\n` +
    receiptText([
      ["Consultant ID", consultantId || "—"],
      ["Awarded", fmtDate(awardedAt)],
      ["Level", level],
      ["Expires", fmtDay(expiresAt)],
      ["Evidence pack", evidencePackId || "—"],
      ["Event", "consultant.certification.awarded"],
    ]) + "\n\n" +
    `Recertification window opens 60 days before expiry. We'll email you.\n\n` +
    `— KYE Protocol™ Consultant Programme™\n` +
    `https://kyeprotocol.com/marketplace/consultants.html\n`;

  const html = shell(
    headerBand() +
    bodyOpen() +
    `<p style="margin:0 0 12px;font-size:16px">Hi <strong>${escapeHtml(name)}</strong>,</p>` +
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.6">You're now <strong>${escapeHtml(level)}</strong> in the KYE Consultant Programme&trade;${firm ? ` on behalf of <strong>${escapeHtml(firm)}</strong>` : ""}. The signed certification pack is in the public action chain.</p>` +

    `<div style="background:${PALETTE.bg};border:1px solid ${PALETTE.border};border-radius:10px;padding:16px;margin:0 0 22px">` +
      `<div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${PALETTE.muted};margin-bottom:6px">Certification</div>` +
      `<div style="font-size:16px;font-weight:700;color:${PALETTE.ink}">${escapeHtml(level)} &middot; <span style="color:${PALETTE.accent}">${escapeHtml(firm || "—")}</span></div>` +
      `<div style="font-size:12.5px;color:${PALETTE.muted};margin-top:6px">Expires ${escapeHtml(fmtDay(expiresAt))} &middot; pack <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(99,102,241,0.10);color:${PALETTE.accent};padding:1px 6px;border-radius:4px">${escapeHtml(evidencePackId || "—")}</code></div>` +
    `</div>` +

    `<h3 style="margin:0 0 10px;font-size:13px;letter-spacing:0.04em;color:${PALETTE.ink}">Your marketplace listing is live</h3>` +
    `<div style="margin:0 0 22px;display:flex;gap:10px;flex-wrap:wrap">` +
      ctaPrimary(listingUrl, "View your listing →") +
      ctaSecondary("https://admin.kyeprotocol.com/consultants.html", "Open consultant console") +
    `</div>` +

    `<h3 style="margin:0 0 8px;font-size:13px;letter-spacing:0.04em;color:${PALETTE.ink}">Badge embed code</h3>` +
    `<p style="margin:0 0 8px;font-size:13px;color:${PALETTE.muted}">Paste on your firm site / LinkedIn article / proposals. The signed pack is fetched live; the badge proves itself.</p>` +
    `<pre style="margin:0 0 22px;padding:12px 14px;background:${PALETTE.ink};color:#a5b4fc;border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;line-height:1.5;overflow-x:auto;white-space:pre-wrap;word-break:break-all">${escapeHtml(badgeSnippet)}</pre>` +

    `<p style="margin:0 0 14px;font-size:13.5px;color:${PALETTE.muted}">Recertification window opens 60 days before expiry &mdash; we'll email you.</p>` +

    receiptHtml([
      ["Consultant ID", consultantId || "—"],
      ["Awarded", fmtDate(awardedAt)],
      ["Level", level],
      ["Expires", fmtDay(expiresAt)],
      ["Evidence pack", evidencePackId || "—"],
      ["Event", "consultant.certification.awarded"],
    ]) +
    footerLine("") +
    bodyClose(),
  );

  return { subject, text, html };
}

// --------------------------------------------------------------------------
// 3. Suspended
// --------------------------------------------------------------------------

export function renderSuspended(payload) {
  const p = payload || {};
  const name = String(p.name || "there").trim();
  const reason = String(p.reason || "").trim();
  const canReapplyAt = p.can_reapply_at || null;
  const consultantId = String(p.consultant_id || "");
  const suspendedAt = p.suspended_at || new Date().toISOString();
  const appealEmail = String(p.appeal_email || "appeals@kyeprotocol.com");

  const subject = "Your KYE Consultant Programme™ status is suspended";

  const text =
    `Hi ${name},\n\n` +
    `Your status in the KYE Consultant Programme™ is suspended, effective ${fmtDate(suspendedAt)}.\n\n` +
    `REASON\n` +
    `──────\n` +
    `${reason || "(no detailed reason recorded — contact appeals for context)"}\n\n` +
    `WHAT THIS MEANS\n` +
    `───────────────\n` +
    `• Your marketplace listing is hidden.\n` +
    `• Existing tenant links are paused; no new tenant attestations can be signed under your identity.\n` +
    `• Your signed action history remains intact — suspension does not rewrite history.\n\n` +
    `NEXT STEPS\n` +
    `──────────\n` +
    `• Eligible to re-apply on:  ${fmtDay(canReapplyAt) || "TBC — contact appeals"}\n` +
    `• Appeal address:  ${appealEmail}\n` +
    `  Quote your consultant ID and we'll route within 5 business days.\n\n` +
    `RECEIPT\n───────\n` +
    receiptText([
      ["Consultant ID", consultantId || "—"],
      ["Suspended", fmtDate(suspendedAt)],
      ["Can re-apply", fmtDay(canReapplyAt)],
      ["Event", "consultant.suspended"],
    ]) + "\n\n" +
    `— KYE Protocol™ Consultant Programme™\n`;

  const html = shell(
    headerBand() +
    bodyOpen() +
    `<p style="margin:0 0 12px;font-size:16px">Hi <strong>${escapeHtml(name)}</strong>,</p>` +
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.6">Your status in the KYE Consultant Programme&trade; is <strong>suspended</strong>, effective <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px">${escapeHtml(fmtDate(suspendedAt))}</code>.</p>` +

    `<h3 style="margin:18px 0 8px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${PALETTE.muted}">Reason</h3>` +
    `<blockquote style="margin:0 0 18px;padding:10px 14px;border-left:3px solid ${PALETTE.accent};background:${PALETTE.bg};border-radius:0 6px 6px 0;font-size:13.5px;line-height:1.55;color:${PALETTE.ink}">${escapeHtml(reason || "(no detailed reason recorded — contact appeals for context)")}</blockquote>` +

    `<h3 style="margin:0 0 8px;font-size:13px;letter-spacing:0.04em;color:${PALETTE.ink}">What this means</h3>` +
    `<ul style="margin:0 0 18px;padding-left:22px;font-size:14px;line-height:1.65;color:${PALETTE.ink}">` +
      `<li>Your marketplace listing is hidden.</li>` +
      `<li>Existing tenant links are paused. No new attestations can be signed under your identity.</li>` +
      `<li>Your signed action history remains intact &mdash; suspension does not rewrite history.</li>` +
    `</ul>` +

    `<h3 style="margin:0 0 8px;font-size:13px;letter-spacing:0.04em;color:${PALETTE.ink}">Next steps</h3>` +
    `<p style="margin:0 0 6px;font-size:14px;color:${PALETTE.ink}">Eligible to re-apply on <strong>${escapeHtml(fmtDay(canReapplyAt) || "TBC — contact appeals")}</strong>.</p>` +
    `<p style="margin:0 0 18px;font-size:14px;color:${PALETTE.ink}">Appeal address: <a href="mailto:${escapeHtml(appealEmail)}" style="color:${PALETTE.accent}">${escapeHtml(appealEmail)}</a>. Quote your consultant ID; we route within 5 business days.</p>` +

    receiptHtml([
      ["Consultant ID", consultantId || "—"],
      ["Suspended", fmtDate(suspendedAt)],
      ["Can re-apply", fmtDay(canReapplyAt)],
      ["Event", "consultant.suspended"],
    ]) +
    footerLine("") +
    bodyClose(),
  );

  return { subject, text, html };
}

// --------------------------------------------------------------------------
// 4. Tenant linked — sent to BOTH tenant owner AND consultant
//    Caller picks audience: "consultant" | "tenant_owner"
// --------------------------------------------------------------------------

export function renderTenantLinked(payload) {
  const p = payload || {};
  const consultantName = String(p.consultant_name || "the consultant").trim();
  const consultantId = String(p.consultant_id || "");
  const tenantName = String(p.tenant_name || "your tenant").trim();
  const tenantId = String(p.tenant_id || "");
  const scope = String(p.scope || "—").trim();
  const at = p.at || new Date().toISOString();
  const audience = p.audience === "consultant" ? "consultant" : "tenant_owner";

  const chainUrl = `https://kyeprotocol.com/audit/chain.html?tenant=${encodeURIComponent(tenantId)}&consultant=${encodeURIComponent(consultantId)}`;
  const consoleUrl = audience === "consultant"
    ? `https://admin.kyeprotocol.com/consultants/${encodeURIComponent(consultantId)}.html`
    : `https://app.kyeprotocol.com/consultants.html`;

  const subject = audience === "consultant"
    ? `You've been attested into ${tenantName} — KYE Consultant Programme™`
    : `${consultantName} has been added as your KYE consultant`;

  const body = audience === "consultant"
    ? {
        intro: `You've been attested into the tenant <strong>${escapeHtml(tenantName)}</strong> with scope <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(99,102,241,0.10);color:${PALETTE.accent};padding:1px 6px;border-radius:4px">${escapeHtml(scope)}</code>. Every action you take in this tenant is hash-linked to your consultant ID.`,
        introText: `You've been attested into the tenant ${tenantName} with scope ${scope}. Every action you take is hash-linked to your consultant ID.`,
      }
    : {
        intro: `We've added <strong>${escapeHtml(consultantName)}</strong> as your KYE Consultant with scope <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(99,102,241,0.10);color:${PALETTE.accent};padding:1px 6px;border-radius:4px">${escapeHtml(scope)}</code>. Their actions appear in your signed audit chain under their identity, not yours.`,
        introText: `We've added ${consultantName} as your KYE Consultant with scope ${scope}. Their actions appear in your signed audit chain under their identity, not yours.`,
      };

  const text =
    `Hello,\n\n` +
    `${body.introText}\n\n` +
    `VIEW THE LINK\n` +
    `─────────────\n` +
    `Signed action chain:  ${chainUrl}\n` +
    `Console:              ${consoleUrl}\n\n` +
    `If this wasn't expected, revoke from the console immediately. Revocation is itself a signed action — auditable.\n\n` +
    `RECEIPT\n───────\n` +
    receiptText([
      ["Consultant", `${consultantName} (${consultantId || "—"})`],
      ["Tenant", `${tenantName} (${tenantId || "—"})`],
      ["Scope", scope],
      ["Linked at", fmtDate(at)],
      ["Audience", audience],
      ["Event", "consultant.tenant.linked"],
    ]) + "\n\n" +
    `— KYE Protocol™ Consultant Programme™\n`;

  const html = shell(
    headerBand() +
    bodyOpen() +
    `<p style="margin:0 0 12px;font-size:16px">Hello,</p>` +
    `<p style="margin:0 0 18px;font-size:15px;line-height:1.6">${body.intro}</p>` +

    `<div style="margin:0 0 22px;display:flex;gap:10px;flex-wrap:wrap">` +
      ctaPrimary(chainUrl, "View signed chain →") +
      ctaSecondary(consoleUrl, "Open console") +
    `</div>` +

    `<p style="margin:0 0 18px;font-size:13.5px;color:${PALETTE.muted}">If this wasn't expected, revoke from the console immediately. Revocation is itself a signed action &mdash; auditable.</p>` +

    receiptHtml([
      ["Consultant", `${consultantName} (${consultantId || "—"})`],
      ["Tenant", `${tenantName} (${tenantId || "—"})`],
      ["Scope", scope],
      ["Linked at", fmtDate(at)],
      ["Audience", audience],
      ["Event", "consultant.tenant.linked"],
    ]) +
    footerLine("") +
    bodyClose(),
  );

  return { subject, text, html };
}

// --------------------------------------------------------------------------
// 5. Tenant link revoked
// --------------------------------------------------------------------------

export function renderTenantRevoked(payload) {
  const p = payload || {};
  const consultantName = String(p.consultant_name || "the consultant").trim();
  const consultantId = String(p.consultant_id || "");
  const tenantName = String(p.tenant_name || "your tenant").trim();
  const tenantId = String(p.tenant_id || "");
  const at = p.at || new Date().toISOString();
  const by = String(p.by || "owner").trim();
  const reason = String(p.reason || "").trim();
  const audience = p.audience === "consultant" ? "consultant" : "tenant_owner";

  const chainUrl = `https://kyeprotocol.com/audit/chain.html?tenant=${encodeURIComponent(tenantId)}&consultant=${encodeURIComponent(consultantId)}`;

  const subject = audience === "consultant"
    ? `Your access to ${tenantName} has been revoked — KYE Consultant Programme™`
    : `${consultantName}'s access to ${tenantName} has been revoked`;

  const introText = audience === "consultant"
    ? `Your KYE consultant link to ${tenantName} has been revoked by ${by}, effective ${fmtDate(at)}. You can no longer sign new actions in this tenant.`
    : `${consultantName}'s consultant link to ${tenantName} has been revoked by ${by}, effective ${fmtDate(at)}. They can no longer sign new actions in this tenant.`;

  const introHtml = audience === "consultant"
    ? `Your KYE consultant link to <strong>${escapeHtml(tenantName)}</strong> has been revoked by <code>${escapeHtml(by)}</code>, effective <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px">${escapeHtml(fmtDate(at))}</code>. You can no longer sign new actions in this tenant.`
    : `<strong>${escapeHtml(consultantName)}</strong>'s consultant link to <strong>${escapeHtml(tenantName)}</strong> has been revoked by <code>${escapeHtml(by)}</code>, effective <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px">${escapeHtml(fmtDate(at))}</code>. They can no longer sign new actions in this tenant.`;

  const text =
    `Hello,\n\n` +
    `${introText}\n\n` +
    (reason ? `REASON\n──────\n${reason}\n\n` : "") +
    `Past signed actions remain intact — revocation does not rewrite history.\n\n` +
    `Signed chain:  ${chainUrl}\n\n` +
    `RECEIPT\n───────\n` +
    receiptText([
      ["Consultant", `${consultantName} (${consultantId || "—"})`],
      ["Tenant", `${tenantName} (${tenantId || "—"})`],
      ["Revoked at", fmtDate(at)],
      ["Revoked by", by],
      ["Audience", audience],
      ["Event", "consultant.tenant.revoked"],
    ]) + "\n\n" +
    `— KYE Protocol™ Consultant Programme™\n`;

  const html = shell(
    headerBand() +
    bodyOpen() +
    `<p style="margin:0 0 12px;font-size:16px">Hello,</p>` +
    `<p style="margin:0 0 18px;font-size:15px;line-height:1.6">${introHtml}</p>` +

    (reason
      ? `<h3 style="margin:18px 0 8px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${PALETTE.muted}">Reason</h3>` +
        `<blockquote style="margin:0 0 18px;padding:10px 14px;border-left:3px solid ${PALETTE.accent};background:${PALETTE.bg};border-radius:0 6px 6px 0;font-size:13.5px;line-height:1.55;color:${PALETTE.ink}">${escapeHtml(reason)}</blockquote>`
      : "") +

    `<p style="margin:0 0 18px;font-size:13.5px;color:${PALETTE.muted}">Past signed actions remain intact &mdash; revocation does not rewrite history.</p>` +

    `<div style="margin:0 0 22px;display:flex;gap:10px;flex-wrap:wrap">` +
      ctaPrimary(chainUrl, "View signed chain →") +
    `</div>` +

    receiptHtml([
      ["Consultant", `${consultantName} (${consultantId || "—"})`],
      ["Tenant", `${tenantName} (${tenantId || "—"})`],
      ["Revoked at", fmtDate(at)],
      ["Revoked by", by],
      ["Audience", audience],
      ["Event", "consultant.tenant.revoked"],
    ]) +
    footerLine("") +
    bodyClose(),
  );

  return { subject, text, html };
}

// --------------------------------------------------------------------------
// Default export — convenient namespace for callers that prefer a single import.
// --------------------------------------------------------------------------

export default {
  renderWelcomeLead,
  renderCertificationAwarded,
  renderSuspended,
  renderTenantLinked,
  renderTenantRevoked,
};
