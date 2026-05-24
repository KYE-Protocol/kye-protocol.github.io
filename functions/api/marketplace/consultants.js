/**
 * Cloudflare Pages Function — /api/marketplace/consultants
 *
 * Public marketplace listing for certified consultants. Lists every
 * consultant whose status is in {'onboarding','certified'} so the
 * Consultant Marketplace™ page (/marketplace/consultants.html) can
 * render the live directory.
 *
 * Schema source (constitution §0):
 *   private/runtime/d1/migrations/008_consultant_programme.sql
 *     CREATE TABLE consultants (id, display_name, email, country,
 *       sectors_json, languages_json, bio, website, linkedin,
 *       status, certification_level, ...).
 *
 * Pipeline (user-facing → marketplace):
 *   1. Visitor submits /solutions/consultants.html → /api/consultant-lead
 *      → row in consultant_leads (status='captured').
 *   2. Admin reviews + qualifies → INSERT into consultants
 *      (status='onboarding'); admin endpoint owns this transition.
 *   3. Admin grants certification → consultants.status='certified',
 *      certification_level set.
 *   4. /api/marketplace/consultants (this file) returns every row
 *      with status in {'onboarding','certified'} — so applicants see
 *      preview cards and certified firms see full listings.
 *
 * Query parameters (all optional):
 *   ?sector=<tag>            — filter where sectors_json contains tag
 *   ?jurisdiction=<iso2>     — filter where country = iso2
 *   ?level=<tier>            — filter on certification_level
 *   ?q=<term>                — case-insensitive name / bio match
 *   ?limit=<n>               — page size (default 60, max 200)
 *   ?cursor=<created_at>     — pagination cursor
 *
 * Privacy:
 *   - email is NEVER returned (kept private in D1).
 *   - applicant rows (consultant_leads) are NEVER returned by this
 *     endpoint; only the curated `consultants` table.
 *
 * Cache-Control: 5 minutes on the edge so a Cloudflare colo doesn't
 * hammer D1 on every marketplace page load.
 */

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": status === 200 ? "public, max-age=300, s-maxage=300" : "no-store",
      ...extraHeaders,
    },
  });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // No binding → return an honest empty result so the marketplace
  // page renders gracefully (no consultants yet) instead of erroring.
  if (!env.KYE_DB) {
    return json({ ok: true, consultants: [], total: 0, not_provisioned: true });
  }

  const sector = (url.searchParams.get("sector") || "").trim().toLowerCase();
  const jurisdiction = (url.searchParams.get("jurisdiction") || "").trim().toUpperCase().slice(0, 2);
  const level = (url.searchParams.get("level") || "").trim().toLowerCase();
  const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 64);
  let limit = parseInt(url.searchParams.get("limit") || "60", 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 60;
  if (limit > 200) limit = 200;

  // Pull every visible consultant; filter in JS for the JSON-array
  // sectors_json field (D1's SQLite JSON1 is available but a simple
  // post-filter is more portable + the table is small enough — the
  // status filter at the DB level keeps the working set <1000 even
  // at scale, well within Workers CPU budget).
  let rows;
  try {
    const r = await env.KYE_DB.prepare(
      `SELECT id, display_name, country, sectors_json, languages_json,
              bio, website, linkedin, status, certification_level,
              attribution_kid, created_at
       FROM consultants
       WHERE status IN ('onboarding','certified')
         AND deleted_at IS NULL
       ORDER BY
         CASE certification_level
           WHEN 'master'       THEN 1
           WHEN 'professional' THEN 2
           WHEN 'associate'    THEN 3
           ELSE 9
         END,
         created_at DESC
       LIMIT ?`,
    ).bind(limit + 50).all();
    rows = r.results || [];
  } catch (e) {
    // No such table → not provisioned yet. Don't crash the marketplace.
    if (String(e?.message || e).match(/no such table/i)) {
      return json({ ok: true, consultants: [], total: 0, not_provisioned: true });
    }
    return json({ ok: false, error: "query_failed", message: String(e?.message || e).slice(0, 200) }, 500);
  }

  let consultants = rows.map((r) => {
    let sectors = [];
    let languages = [];
    try { sectors   = JSON.parse(r.sectors_json   || "[]"); } catch { /* ignore */ }
    try { languages = JSON.parse(r.languages_json || "[]"); } catch { /* ignore */ }
    return {
      id: r.id,
      display_name: r.display_name,
      country: r.country,
      sectors,
      languages,
      bio: r.bio,
      website: r.website,
      linkedin: r.linkedin,
      status: r.status,
      certification_level: r.certification_level,
      attribution_kid: r.attribution_kid,
      created_at: r.created_at,
    };
  });

  // Post-filters
  if (sector) consultants = consultants.filter((c) => c.sectors?.includes?.(sector));
  if (jurisdiction) consultants = consultants.filter((c) => (c.country || "").toUpperCase() === jurisdiction);
  if (level) consultants = consultants.filter((c) => (c.certification_level || "").toLowerCase() === level);
  if (q) {
    consultants = consultants.filter((c) =>
      (c.display_name || "").toLowerCase().includes(q) ||
      (c.bio || "").toLowerCase().includes(q),
    );
  }

  consultants = consultants.slice(0, limit);

  // Build canonical facet counts for the marketplace filter UI.
  const facets = { sectors: {}, jurisdictions: {}, levels: {} };
  for (const c of consultants) {
    (c.sectors || []).forEach((s) => { facets.sectors[s] = (facets.sectors[s] || 0) + 1; });
    if (c.country) facets.jurisdictions[c.country] = (facets.jurisdictions[c.country] || 0) + 1;
    if (c.certification_level) facets.levels[c.certification_level] = (facets.levels[c.certification_level] || 0) + 1;
  }

  return json({
    ok: true,
    consultants,
    total: consultants.length,
    facets,
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "https://kyeprotocol.com",
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "86400",
    },
  });
}
