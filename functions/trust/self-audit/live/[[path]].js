/**
 * Cloudflare Pages Function — GET /trust/self-audit/live/<date>/[bundle.json]
 *
 * Serves the PUBLIC, patent-safe, production-Ed25519-signed LIVE self-audit
 * bundles that the kye-self-audit-daemon Worker publishes to the shared
 * kye-self-audit R2 bucket under the `trust/self-audit/live/` prefix.
 *
 * This is the public read-side of §0.3 self-governance-on-production: anyone
 * can fetch the latest (or a dated) live bundle and verify the Ed25519
 * signature against /trust/self-audit-jwks.json (production key class) using
 * the same `node scripts/verify-self-audit.mjs` procedure. The replay
 * MECHANISM stays patent-track; the DISCLOSED proof is the signature.
 *
 * Routing (catch-all [[path]]):
 *   /trust/self-audit/live/                  → latest/bundle.json (index)
 *   /trust/self-audit/live/latest            → latest/bundle.json
 *   /trust/self-audit/live/latest/bundle.json
 *   /trust/self-audit/live/<YYYY-MM-DD>/     → <date>/bundle.json
 *   /trust/self-audit/live/<YYYY-MM-DD>/bundle.json
 *
 * Binding: KYE_SELF_AUDIT_R2 (R2, bucket kye-self-audit) — the SAME bucket the
 * daemon writes to (§0 single bucket, no parallel store). When the binding is
 * absent (e.g. the bucket not yet attached to the Pages project), this returns
 * a 503 with an honest, machine-readable body — never a fake bundle.
 *
 * Constitution: §0.3 · §0.4 (Replay-Proof™ from public keys) · §16
 * (Cloudflare-native) · §33 (only patent-safe public surface) · §43
 * (machine-readable).
 */

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=600",
      "x-kye-trust-surface": "self-audit-live",
      ...extraHeaders,
    },
  });
}

// Map the request path segments after /trust/self-audit/live/ onto the R2 key.
// Only date-shaped (YYYY-MM-DD) or "latest" partitions are addressable; any
// other shape is rejected (no arbitrary R2 traversal).
function resolveR2Key(pathParam) {
  const segs = (Array.isArray(pathParam) ? pathParam : String(pathParam || "").split("/"))
    .filter(Boolean);
  let partition;
  if (segs.length === 0) {
    partition = "latest";
  } else {
    const p = segs[0];
    if (p === "latest" || /^\d{4}-\d{2}-\d{2}$/.test(p)) partition = p;
    else return null;
  }
  // The only object served per partition is bundle.json.
  if (segs.length >= 2 && segs[1] !== "bundle.json") return null;
  return `trust/self-audit/live/${partition}/bundle.json`;
}

export async function onRequestGet(ctx) {
  const { env, params } = ctx;
  const key = resolveR2Key(params?.path);
  if (!key) {
    return json(
      { ok: false, error: "not_found", detail: "addressable as /trust/self-audit/live/{latest|YYYY-MM-DD}/bundle.json" },
      404,
    );
  }

  if (!env?.KYE_SELF_AUDIT_R2) {
    // Honest, machine-readable fail — never a synthesised bundle.
    return json(
      {
        ok: false,
        error: "r2_binding_unavailable",
        detail: "KYE_SELF_AUDIT_R2 is not bound to this Pages project yet — attach the kye-self-audit bucket. The daemon publishes live bundles to trust/self-audit/live/<date>/bundle.json in that bucket.",
        verify: "Once available, fetch this URL + /trust/self-audit-jwks.json and run `node scripts/verify-self-audit.mjs --base https://kyeprotocol.com`.",
      },
      503,
    );
  }

  const obj = await env.KYE_SELF_AUDIT_R2.get(key);
  if (!obj) {
    return json(
      { ok: false, error: "no_live_bundle", detail: `no live self-audit bundle at ${key} yet — the daemon publishes one on each run.` },
      404,
    );
  }

  // Serve the bundle bytes verbatim (signed JSON envelope). Content type +
  // cache headers make it directly consumable by the verifier + dashboards.
  const body = await obj.text();
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300, stale-while-revalidate=600",
      "x-kye-trust-surface": "self-audit-live",
      "x-kye-key-class": "production",
    },
  });
}
