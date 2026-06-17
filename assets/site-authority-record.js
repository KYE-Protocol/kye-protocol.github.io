// KYE Site Authority Registry™ — public record page controller.
//
// Resolves ?id=<site_uuid> against the public registry mirror
// (examples/site-authority/registry-public.json — derived from the canonical
// registry source-of-truth) and renders the verified record: the score, the six
// dimensions, covered pages/claims, evidence links, and the WORM change-history
// ledger. Honest by construction — it renders only what the registry holds.
//
// §0.25: a record is always VERIFIED. The page states the no-truth-score red
// line. Privacy-by-design: only public posture is shown. CSP-safe external module.

const $ = (sel, root = document) => root.querySelector(sel);

// Resolve a path relative to the site root regardless of where the page is served
// from (the record page lives one level deep under /site-authority/).
function rootRel(p) {
  // Pages under /site-authority/ need to climb one level to reach /examples/.
  return "../examples/" + p;
}

const DIMENSIONS = [
  { key: "content_authority", label: "Content authority" },
  { key: "publishing_evidence", label: "Publishing evidence" },
  { key: "agent_readiness", label: "Agent readiness" },
  { key: "change_governance", label: "Change governance" },
  { key: "action_authority", label: "Action authority" },
  { key: "trust_registry", label: "Trust registry" },
];

const BADGE_LABEL = {
  active: "Active — verified",
  suspended: "Suspended",
  revoked: "Revoked (Authority Finality™)",
  expired: "Expired — re-attestation due",
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function setError(msg) {
  const host = $("[data-rec-host]");
  if (host) host.hidden = true;
  const err = $("[data-rec-error]");
  if (err) { err.hidden = false; err.textContent = msg; }
}

function renderRecord(rec) {
  const err = $("[data-rec-error]");
  if (err) err.hidden = true;
  const host = $("[data-rec-host]");
  if (!host) return;
  host.hidden = false;

  $("[data-rec-domain]").textContent = rec.domain;
  $("[data-rec-uuid]").textContent = rec.site_uuid;
  $("[data-rec-owner]").textContent = rec.owner_entity?.display_name || "(undisclosed)";
  $("[data-rec-score]").textContent = String(rec.score.score);
  const band = $("[data-rec-band]");
  band.textContent = rec.score.band;
  $("[data-rec-status]").textContent = BADGE_LABEL[rec.badge_status] || rec.badge_status;
  $("[data-rec-pages]").textContent = String(rec.covered_pages);
  $("[data-rec-claims]").textContent = String(rec.covered_claims);
  $("[data-rec-verified]").textContent = rec.last_verified_at || rec.registered_at;
  $("[data-rec-expires]").textContent = rec.expires_at;

  const dimHost = $("[data-rec-dimensions]");
  dimHost.innerHTML = "";
  for (const dim of DIMENSIONS) {
    const d = rec.score.dimension_scores[dim.key];
    const row = document.createElement("div");
    row.className = "sa-dim";
    row.innerHTML =
      '<div class="sa-dim-head"><span>' + escapeHtml(dim.label) + "</span><b>" + d.score + " / 100</b></div>" +
      '<div class="sa-bar"><span style="width:' + d.score + '%"></span></div>' +
      '<p class="sa-dim-sub">' + d.signals_present + " of " + d.signals_total + " observable signals present</p>";
    dimHost.appendChild(row);
  }

  const evHost = $("[data-rec-evidence]");
  evHost.innerHTML = "";
  for (const ev of rec.evidence_links || []) {
    const li = document.createElement("li");
    li.className = "sa-li";
    const a = document.createElement("a");
    a.href = ev.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = ev.kind.replace(/_/g, " ") + " → " + ev.url;
    li.appendChild(a);
    evHost.appendChild(li);
  }

  const histHost = $("[data-rec-history]");
  histHost.innerHTML = "";
  for (const h of (rec.change_history || []).slice().reverse()) {
    const li = document.createElement("li");
    li.className = "sa-li";
    li.innerHTML = "<strong>" + escapeHtml(h.at) + " · score " + h.composite_score + "</strong> " + escapeHtml(h.change);
    histHost.appendChild(li);
  }

  document.title = "KYE Site Authority™ — " + rec.domain + " · KYE Protocol™";
}

async function init() {
  const params = new URLSearchParams(location.search);
  const id = params.get("id") || "";
  if (!id) { setError("No record id supplied. Append ?id=<site-uuid> to view a record."); return; }
  let registry;
  try {
    const res = await fetch(rootRel("site-authority/registry-public.json"), { cache: "no-cache" });
    if (!res.ok) throw new Error("registry unavailable (HTTP " + res.status + ")");
    registry = await res.json();
  } catch (e) {
    setError("Could not load the registry: " + e.message);
    return;
  }
  const rec = (registry.records || []).find((r) => r.site_uuid === id);
  if (!rec) { setError("No registry record found for " + id + "."); return; }
  renderRecord(rec);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
