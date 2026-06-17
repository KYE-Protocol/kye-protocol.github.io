// GENERATED — do NOT edit. Browser copy of scripts/lib/site-authority-score.mjs
// (the ONE canonical KYE Site Authority™ scorer, §0). Regenerate: node scripts/build-site-authority-browser.mjs
/**
 * site-authority-score.mjs — deterministic KYE Site Authority™ scorer.
 *
 * The ONE scorer (§0). Pure function: a set of OBSERVABLE public signals about a
 * site in, a scored kye.site_authority_score.v1 envelope out. Same input ⇒
 * byte-identical scored content (no wall-clock / random / PID in the result, §0.20).
 *
 * NON-FAKEABLE by construction: it scores only observable, site-published signals
 * (presence of llms.txt / robots.txt / sitemap, schema.org / structured metadata,
 * AI-disclosure tags, MCP / agent endpoints, cited-evidence presence, change-
 * governance feeds, registry membership) — NEVER a self-asserted claim. A site
 * cannot raise its score by asserting it is good; it raises its score by PUBLISHING
 * the verifiable signal.
 *
 * §0.25 / §70 honesty bar: the output is a posture score (evidenced / governed /
 * disclosed / authority-exists) — it is NEVER a truth score, a trust score, or a
 * true/false judgement about the site or its operator.
 *
 * Privacy-by-design: the scorer takes only public, site-published signals. It never
 * sees, ingests, or scores a visitor's browsing data.
 *
 * REUSE, not parallel-define: the score envelope is kye.site_authority_score.v1; the
 * six dimensions are the §0.16 / §70 canon. No parallel scoring vocabulary.
 *
 * Environment-agnostic ESM (node 20+, Cloudflare Workers, browsers). The browser copy
 * at public/site/assets/site-authority-score.js is derived from this file by
 * scripts/build-site-authority-browser.mjs (folded into build-derived-all so a scorer
 * change regenerates the asset and the *-fresh gate catches drift, §0.20).
 */
export const SITE_AUTHORITY_SCORER_VERSION = "site-authority/1.0.0";

/**
 * The canonical signal catalogue. Each dimension weighs a fixed, ordered set of
 * OBSERVABLE signals. Order is fixed (deterministic iteration, §0.20). A signal is
 * either present (a verifiable public fact) or absent (a named gap). Nothing here
 * scores a self-asserted claim — every signal is something a third party can fetch
 * and confirm.
 */
export const SIGNAL_CATALOGUE = Object.freeze({
  content_authority: [
    { signal: "schema_org", attests: "structured schema.org metadata is published so agents can resolve entities, authorship, and provenance" },
    { signal: "author_metadata", attests: "author / publisher identity is machine-readable in page metadata" },
    { signal: "canonical_urls", attests: "canonical URLs are declared so authority resolves to one source per page" },
    { signal: "jsonld_org", attests: "an Organization JSON-LD block names the operating entity" },
  ],
  publishing_evidence: [
    { signal: "cited_evidence", attests: "published claims carry cited, fetchable evidence (not bare assertions)" },
    { signal: "evidence_index", attests: "a machine-readable evidence index / Evidence Pack surface is published" },
    { signal: "replay_proof", attests: "a replay-provable seal lets a reader verify the posture from published keys alone" },
  ],
  agent_readiness: [
    { signal: "llms_txt", attests: "an llms.txt is published so AI agents have a declared entry contract" },
    { signal: "robots_txt", attests: "a robots.txt declares crawl posture for automated agents" },
    { signal: "sitemap", attests: "a sitemap is published so agents can enumerate covered pages" },
    { signal: "ai_disclosure", attests: "an AI-disclosure / AI-usage tag discloses how AI is used on the site" },
  ],
  change_governance: [
    { signal: "change_feed", attests: "a change feed / changelog discloses how site authority changes over time" },
    { signal: "last_modified", attests: "last-modified / dated revision signals are published per resource" },
    { signal: "version_pin", attests: "content / policy versions are pinned so changes are attributable" },
  ],
  action_authority: [
    { signal: "agent_endpoint", attests: "an MCP / agent endpoint (e.g. /.well-known/mcp) is disclosed for governed agent action" },
    { signal: "well_known", attests: "a /.well-known declaration advertises the site's machine contracts" },
    { signal: "auth_contract", attests: "an action / authorization contract is published for agent-initiated actions" },
  ],
  trust_registry: [
    { signal: "registry_member", attests: "the site holds a verified KYE Site Authority Registry™ record (lookup-able authority)" },
    { signal: "badge_present", attests: "the embeddable Site Authority badge links the site to its public registry record" },
  ],
});

const DIMENSIONS = Object.freeze([
  "content_authority",
  "publishing_evidence",
  "agent_readiness",
  "change_governance",
  "action_authority",
  "trust_registry",
]);

// Equal dimension weighting: the composite is the mean of the six dimension scores.
// Deterministic + transparent; no hidden weighting that could be gamed.
function bandFor(score) {
  if (score >= 80) return "authoritative";
  if (score >= 55) return "established";
  if (score >= 25) return "developing";
  return "foundational";
}

/**
 * score(signals, mode) → kye.site_authority_score.v1
 *
 * @param {object} signals  Observable signals. Shape: { domain: string,
 *   present: string[] }  where `present` lists the signal ids found present.
 *   Any id not in `present` is treated as an absent (gap) signal. Unknown ids are
 *   ignored (forward-compatible).
 * @param {"observed"|"verified"} mode  Honest provenance flag (§0.25).
 */
export function score(signals, mode = "observed") {
  if (!signals || typeof signals !== "object") throw new Error("site-authority score: signals object required");
  const domain = String(signals.domain || "").toLowerCase();
  const present = new Set(Array.isArray(signals.present) ? signals.present.map(String) : []);
  if (mode !== "observed" && mode !== "verified") throw new Error(`site-authority score: invalid mode '${mode}'`);

  const dimension_scores = {};
  const gaps = [];
  let signalsEvaluated = 0;

  for (const dim of DIMENSIONS) {
    const catalogue = SIGNAL_CATALOGUE[dim];
    const found = [];
    for (const entry of catalogue) {
      signalsEvaluated += 1;
      if (present.has(entry.signal)) {
        found.push(entry.signal);
      } else {
        gaps.push({
          dimension: dim,
          signal: entry.signal,
          message: `Missing: ${entry.attests}.`,
        });
      }
    }
    const total = catalogue.length;
    const dimScore = Math.round((100 * found.length) / total);
    dimension_scores[dim] = {
      score: dimScore,
      signals_present: found.length,
      signals_total: total,
      present: found,
    };
  }

  // Composite = mean of the six dimension scores, rounded.
  const composite = Math.round(
    DIMENSIONS.reduce((sum, d) => sum + dimension_scores[d].score, 0) / DIMENSIONS.length
  );

  return {
    schema_version: "kye.site_authority_score.v1",
    mode,
    domain,
    score: composite,
    band: bandFor(composite),
    dimension_scores,
    gaps,
    signals_evaluated: signalsEvaluated,
    scorer_version: SITE_AUTHORITY_SCORER_VERSION,
  };
}
