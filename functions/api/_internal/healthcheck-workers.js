/**
 * /api/_internal/healthcheck-workers
 *
 * Internal fan-out healthcheck for every deployed KYE Worker.
 *
 * Because every Worker has `workers_dev = false` and no public route,
 * the only way to reach `/healthz` from outside Cloudflare is via a
 * Service binding from a Pages Function (or another Worker).
 *
 * This function probes each Worker via its Service binding (configured
 * on the kye-protocol Pages project) and returns a single JSON payload
 * that the healthcheck-workers.yml workflow archives to
 * _diagnostics/healthcheck/<ts>.json.
 *
 * kye-mail-sender is tested indirectly: a HEAD-like ping is sent to
 *   `https://kye-mail-sender/healthz` via env.MAIL.fetch (the canonical
 *   Service binding used by every other surface).
 *
 * Auth: this endpoint is gated by a shared secret in
 * HEALTHCHECK_INTERNAL_TOKEN. The GitHub workflow passes it as
 *   Authorization: Bearer <token>
 *
 * Locked by constitution doc 5 §CI and doc 8 §Apps-Dashboards (Admin
 * Console-only diagnostics surface is _internal/*).
 */

const WORKERS = [
  // [binding, worker-name, has-healthz?]
  // Binding names are LOCAL to the kye-protocol Pages project's Service
  // bindings — they must match the project's actual binding keys (see
  // the CF dashboard or pages-projects-get's deployment_configs.production
  // .services). The shorter forms below (EVIDENCE_ASSEMBLER vs the prior
  // EVIDENCE_PACK_ASSEMBLER, etc.) match the deployed reality — declared
  // worker-name-aligned longer forms drifted from the bindings, leaving
  // 5 workers silently invisible to the fan-out. Renaming the Pages
  // bindings to the longer / worker-name-aligned form is a separate
  // canonical-naming cleanup (§16) — tracked but not blocking.
  ["MAIL", "kye-mail-sender", true],
  ["ONBOARDING_AGENT", "kye-onboarding-agent", true],
  ["WEBHOOK_DISPATCHER", "kye-webhook-dispatcher", true],
  ["REVOCATION_CASCADE", "kye-revocation-cascade", true],
  ["EVIDENCE_ASSEMBLER", "kye-evidence-pack-assembler", true],
  ["AUDIT_REPLAY", "kye-audit-replay-orchestrator", true],
  ["STRIPE_METER", "kye-stripe-meter", true],
  ["COMPLIANCE_REFRESH", "kye-compliance-card-refresh", true],
  ["DRIFT_DETECTOR", "kye-drift-detector", true],
  ["SELF_AUDIT", "kye-self-audit-daemon", true],
  ["DSAR_AGENT", "kye-dsar-agent", true],
  ["REPLAY_PROOF", "kye-replay-proof-generator", true],
  ["PILOT_TRIAGE_AGENT", "kye-pilot-triage-agent", true],
  // Wave 2 (§45 high-risk behavioural-gap closure, 2026-05-23) — 6 agent
  // Workers + the deployed PDP transport (kye-pdp covers decision/purpose/
  // authority engines, one probe → three subjects) + the audit-chain
  // transport (covers evidence engine). All carry /healthz; the Pages
  // Service bindings are added by .github/workflows/provision-high-risk-
  // bindings.yml and declared canonically in private/specs/pages-bindings
  // /registry.json (the pages-bindings-alive reconciler asserts the
  // bijection). Decay-deadline for the §45 unenforced[] entries flips
  // once the workflow runs + DNS propagates.
  ["AUDIT_CHAIN",          "kye-audit-chain-worker",      true],
  ["AUDIT_PILOT_AGENT",    "kye-audit-pilot-agent",       true],
  ["DSAR_EVIDENCE_AGENT",  "kye-dsar-evidence-agent",     true],
  ["ENTITLEMENTS_AGENT",   "kye-entitlements-agent",      true],
  ["EVENT_CLASSIFIER_AGENT", "kye-event-classifier-agent", true],
  ["EVENT_CORRELATOR_AGENT", "kye-event-correlator-agent", true],
  ["NOTIFICATION_AGENT",   "kye-notification-agent",      true],
  ["PDP",                  "kye-pdp",                     true],
  // Wave 5 (§45 high-risk: commercial-lifecycle-agent closes the
  // money-touching behavioural-gap). The worker is queue-driven; the
  // /healthz fetch handler was added so the §44 probe can verify the
  // deploy is alive AND the canonical state-machine + SKU manifest
  // bundled correctly (bundle-integrity check).
  ["COMMERCIAL_LIFECYCLE_WORKER", "kye-commercial-lifecycle-worker", true],
  // Wave 6 (§45 high-risk: connector-onboarding-agent closes the
  // signed-trust-assertion behavioural-gap). The worker is queue-
  // driven AND already exposed /healthz before today; the prior
  // enforcement-map "no wrangler.toml" reason was stale — the worker
  // wrapper at private/runtime/connector-onboarding-agent-worker/
  // has had a wrangler.toml + /healthz fetch handler since 2026-05-
  // 19. Registering here finally wires it into the §44 probe set.
  ["CONNECTOR_ONBOARDING_AGENT", "kye-connector-onboarding-agent", true],
  // Wave 6 (§45 high-risk: ecosystem-engine closes the last
  // behavioural-gap). Ecosystem-engine is a library — its surface IS
  // the customer-facing partner/connector/marketplace/widget fleet
  // (per the §45 enforcement-map reason). The kye-connector-certifier
  // worker is the closest deployed ecosystem-surface Worker — it
  // certifies third-party connectors with signed records. Picking it
  // as the probe target binds the ecosystem-engine subject to a real
  // executing worker. The worker now exposes both /health (legacy)
  // and /healthz (constitution §44 canonical naming).
  ["CONNECTOR_CERTIFIER", "kye-connector-certifier", true],
];

