/* canonical-counts.js — Constitution §0 + §0.14.3.
 *
 * Tiny client-side hydrator that reads the canonical-counts.json
 * sidecar and updates every `[data-canonical-count="<key>"]` span on
 * the page. Falls back silently to the baked snapshot (the text
 * already in the span at SSR time) if the fetch fails or JS is off,
 * so pages remain legible without JavaScript.
 *
 * Doctrine: marketing pages MUST NOT carry numeric truth. The
 * truth lives in `canonical-counts.json`, generated from
 * `internal` by `scripts/build-canonical-counts.mjs`. The
 * baked numbers in HTML are progressive-enhancement fallbacks,
 * kept in sync by `scripts/sync-marketing-counters.mjs` (called
 * automatically by the pre-push hook on every SOT change).
 *
 * Usage in marketing HTML:
 *   <span data-canonical-count="schemas">425</span> JSON Schemas
 *   <span data-canonical-count="rule_packs">25</span> rule packs
 *
 * Keys exposed (mirrors scripts/build-canonical-counts.mjs):
 *   schemas | fixtures | example_payloads | openapi_operations
 *   rule_packs | dictionaries | sector_packs | profiles | trademarks
 *   frameworks | requirements
 */
(function () {
  "use strict";

  // Resolve the sidecar URL relative to this script so the hydrator
  // works from every public/site/ subpath without baking absolute
  // paths into the HTML.
  function sidecarURL() {
    try {
      var here = document.currentScript && document.currentScript.src;
      if (!here) {
        // currentScript is null when the script is loaded via
        // module/async; fall back to a known path relative to origin.
        return "/assets/canonical-counts.json";
      }
      return here.replace(/canonical-counts\.js(\?.*)?$/, "canonical-counts.json");
    } catch (_) {
      return "/assets/canonical-counts.json";
    }
  }

  function hydrate(counts) {
    if (!counts || typeof counts !== "object") return;
    var nodes = document.querySelectorAll("[data-canonical-count]");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var key = n.getAttribute("data-canonical-count");
      if (!key || !(key in counts)) continue;
      var fresh = String(counts[key]);
      if (n.textContent !== fresh) n.textContent = fresh;
    }
  }

  function run() {
    if (typeof fetch !== "function") return; // ancient UAs — keep the baked fallback
    fetch(sidecarURL(), { credentials: "omit", cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || j.schema !== "kye.canonical_counts.v1") return;
        hydrate(j.counts || {});
      })
      .catch(function () { /* baked fallback stays */ });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();
