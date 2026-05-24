/**
 * Cloudflare Pages Function — POST /api/partner-apply
 *
 * Backs public/site/partners.html (and the new partners-apply CTA).
 * Partner Programme intake — four tiers (technology / SI / channel /
 * reseller). Mirrors persona-intake handler.
 */
import { handleIntake } from "./_lib/persona-intake.js";

export const onRequestPost = (ctx) =>
  handleIntake(ctx, {
    persona: "partner",
    table: "partner_applications",
    sku_id: "KYE-PARTNER-APPLY-001",
    label: "Partner application",
    adminPanelUrl: "https://admin.kyeprotocol.com/partner-applications.html",
    event_family: "internal.partner.application",
    custom_fields: ["partner_type", "deal_geography", "first_customer"],
  });

export function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, service: "partner-apply", accepts: "POST", sku_id: "KYE-PARTNER-APPLY-001" }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } },
  );
}
