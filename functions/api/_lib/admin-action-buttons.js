/**
 * Canonical admin-action button helper.
 *
 * Single source of truth for "send an admin notification with
 * one-click approve / reject (or any pair of bounded actions)
 * buttons in the email body, plus a link to the admin panel".
 *
 * Every actionable admin notification across the protocol — pilot
 * applications, consultant leads, partner applications, trainer
 * applications, auditor onboarding, expert reviews, key rotations,
 * deploy gates, report-delivery opt-ins, etc. — uses THIS helper.
 *
 * Constitution: §27 §7 (Email-Action Token) + §27 §4 (Dual-Channel
 * Admin — every action must be doable in BOTH the admin panel
 * AND via signed email link).
 *
 * Usage:
 *
 *   import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";
 *
 *   const { approveUrl, rejectUrl, html, text } = await renderAdminActionButtons({
 *     env,
 *     workflow_id: `kye:audit-pilot:acme.audit-pilot.2026Q3`,
 *     primary:   { action: "approve", label: "Approve pilot scope" },
 *     secondary: { action: "reject",  label: "Reject" },
 *     adminPanelUrl: "https://admin.kyeprotocol.com/onboarding/triage.html",
 *   });
 *
 *   // Then embed `html` inside the admin notification email body,
 *   // and `text` inside the plain-text body.
 *
 * Patent-safety: this file does not disclose any KYE mechanism.
 * It consumes the canonical email-action-token library — the same
 * vendor-documented signing recipe GitHub publishes for webhook
 * verification — and adds no novel cryptographic construction.
 */
import { mintEmailActionToken } from "./email-action-token.js";

const ADMIN_HOST = "https://admin.kyeprotocol.com";

/**
 * Build approve/reject buttons + plain-text fallbacks for an admin
 * notification email. Both buttons converge on the canonical admin
 * dispatcher at admin.kyeprotocol.com/email-action.
 *
 * @param {object} opts
 * @param {object} opts.env                       Worker env
 * @param {string} opts.workflow_id               URN of the row (e.g. kye:audit-pilot:...)
 * @param {{action: string, label: string, color?: string}} opts.primary    primary CTA (usually approve)
 * @param {{action: string, label: string, color?: string}} [opts.secondary] secondary CTA (usually reject)
 * @param {string} [opts.adminPanelUrl]           url to the admin-panel page that lists this row
 * @param {number} [opts.ttlSeconds]              override default TTL
 * @returns {Promise<{ approveUrl: string, rejectUrl: string|null, html: string, text: string }>}
 */
export async function renderAdminActionButtons(opts) {
  const {
    env, workflow_id, primary, secondary,
    adminPanelUrl, ttlSeconds,
  } = opts;
  if (!env || !workflow_id || !primary?.action || !primary?.label) {
    throw new Error("renderAdminActionButtons: missing required fields");
  }

  const primaryToken = await mintEmailActionToken({
    env, workflow_id, action: primary.action, ttlSeconds,
  });
  const primaryUrl = `${ADMIN_HOST}/email-action?token=${encodeURIComponent(primaryToken)}`;

  let secondaryUrl = null;
  let secondaryToken = null;
  if (secondary?.action && secondary?.label) {
    secondaryToken = await mintEmailActionToken({
      env, workflow_id, action: secondary.action, ttlSeconds,
    });
    secondaryUrl = `${ADMIN_HOST}/email-action?token=${encodeURIComponent(secondaryToken)}`;
  }

  const primaryColor   = primary.color   || "#6366f1";
  const secondaryColor = secondary?.color || "#1f2937";

  const adminLink = adminPanelUrl
    ? `<p style="color:#6b7280;font-size:12.5px;margin-top:18px">` +
      `Or open the queue in the admin panel: ` +
      `<a href="${adminPanelUrl}" style="color:#6366f1">${escapeHtml(adminPanelUrl)}</a></p>`
    : "";

  const html =
    `<div style="margin:24px 0 12px">` +
      `<a href="${primaryUrl}" style="display:inline-block;background:${primaryColor};color:#fff;padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:600;margin-right:8px">${escapeHtml(primary.label)}</a>` +
      (secondaryUrl
        ? `<a href="${secondaryUrl}" style="display:inline-block;background:${secondaryColor};color:#fff;padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(secondary.label)}</a>`
        : "") +
    `</div>` +
    `<p style="color:#6b7280;font-size:12.5px;margin-top:14px">` +
    `Single-use links. ${secondaryUrl ? "Approve and reject paths are bound to distinct tokens; a stolen approve link cannot be reused as a reject. " : ""}` +
    `Action recorded in the per-tenant audit chain with <code>used_by_ip_hash</code> + <code>used_by_ua_hash</code> at the moment of click.` +
    `</p>` +
    adminLink;

  const text =
    `${primary.label}: ${primaryUrl}\n` +
    (secondaryUrl ? `${secondary.label}: ${secondaryUrl}\n` : "") +
    (adminPanelUrl ? `\nOr open the admin panel: ${adminPanelUrl}\n` : "");

  return {
    approveUrl: primaryUrl,
    rejectUrl:  secondaryUrl,
    html,
    text,
  };
}

function escapeHtml(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
