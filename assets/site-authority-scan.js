// KYE Site Authority™ — interactive scanner page controller.
//
// Runs the ONE canonical deterministic scorer (the generated browser copy of
// scripts/lib/site-authority-score.mjs) over a set of OBSERVABLE public signals.
// The visitor either (a) loads a real sample (KYE's own published signal set) or
// (b) ticks the signals their own site publishes. The scorer produces a real
// kye.site_authority_score.v1 — six dimensions + the specific gaps.
//
// §0.25 honesty bar: the UI clearly distinguishes OBSERVED (this client-side
// heuristic, any site, no registry backing) from VERIFIED (a registry-backed
// record). The result is NEVER a truth score. Privacy-by-design: nothing leaves
// the browser unless the visitor follows the §49 engagement CTA.
//
// CSP-safe: external module, no inline script.
import { score, SIGNAL_CATALOGUE, SITE_AUTHORITY_SCORER_VERSION } from "./site-authority-score.js?v=1781900000";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const DIMENSIONS = [
  { key: "content_authority", label: "Content authority" },
  { key: "publishing_evidence", label: "Publishing evidence" },
  { key: "agent_readiness", label: "Agent readiness" },
  { key: "change_governance", label: "Change governance" },
  { key: "action_authority", label: "Action authority" },
  { key: "trust_registry", label: "Trust registry" },
];

const BAND_CLASS = {
  foundational: "sa-b-foundational",
  developing: "sa-b-developing",
  established: "sa-b-established",
  authoritative: "sa-b-authoritative",
};

// KYE's own published signal set — a REAL observable set (llms.txt, robots.txt,
// sitemap, ai.txt, /.well-known/mcp, JSON-LD, canonical URLs, replay-proof JWKS,
// verified registry record + badge). Loading this demonstrates a fully-disclosed
// authoritative posture over signals the visitor can fetch and confirm.
const KYE_SAMPLE = {
  domain: "kyeprotocol.com",
  present: [
    "schema_org", "author_metadata", "canonical_urls", "jsonld_org",
    "cited_evidence", "evidence_index", "replay_proof",
    "llms_txt", "robots_txt", "sitemap", "ai_disclosure",
    "change_feed", "last_modified", "version_pin",
    "agent_endpoint", "well_known", "auth_contract",
    "registry_member", "badge_present",
  ],
};

function allSignals() {
  const out = [];
  for (const dim of DIMENSIONS) {
    for (const entry of SIGNAL_CATALOGUE[dim.key]) out.push({ dim: dim.key, ...entry });
  }
  return out;
}

function buildChecklist() {
  const host = $("[data-sa-checklist]");
  if (!host) return;
  host.innerHTML = "";
  for (const dim of DIMENSIONS) {
    const fs = document.createElement("fieldset");
    fs.className = "sa-q";
    const legend = document.createElement("legend");
    legend.textContent = dim.label;
    fs.appendChild(legend);
    for (const entry of SIGNAL_CATALOGUE[dim.key]) {
      const label = document.createElement("label");
      label.className = "sa-opt";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = entry.signal;
      input.dataset.dim = dim.key;
      const span = document.createElement("span");
      // Show the observable signal + what publishing it attests (honest, fact-based).
      span.textContent = entry.signal.replace(/_/g, " ") + " — " + entry.attests;
      label.appendChild(input);
      label.appendChild(span);
      fs.appendChild(label);
    }
    host.appendChild(fs);
  }
}

function readDomain() {
  const raw = ($("[data-sa-domain]")?.value || "").trim().toLowerCase();
  // Strip scheme/path/leading www; keep a bare registrable domain.
  return raw.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
}

function readPresent() {
  return $$("[data-sa-checklist] input:checked").map((i) => i.value);
}

function applySample() {
  const domainInput = $("[data-sa-domain]");
  if (domainInput) domainInput.value = KYE_SAMPLE.domain;
  const set = new Set(KYE_SAMPLE.present);
  for (const input of $$("[data-sa-checklist] input")) input.checked = set.has(input.value);
}

