/**
 * Cloudflare Pages Function — POST /api/auditor-onboard
 *
 * Backs public/site/auditors/onboard.html. Audit-firm onboarding —
 * captures PCAOB/ICAEW/IFAC firm number, audit-firm tier, sectors
 * served. Mirrors persona-intake handler.
 */
import { handleIntake } from "./_lib/persona-intake.js";

export const onRequestPost = (ctx) =>
  handleIntake(ctx, {
    persona: "auditor",
    table: "auditor_onboard_applications",
    sku_id: "KYE-AUDITOR-ONBOARD-001",
    label: "Auditor firm onboarding",
    adminPanelUrl: "https://admin.kyeprotocol.com/auditor-applications.html",
    event_family: "internal.auditor.onboard",
    custom_fields: ["firm_registry_id", "firm_registry_body", "firm_tier", "sectors_served"],
  });

export function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, service: "auditor-onboard", accepts: "POST", sku_id: "KYE-AUDITOR-ONBOARD-001" }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } },
  );
}
