/**
 * Cloudflare Pages Function — POST /api/report-subscribe
 *
 * Backs public/site/library.html + the homepage reports CTA modal.
 * §62 (KYE Governed Research Rail™) report-edition subscription intake.
 *
 * §0 / §62 §7: this is NOT a parallel subscription form. A reader
 * subscribing to free report cadences submits a §49 Universal Engagement
 * Rail application with engagement_type="subscriber" (constitution §49
 * §2.1). The capture rides the SAME canonical persona-intake handler as
 * trainer-apply / partner-apply / auditor-onboard — one validate →
 * rate-limit → persist → audit-emit → admin-alert → auto-reply path.
 *
 * report_preferences (the visitor's series / sector / audience / cadence
 * picks) are projections over the §62 canonical report-matrix axis
 * registries; the modal sources them from
 * public/site/assets/derived-report-categories.json (a derived projection,
 * never a hardcoded list). The picks arrive serialized in the
 * report_preferences custom field and are recorded against the engagement.
 *
 * No SKU: KYE-RESEARCH-SUB-NONE is a state-only free lead-capture flow
 * (the §49 poc no-SKU precedent), so the suffix is NONE not a numeric SKU.
 */
import { handleIntake } from "./_lib/persona-intake.js";

export const onRequestPost = (ctx) =>
  handleIntake(ctx, {
    persona: "report-subscriber",
    table: "report_subscriptions",
    sku_id: "KYE-RESEARCH-SUB-NONE",
    label: "Governed research subscription",
    adminPanelUrl: "https://admin.kyeprotocol.com/engagement-applications.html",
    event_family: "internal.subscriber.application",
    custom_fields: ["report_preferences"],
  });

export function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, service: "report-subscribe", accepts: "POST", engagement_type: "subscriber", sku_id: "KYE-RESEARCH-SUB-NONE" }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } },
  );
}
