/**
 * Comms Engine client — the ONE thin client every consumer uses to send
 * outbound communications. Constitution §38 — KYE Comms Engine™.
 *
 * Red line: NO Pages Function may call `fetch(env.MAIL_PROVIDER_API_URL, ...)`
 * directly. Every outbound communication routes through this client →
 * kye-comms-engine-worker. The comms-manifest-alive CI gate enforces.
 *
 * Usage:
 *   import { dispatchComms } from "./_lib/comms-dispatch.js";
 *   await dispatchComms(env, {
 *     template_id: "persona-intake.admin-alert.v1",
 *     to: [env.CONTACT_TO || "info@kyeprotocol.com"],
 *     params: { label, organisation, fields_html, fields_text, actions_html, actions_text },
 *     idempotency_key: `intake:${persona}:${application_id}:admin-alert`,
 *   });
 */

export async function dispatchComms(env, { template_id, to, params, idempotency_key, tenant_id }) {
  const base = env.COMMS_ENGINE_BASE_URL || "https://comms.kyeprotocol.com";
  const url = `${base}/v1/comms/dispatch`;
  const body = {
    template_id,
    to: Array.isArray(to) ? to : [to],
    params: params || {},
    idempotency_key: idempotency_key || null,
    tenant_id: tenant_id || "kye:tenant:platform",
  };
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.COMMS_ENGINE_AUTH_HEADER && { authorization: env.COMMS_ENGINE_AUTH_HEADER }),
      },
      body: JSON.stringify(body),
      // Hard ceiling — a slow or unreachable engine must never hang the
      // caller. Callers run dispatchComms off the request path
      // (waitUntil), so a generous-but-bounded window is safe.
      signal: AbortSignal.timeout(30000),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => "");
      return { ok: false, status: resp.status, detail: detail.slice(0, 500) };
    }
    const out = await resp.json().catch(() => ({}));
    return { ok: true, ...out };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}
