/**
 * Cloudflare Pages Function — POST /api/trainer-apply
 *
 * Backs public/site/trainers.html. Trainer Programme intake — three
 * certification levels (Trainer, Sector Specialist Trainer, Master
 * Trainer). Mirrors the canonical persona-intake pattern via the
 * shared handler at _lib/persona-intake.js.
 */
import { handleIntake } from "./_lib/persona-intake.js";

export const onRequestPost = (ctx) =>
  handleIntake(ctx, {
    persona: "trainer",
    table: "trainer_applications",
    sku_id: "KYE-TRAINER-APPLY-001",
    label: "Trainer application",
    adminPanelUrl: "https://admin.kyeprotocol.com/trainer-applications.html",
    event_family: "internal.trainer.application",
    custom_fields: ["audience", "sectors"],
  });

export function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, service: "trainer-apply", accepts: "POST", sku_id: "KYE-TRAINER-APPLY-001" }),
    { headers: { "content-type": "application/json", "cache-control": "no-store" } },
  );
}
