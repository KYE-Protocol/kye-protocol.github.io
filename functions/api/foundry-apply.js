/**
 * Cloudflare Pages Function — POST /api/foundry-apply
 *
 * Backs public/site/sector-pack-foundry/apply.html.
 * KYE Sector Pack Foundry™ intake (§54) — three-tier qualification-gated
 * commercial program (KYE-FOUNDRY-{SCOUT,BUILD,VENTURE}). Sits on
 * top of §49 as engagement_type=partner + specialization=sector-pack-foundry.
 * Schema: kye.foundry.application.v1 (11 canonical questions; amended
 * 13 → 11 on 2026-06-01 — the partner-self-selected budget and
 * revenue-model-proposed questions were removed as KYE™-dictated, not
 * partner-chosen, per §54 §4).
 *
 * Tier resolution: the canonical Foundry catalogue declares three
 * SKUs (SCOUT £10-25k · BUILD £75-150k · VENTURE £250k+). Earlier
 * revisions of this handler hardcoded sku_id="KYE-FOUNDRY-SCOUT" for
 * every applicant, which silently blocked Build + Venture revenue
 * paths — the form collected tier_requested but the persisted row +
 * admin alert always read "SCOUT". This handler now resolves the SKU
 * from request.body.tier_requested ∈ {scout, build, venture}, falling
 * back to SCOUT when missing/invalid. Keeps the §54 gate green
 * (the canonical sku_id list is unchanged) while restoring the
 * intended revenue funnel.
 */
import { handleIntake } from "./_lib/persona-intake.js";

const FOUNDRY_TIERS = new Set(["scout", "build", "venture"]);

function resolveFoundrySkuId(body) {
  const raw = String(body?.tier_requested || "").trim().toLowerCase();
  const tier = FOUNDRY_TIERS.has(raw) ? raw : "scout";
  return `KYE-FOUNDRY-${tier.toUpperCase()}`;
}

export const onRequestPost = (ctx) =>
  handleIntake(ctx, {
    persona: "foundry",
    table: "foundry_applications",
    sku_id: resolveFoundrySkuId,
    label: "Foundry application",
    adminPanelUrl: "https://admin.kyeprotocol.com/foundry-applications.html",
    event_family: "internal.foundry.application",
    custom_fields: [
      "framework_name",
      "domain_expertise",
      "ip_ownership",
      "no_conflicting_ip",
      "nda_signed",
      "exclusivity_requested",
      "buyer_network",
      "tier_requested",
    ],
    // Foundry ships its own applicant confirmation template per §54.
    applicant_confirmation_template_id: "foundry.applicant-confirmation.v1",
    applicant_confirmation_extra_params: (row) => ({
      tier_requested: row.tier_requested || "scout",
    }),
  });

export function onRequestGet() {
  return new Response(
    JSON.stringify({
      ok: true,
      service: "foundry-apply",
      accepts: "POST",
      sku_ids: ["KYE-FOUNDRY-SCOUT", "KYE-FOUNDRY-BUILD", "KYE-FOUNDRY-VENTURE"],
      tier_field: "tier_requested",
      tier_default: "scout",
    }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } },
  );
}
