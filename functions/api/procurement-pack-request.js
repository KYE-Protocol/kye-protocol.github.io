/**
 * Cloudflare Pages Function — POST /api/procurement-pack-request
 *
 * Receives a procurement-pack request (DPA / sub-processor list /
 * SOC 2 attestation status / BCP summary / incident response
 * summary). Captures the requesting firm + intended use, emits an
 * admin email with embedded approve/reject buttons, and (post-
 * approval) the admin returns a signed-URL bundle via the dual-
 * channel admin reply flow.
 *
 * Wired into engage.html#procurement-pack and the buyers/banking
 * tier landing pages.
 *
 * Universal pattern §27 §4 — mirrors engage-access.js + audit-pilot.js.
 */
import { handleIntake } from "./_lib/persona-intake.js";

export const onRequestPost = (ctx) =>
  handleIntake(ctx, {
    persona: "procurement-pack",
    table: "procurement_pack_requests",
    sku_id: "KYE-PROCUREMENT-PACK-001",
    label: "Procurement pack request",
    adminPanelUrl: "https://admin.kyeprotocol.com/engage-access-requests.html",
    event_family: "internal.procurement_pack.request",
    custom_fields: ["intended_use", "tier", "frameworks_in_scope"],
  });

export function onRequestGet() {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "procurement-pack-request",
      accepts: "POST",
      sku_id: "KYE-PROCUREMENT-PACK-001",
      contents: [
        "DPA (GDPR Art. 28 + EEA SCCs)",
        "Sub-processor manifest (kye.subprocessor.v1)",
        "SOC 2 attestation status",
        "ISO 27001 status",
        "BCP / DR summary",
        "Incident response playbook summary",
        "HSM / KMS integration matrix",
        "Per-framework control mappings",
      ],
    }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } },
  );
}