function json(b, s = 200) {
  return new Response(JSON.stringify(b, null, 2), {
    status: s,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function probe(env, binding, name) {
  const t0 = Date.now();
  const bind = env[binding];
  if (!bind || typeof bind.fetch !== "function") {
    return {
      name,
      status: "unhealthy",
      checks: null,
      latency_ms: Date.now() - t0,
      error: `binding_missing:${binding}`,
    };
  }
  try {
    const resp = await bind.fetch(`https://${name}/healthz`, {
      method: "GET",
      headers: { "x-kye-healthcheck": "1" },
    });
    const latency_ms = Date.now() - t0;
    const text = await resp.text();
    let body = null;
    try { body = JSON.parse(text); } catch (_) { /* plain-text /healthz is OK */ }
    const ok = resp.ok && (body?.ok !== false);
    return {
      name,
      status: ok ? "healthy" : "unhealthy",
      checks: body?.checks ?? null,
      version: body?.version ?? null,
      deployed_at: body?.deployed_at ?? null,
      http_status: resp.status,
      latency_ms,
      error: ok ? null : (body?.error || text.slice(0, 200)),
    };
  } catch (e) {
    return {
      name,
      status: "unhealthy",
      checks: null,
      latency_ms: Date.now() - t0,
      error: `fetch_failed:${e?.message || String(e)}`,
    };
  }
}

export async function onRequestGet({ request, env }) {
  // Shared-secret gate. The workflow sets HEALTHCHECK_INTERNAL_TOKEN
  // as a Pages env var; the workflow caller sends it as a bearer.
  const auth = request.headers.get("authorization") || "";
  const expected = env.HEALTHCHECK_INTERNAL_TOKEN;
  if (expected && auth !== `Bearer ${expected}`) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }
  const run_at = new Date().toISOString();
  const results = await Promise.all(
    WORKERS.map(([binding, name]) => probe(env, binding, name)),
  );
  const unhealthy = results.filter(r => r.status === "unhealthy");
  return json({
    run_at,
    workers: results,
    summary: {
      total: results.length,
      healthy: results.length - unhealthy.length,
      unhealthy: unhealthy.length,
      unhealthy_names: unhealthy.map(r => r.name),
    },
  }, unhealthy.length > 0 ? 207 : 200);
}
