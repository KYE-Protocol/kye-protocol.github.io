/* KYE Basel Governance Hub — risk-report lineage proof demo.
 * Runs entirely in the browser. Real logic, no stubs:
 *   - assembles a sample risk report's data-lineage evidence chain
 *     (sources → transformations → embedded model outputs → assembled report)
 *   - computes a real SHA-256 over canonical JSON (recomputable in a terminal)
 *   - seals the chain, then lets the reader tamper with a reported number and
 *     re-verify: the recomputed hash no longer matches the sealed hash, so the
 *     tampered report is refused (risk_report_lineage_capture_block).
 * Mirrors the kye:rule-pack:model-risk-data-governance action-admissibility gate.
 * All organisation names are fictional sample data (Acme / Globex).
 */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }

  // Canonical-JSON serializer: sorted keys, stable output → stable hash.
  function canonical(value) {
    if (Array.isArray(value)) {
      return "[" + value.map(canonical).join(",") + "]";
    }
    if (value && typeof value === "object") {
      return "{" + Object.keys(value).sort().map(function (k) {
        return JSON.stringify(k) + ":" + canonical(value[k]);
      }).join(",") + "}";
    }
    return JSON.stringify(value);
  }

  async function sha256Hex(str) {
    var bytes = new TextEncoder().encode(str);
    var digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.prototype.map.call(new Uint8Array(digest), function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  }

  // ---- Fictional sample data (Acme / Globex — no real organisations). ----
  var SOURCES = [
    { asset_id: "kye:data-asset:acme:loan-book-extract", custodian: "acme-credit-data-office", as_of: "2026-06-10" },
    { asset_id: "kye:data-asset:acme:collateral-register", custodian: "acme-collateral-ops", as_of: "2026-06-10" },
    { asset_id: "kye:data-asset:acme:counterparty-master", custodian: "acme-entity-data-office", as_of: "2026-06-10" }
  ];

  var TRANSFORMATIONS = [
    { step: "aggregate-by-counterparty", actor: "acme-risk-aggregation-service", at: "2026-06-10T18:05:00Z" },
    { step: "reconcile-to-general-ledger", actor: "acme-finance-reconciliation", at: "2026-06-10T18:20:00Z" },
    { step: "manual-adjustment-overlay", actor: "kye:principal:acme-senior-risk-analyst", at: "2026-06-10T18:40:00Z", basis: "documented overlay memo, named approver recorded" }
  ];

  var MODELS = [
    { model_id: "kye:model:acme:counterparty-exposure", version: "4.2.1", validation_ref: "kye:validation:acme:2026-Q1-cce-421", validated_until: "2027-03-31" },
    { model_id: "kye:model:acme:collateral-haircut", version: "2.0.0", validation_ref: "kye:validation:acme:2026-Q1-chm-200", validated_until: "2027-03-31" }
  ];

  var REPORT_LINES = [
    { metric: "Largest single-counterparty exposure (Globex Industrial Holdings)", value: "412.6m", model_ref: "kye:model:acme:counterparty-exposure@4.2.1" },
    { metric: "Top-20 counterparty concentration", value: "23.4%", model_ref: "kye:model:acme:counterparty-exposure@4.2.1" },
    { metric: "Collateral-adjusted net exposure", value: "268.1m", model_ref: "kye:model:acme:collateral-haircut@2.0.0" }
  ];

  var sealedHash = null;

  function buildReport(lineValueOverride) {
    var lines = REPORT_LINES.map(function (l, i) {
      var v = (i === 0 && lineValueOverride) ? lineValueOverride : l.value;
      return { metric: l.metric, value: v, model_ref: l.model_ref };
    });
    return {
      schema: "kye.evidence.pack.v1",
      subject: "kye:risk-report:acme:board-credit-risk-pack:2026-06",
      action: "file-risk-report",
      named_authority: "kye:principal:acme-chief-risk-officer",
      lineage: {
        sources: SOURCES,
        transformations: TRANSFORMATIONS,
        embedded_models: MODELS
      },
      report_lines: lines,
      sealed_at: "2026-06-11T09:00:00Z"
    };
  }

  function rowsHtml() {
    var rows = [];
    SOURCES.forEach(function (s) {
      rows.push("<li><strong>Source</strong> — <code>" + s.asset_id + "</code> · custodian <code>" + s.custodian + "</code> · as of " + s.as_of + "</li>");
    });
    TRANSFORMATIONS.forEach(function (t) {
      rows.push("<li><strong>Transformation</strong> — " + t.step + " · actor <code>" + t.actor + "</code> · " + t.at + (t.basis ? " · " + t.basis : "") + "</li>");
    });
    MODELS.forEach(function (m) {
      rows.push("<li><strong>Model output</strong> — <code>" + m.model_id + "</code> v" + m.version + " · validation <code>" + m.validation_ref + "</code> · valid until " + m.validated_until + "</li>");
    });
    return rows.join("");
  }

  async function seal() {
    var pack = buildReport(null);
    var canonicalJson = canonical(pack);
    sealedHash = await sha256Hex(canonicalJson);
    $("lineage-steps").innerHTML = rowsHtml();
    $("seal-hash").textContent = "sha256:" + sealedHash;
    $("seal-json").textContent = JSON.stringify(pack, null, 2);
    $("verify-result").innerHTML =
      "Sealed. Recompute it yourself: serialise the evidence pack as canonical JSON " +
      "(keys sorted, no whitespace) and run <code>printf '%s' '&lt;canonical-json&gt;' | shasum -a 256</code>.";
  }

  async function verify() {
    if (!sealedHash) { await seal(); }
    var override = $("tamper-value").value.trim();
    var pack = buildReport(override || null);
    var hash = await sha256Hex(canonical(pack));
    var match = hash === sealedHash;
    if (match) {
      $("verify-result").innerHTML =
        '<strong>✓ MATCH</strong> — recomputed <code>sha256:' + hash + '</code> equals the sealed hash. ' +
        "The report is exactly the one whose lineage was sealed: every number traces to its sources, " +
        "transformations, and model versions. The filing may proceed.";
    } else {
      $("verify-result").innerHTML =
        '<strong>✗ MISMATCH</strong> — recomputed <code>sha256:' + hash + '</code> does not equal the sealed ' +
        '<code>sha256:' + sealedHash + '</code>. The reported figure no longer matches the lineage-sealed report. ' +
        "At the action-admissibility gate this filing is refused with reason code " +
        "<code>risk_report_lineage_capture_block</code> and routed dual-channel to the named risk-reporting owner.";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    seal().catch(function (e) {
      $("verify-result").textContent = "Demo error: " + (e && e.message ? e.message : e);
    });
    var btn = $("verify-btn");
    if (btn) btn.addEventListener("click", function () {
      verify().catch(function (e) {
        $("verify-result").textContent = "Demo error: " + (e && e.message ? e.message : e);
      });
    });
    var reset = $("reset-btn");
    if (reset) reset.addEventListener("click", function () {
      $("tamper-value").value = "";
      seal().catch(function (e) {
        $("verify-result").textContent = "Demo error: " + (e && e.message ? e.message : e);
      });
    });
  });
})();