function renderResult(result) {
  const section = $("[data-sa-result]");
  if (!section) return;
  section.hidden = false;

  $("[data-sa-out-score]").textContent = String(result.score);
  const bandEl = $("[data-sa-out-band]");
  bandEl.textContent = result.band;
  bandEl.className = "sa-band " + (BAND_CLASS[result.band] || "");
  $("[data-sa-out-domain]").textContent = result.domain || "(no domain)";
  $("[data-sa-out-mode]").textContent = result.mode === "verified" ? "VERIFIED (registry-backed)" : "OBSERVED (client-side heuristic)";
  $("[data-sa-out-scorer]").textContent = result.scorer_version;

  // Per-dimension bars.
  const dimHost = $("[data-sa-out-dimensions]");
  dimHost.innerHTML = "";
  for (const dim of DIMENSIONS) {
    const d = result.dimension_scores[dim.key];
    const row = document.createElement("div");
    row.className = "sa-dim";
    const head = document.createElement("div");
    head.className = "sa-dim-head";
    head.innerHTML = "";
    const name = document.createElement("span");
    name.textContent = dim.label;
    const val = document.createElement("b");
    val.textContent = d.score + " / 100";
    head.appendChild(name);
    head.appendChild(val);
    const bar = document.createElement("div");
    bar.className = "sa-bar";
    const fill = document.createElement("span");
    fill.style.width = d.score + "%";
    bar.appendChild(fill);
    const sub = document.createElement("p");
    sub.className = "sa-dim-sub";
    sub.textContent = d.signals_present + " of " + d.signals_total + " observable signals present";
    row.appendChild(head);
    row.appendChild(bar);
    row.appendChild(sub);
    dimHost.appendChild(row);
  }

  // Gaps.
  const gapHost = $("[data-sa-out-gaps]");
  gapHost.innerHTML = "";
  if (!result.gaps.length) {
    const li = document.createElement("li");
    li.className = "sa-li";
    li.textContent = "No gaps — every observable signal the scanner weighs is published.";
    gapHost.appendChild(li);
  } else {
    for (const g of result.gaps) {
      const li = document.createElement("li");
      li.className = "sa-li";
      const strong = document.createElement("strong");
      strong.textContent = g.dimension.replace(/_/g, " ") + " · " + g.signal.replace(/_/g, " ");
      const p = document.createElement("span");
      p.textContent = " " + g.message;
      li.appendChild(strong);
      li.appendChild(p);
      gapHost.appendChild(li);
    }
  }

  // Stash the result for download.
  section.dataset.result = JSON.stringify(result);
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function run() {
  const err = $("[data-sa-error]");
  if (err) err.textContent = "";
  const domain = readDomain();
  const present = readPresent();
  // An OBSERVED scan never needs a domain to score, but we surface one if given.
  let result;
  try {
    result = score({ domain, present }, "observed");
  } catch (e) {
    if (err) err.textContent = e.message;
    return;
  }
  renderResult(result);
}

function download() {
  const section = $("[data-sa-result]");
  const raw = section?.dataset.result;
  if (!raw) return;
  const blob = new Blob([raw], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "site-authority-score.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function init() {
  buildChecklist();
  $("[data-sa-scan]")?.addEventListener("click", run);
  $("[data-sa-sample]")?.addEventListener("click", () => { applySample(); run(); });
  $("[data-sa-reset]")?.addEventListener("click", () => {
    for (const input of $$("[data-sa-checklist] input")) input.checked = false;
    const di = $("[data-sa-domain]"); if (di) di.value = "";
    const section = $("[data-sa-result]"); if (section) section.hidden = true;
  });
  $("[data-sa-download]")?.addEventListener("click", download);
  // Footer note: pin the scorer version so the surface is honest about provenance.
  const ver = $("[data-sa-scorer-version]");
  if (ver) ver.textContent = SITE_AUTHORITY_SCORER_VERSION;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
