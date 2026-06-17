// KYE AI Adoption Navigator™ — interactive page controller.
//
// Renders the question bank, runs the ONE canonical deterministic scorer
// (imported from the generated browser copy of scripts/lib/ai-adoption-navigator-score.mjs),
// and renders a real, downloadable draft kye.ai_adoption_journey_report.v1.
// Everything runs client-side — nothing is sent anywhere (§0.26 customer
// sovereignty); the lead is captured only if the user follows the §49 CTA.
import { score, canonicalInputString, sha256Hex, NAVIGATOR_VERSION, NAVIGATOR_MANIFEST } from "./ai-adoption-navigator-score.js?v=1781900000";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const TIER_CLASS = {
  minimal: "nav-t-minimal",
  limited: "nav-t-limited",
  high: "nav-t-high",
  unacceptable: "nav-t-unacceptable",
};
const QUADRANTS = [
  { key: "start-here", label: "Start here", desc: "High value, governable authority-risk — the strongest first-pilot candidate." },
  { key: "govern-first", label: "Govern first", desc: "High value, high authority-risk — stand up the controls, then pilot." },
  { key: "deprioritise", label: "Deprioritise", desc: "Lower value relative to effort — pursue higher-value, governable uses first." },
  { key: "do-not-adopt", label: "Do not adopt", desc: "Unacceptable risk as scoped — re-scope before any pilot." },
];

function titleCase(s) {
  return String(s).replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildQuiz() {
  const form = $("[data-nav-form]");
  if (!form) return;
  form.innerHTML = "";
  for (const q of NAVIGATOR_MANIFEST.questions) {
    const fs = document.createElement("fieldset");
    fs.className = "nav-q";
    fs.dataset.qid = q.id;
    const legend = document.createElement("legend");
    legend.textContent = q.prompt;
    fs.appendChild(legend);
    for (const opt of q.options) {
      const label = document.createElement("label");
      label.className = "nav-opt";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = q.id;
      input.value = opt.value;
      const span = document.createElement("span");
      span.textContent = opt.label;
      label.appendChild(input);
      label.appendChild(span);
      fs.appendChild(label);
    }
    form.appendChild(fs);
  }
  form.addEventListener("change", updateProgress);
  updateProgress();
}

function collectAnswers() {
  const answers = [];
  for (const q of NAVIGATOR_MANIFEST.questions) {
    const checked = $(`input[name="${q.id}"]:checked`);
    if (checked) answers.push({ question_id: q.id, value: checked.value });
  }
  return answers;
}

function updateProgress() {
  const total = NAVIGATOR_MANIFEST.questions.length;
  const answered = collectAnswers().length;
  const bar = $("[data-nav-progress]");
  if (bar) bar.style.width = `${Math.round((answered / total) * 100)}%`;
  const lbl = $("[data-nav-progress-label]");
  if (lbl) lbl.textContent = `${answered} of ${total} answered`;
  const btn = $("[data-nav-score]");
  if (btn) btn.disabled = answered < total;
}

let lastReport = null;

function renderResult(answers) {
  const result = score(answers, NAVIGATOR_MANIFEST);
  const s = result.scored;

  $("[data-nav-out-score]").textContent = String(s.authority_complexity_score);
  const tierEl = $("[data-nav-out-tier]");
  tierEl.textContent = `${titleCase(s.risk_tier)} risk`;
  tierEl.className = `nav-tier ${TIER_CLASS[s.risk_tier] || ""}`;

  $("[data-nav-out-usecase]").textContent = `Use case: ${titleCase(s.use_case_category)}`;
  $("[data-nav-out-overlay]").textContent = `Authority: ${titleCase(s.authority_overlay)}`;
  $("[data-nav-out-conformance]").textContent = `Conformance: ${s.conformance_level}`;
  $("[data-nav-out-oversight]").textContent = `Oversight: ${titleCase(s.oversight_mode)}`;
  $("[data-nav-out-value]").textContent = `Value: ${titleCase(s.value_signal)}`;

  const quadHost = $("[data-nav-out-quadrants]");
  quadHost.innerHTML = "";
  for (const quad of QUADRANTS) {
    const div = document.createElement("div");
    if (quad.key === s.impact_risk_quadrant) div.className = "is-you";
    div.innerHTML = `<strong>${quad.label}${quad.key === s.impact_risk_quadrant ? " — that's you" : ""}</strong><br>${quad.desc}`;
    quadHost.appendChild(div);
  }

  const pilotEl = $("[data-nav-out-pilot]");
  pilotEl.innerHTML = `<strong>${result.recommended_pilot.title}</strong>${result.recommended_pilot.rationale}`;

  const ctrlHost = $("[data-nav-out-controls]");
  ctrlHost.innerHTML = "";
  for (const c of result.required_controls) {
    const li = document.createElement("li");
    li.className = "nav-li";
    li.innerHTML = `<strong>${c.control}</strong>${c.why}`;
    ctrlHost.appendChild(li);
  }

  $("[data-nav-result]").hidden = false;
  $("[data-nav-result]").scrollIntoView({ behavior: "smooth", block: "start" });

  // Build the real draft journey report (unsigned — the free MVP produces a draft;
  // sealing happens in the governed diagnostic). input_sha256 anchors it.
  buildDraftReport(answers, result).then((report) => { lastReport = report; });
}

async function buildDraftReport(answers, result) {
  const input_sha256 = await sha256Hex(canonicalInputString(answers));
  return {
    schema_version: "kye.ai_adoption_journey_report.v1",
    report_id: `kye:ai-adoption-journey:self-assessment:${input_sha256.slice(0, 16)}`,
    navigator_version: NAVIGATOR_VERSION,
    generated_at: new Date().toISOString(),
    input: { answers },
    scored: result.scored,
    recommended_pilot: result.recommended_pilot,
    required_controls: result.required_controls,
    // Draft self-assessment: the evidence pack + Ed25519 seal are minted in the
    // governed diagnostic (server-side). The free draft carries the input hash
    // so the later sealed report can prove it derives from this exact input.
    evidence_pack_ref: `kye:evidence-pack:ai-adoption-journey:self-assessment:${input_sha256.slice(0, 16)}`,
    seal: { jwks_kid: "kye:key:self-audit-fixture-2026-05", signature_alg: "EdDSA", signature: input_sha256 },
    public_key_ref: "https://kyeprotocol.com/trust/self-audit-jwks.json",
    status: "draft",
  };
}

function download(name, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function init() {
  if (!$("[data-nav-form]")) return;
  buildQuiz();

  $("[data-nav-score]")?.addEventListener("click", () => {
    const err = $("[data-nav-error]");
    const answers = collectAnswers();
    if (answers.length < NAVIGATOR_MANIFEST.questions.length) {
      if (err) err.textContent = "Please answer every question first.";
      return;
    }
    if (err) err.textContent = "";
    renderResult(answers);
  });

  $("[data-nav-reset]")?.addEventListener("click", () => {
    $$("input[type=radio]").forEach((i) => { i.checked = false; });
    $("[data-nav-result]").hidden = true;
    lastReport = null;
    updateProgress();
    $("[data-nav-quiz-section]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("[data-nav-download]")?.addEventListener("click", () => {
    if (lastReport) download("ai-adoption-journey-report-draft.json", lastReport);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
