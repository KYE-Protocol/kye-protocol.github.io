/**
 * KYE Protocol™ — Autonomy-Tier Ladder™ interactive visualisation.
 *
 * Mounts on any element with [data-kye-autonomy-ladder].
 *
 * Renders a vertical ladder (A0 bottom → A3 top), each tier a rung
 * showing the tier label, who acts, and the human-oversight role.
 *
 * Interactive: clicking an "Authorise" button climbs the active rung
 * one step (A0→A1→A2→A3, success/green path); clicking "Refuse /
 * De-escalate" slides the rung back down (danger/red dashed path).
 * prefers-reduced-motion: static labelled ladder with no animation.
 *
 * Driven entirely by the canonical tier data in
 * public/examples/autonomy-tiers/canonical-tiers.json (fetched once,
 * then cached on the module). Never hardcodes tier text.
 *
 * CSP: no inline script, no CDN. Vanilla CSS + Web Animations API.
 * Colors: design-token CSS vars only (no hardcoded hex).
 *
 * Constitution: §0 (zero competing systems), §0.4 (banking-grade),
 * constitution/12-PURPOSE-PERMISSION.md, constitution/52-DELEGATED-AGENT-BINDING.md.
 */

const TIERS_URL = "/examples/autonomy-tiers/canonical-tiers.json";
const REDUCED_MOTION_MQ = "(prefers-reduced-motion: reduce)";

/* ── Canonical tier data cache ── */
let _tiersPromise = null;
async function loadTiers() {
  if (!_tiersPromise) {
    _tiersPromise = fetch(TIERS_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`autonomy-ladder: fetch ${TIERS_URL} → ${r.status}`);
        return r.json();
      })
      .then((data) => data.tiers || [])
      .catch((err) => {
        console.warn("[kye:autonomy-ladder] could not load tier data:", err);
        return [];
      });
  }
  return _tiersPromise;
}

/* ── Helpers ── */
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function humanRoleLabel(role) {
  const LABELS = {
    actor:          "Human acts end-to-end",
    "decision-owner": "Human decides",
    approver:       "Human approves on-call",
    supervisor:     "Human supervises exceptions",
    "exception-only": "Human for exceptions only",
  };
  return LABELS[role] || role;
}

function agentScopeLabel(scope) {
  const LABELS = {
    none:                         "No agent action",
    "suggest-only":               "Agent suggests / drafts",
    "scoped-delegation":          "Agent acts within Purpose Permission™",
    "bundled-authority-with-finality": "Agent acts with authority finality",
  };
  return LABELS[scope] || scope;
}

function kyeRequiredBadge(kye_required) {
  if (kye_required) {
    return `<span class="al-badge al-badge--required">KYE Protocol™ required</span>`;
  }
  return `<span class="al-badge al-badge--optional">KYE Protocol™ optional</span>`;
}

/* ── CSS injected once ── */
let _cssInjected = false;
function injectCSS() {
  if (_cssInjected) return;
  _cssInjected = true;
  const style = document.createElement("style");
  style.textContent = `
/* ─── Autonomy-Tier Ladder™ ─────────────────────────────────────────────── */
.al-host {
  --al-rung-gap:      20px;
  --al-rung-radius:   10px;
  --al-rail-w:        4px;
  --al-dot-size:      18px;
  --al-dot-r:         9px;
  font-family: inherit;
}

/* Wrapper */
.al-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0;
  align-items: stretch;
  max-width: 680px;
  margin: 0 auto;
}

/* Controls row */
.al-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-bottom: 28px;
}
.al-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: 7px;
  border: 1.5px solid transparent;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  transition: background 0.18s, border-color 0.18s, color 0.18s;
  letter-spacing: 0.01em;
}
.al-btn--climb {
  background: var(--success-soft, rgba(74,222,128,0.15));
  border-color: var(--success-line, rgba(74,222,128,0.34));
  color: var(--success, #4ADE80);
}
.al-btn--climb:hover,
.al-btn--climb:focus-visible {
  background: var(--success-soft, rgba(74,222,128,0.22));
  outline: 2px solid var(--success, #4ADE80);
  outline-offset: 2px;
}
.al-btn--refuse {
  background: var(--danger-soft, rgba(248,113,113,0.15));
  border-color: var(--danger-line, rgba(248,113,113,0.34));
  color: var(--danger, #F87171);
}
.al-btn--refuse:hover,
.al-btn--refuse:focus-visible {
  background: var(--danger-soft, rgba(248,113,113,0.22));
  outline: 2px solid var(--danger, #F87171);
  outline-offset: 2px;
}
.al-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

/* Status line */
.al-status {
  text-align: center;
  font-size: 13px;
  color: var(--text-muted, #94A3B8);
  min-height: 22px;
  margin-bottom: 24px;
  transition: color 0.25s;
}
.al-status.is-climb  { color: var(--success, #4ADE80); }
.al-status.is-refuse { color: var(--danger, #F87171); }

/* Ladder rail */
.al-ladder {
  list-style: none;
  padding: 0;
  margin: 0;
  position: relative;
  display: flex;
  flex-direction: column-reverse; /* A0 at bottom, A3 at top */
  gap: 0;
}

/* Vertical connecting rail between rungs (A1-A2-A3 area) */
.al-ladder::before {
  content: "";
  position: absolute;
  left: 28px;
  top: calc(var(--al-dot-size) / 2);
  bottom: calc(var(--al-dot-size) / 2);
  width: var(--al-rail-w);
  background: var(--line, rgba(255,255,255,0.12));
  border-radius: 2px;
  z-index: 0;
}

/* Individual rung */
.al-rung {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 18px 16px 10px;
  border-radius: var(--al-rung-radius);
  border: 1.5px solid transparent;
  margin: 5px 0;
  position: relative;
  z-index: 1;
  background: var(--surface, #131316);
  transition: border-color 0.25s, background 0.25s, box-shadow 0.25s, transform 0.25s;
}

/* dot on left */
.al-dot-wrap {
  flex-shrink: 0;
  width: var(--al-dot-size);
  height: var(--al-dot-size);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 3px;
  position: relative;
  z-index: 2;
}
.al-dot {
  width: var(--al-dot-size);
  height: var(--al-dot-size);
  border-radius: 50%;
  background: var(--surface-2, #1c1c20);
  border: 2px solid var(--line, rgba(255,255,255,0.18));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 800;
  color: var(--text-muted, #9CA0A8);
  transition: background 0.25s, border-color 0.25s, color 0.25s, box-shadow 0.25s;
}

/* rung body */
.al-rung-body {
  flex: 1;
  min-width: 0;
}
.al-rung-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 4px;
}
.al-tier-id {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted, #9CA0A8);
  transition: color 0.25s;
}
.al-tier-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text, #FFFFFF);
}
.al-rung-desc {
  font-size: 13px;
  color: var(--text-muted, #9CA0A8);
  line-height: 1.5;
  margin: 4px 0 8px;
}
.al-roles {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
.al-role {
  font-size: 12px;
  padding: 3px 9px;
  border-radius: 5px;
  background: var(--surface-2, #1c1c20);
  color: var(--text-muted, #9CA0A8);
  border: 1px solid var(--line, rgba(255,255,255,0.10));
  transition: background 0.25s, border-color 0.25s;
}

/* Badge */
.al-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.02em;
  display: inline-block;
}
.al-badge--required {
  background: var(--accent-soft, rgba(107,128,255,0.14));
  color: var(--accent, #6B80FF);
  border: 1px solid var(--accent-line, rgba(107,128,255,0.34));
}
.al-badge--optional {
  background: var(--surface-3, #25252a);
  color: var(--text-dim, #9CA0A8);
  border: 1px solid var(--line, rgba(255,255,255,0.10));
}

/* ── ACTIVE rung (current position on the ladder) ── */
.al-rung.is-active {
  border-color: var(--accent, #6B80FF);
  background: var(--accent-soft, rgba(107,128,255,0.07));
  box-shadow: 0 0 0 3px var(--accent-soft, rgba(107,128,255,0.12));
}
.al-rung.is-active .al-dot {
  background: var(--accent, #6B80FF);
  border-color: var(--accent-2, #A4B8FF);
  color: white;
  box-shadow: 0 0 0 4px var(--accent-soft, rgba(107,128,255,0.20));
}
.al-rung.is-active .al-tier-id {
  color: var(--accent, #6B80FF);
}

/* ── CLIMB flash (authorised) — success green ── */
.al-rung.is-climbed {
  border-color: var(--success-line, rgba(74,222,128,0.34));
  background: var(--success-soft, rgba(74,222,128,0.06));
  box-shadow: 0 0 0 3px var(--success-soft, rgba(74,222,128,0.12));
}
.al-rung.is-climbed .al-dot {
  background: var(--success, #4ADE80);
  border-color: var(--success, #4ADE80);
  color: #0a0a0c;
  box-shadow: 0 0 0 4px var(--success-soft, rgba(74,222,128,0.18));
}
.al-rung.is-climbed .al-tier-id {
  color: var(--success, #4ADE80);
}

/* ── REFUSE flash (de-escalated) — danger red dashed ── */
.al-rung.is-refused {
  border-color: var(--danger, #F87171);
  border-style: dashed;
  background: var(--danger-soft, rgba(248,113,113,0.06));
  box-shadow: 0 0 0 3px var(--danger-soft, rgba(248,113,113,0.10));
}
.al-rung.is-refused .al-dot {
  background: var(--danger, #F87171);
  border-color: var(--danger, #F87171);
  color: #0a0a0c;
  box-shadow: 0 0 0 4px var(--danger-soft, rgba(248,113,113,0.18));
}
.al-rung.is-refused .al-tier-id {
  color: var(--danger, #F87171);
}

/* Slide animation class (added/removed programmatically) */
.al-rung.al-anim-climb {
  animation: al-climb-in 0.35s ease forwards;
}
.al-rung.al-anim-refuse {
  animation: al-refuse-slide 0.35s ease forwards;
}

@keyframes al-climb-in {
  0%   { transform: translateY(8px);  opacity: 0.6; }
  100% { transform: translateY(0);    opacity: 1;   }
}
@keyframes al-refuse-slide {
  0%   { transform: translateY(-8px); opacity: 0.6; }
  100% { transform: translateY(0);    opacity: 1;   }
}

/* prefers-reduced-motion: strip all transitions + animations */
@media (prefers-reduced-motion: reduce) {
  .al-rung,
  .al-dot,
  .al-tier-id,
  .al-status,
  .al-btn,
  .al-role {
    transition: none !important;
    animation: none !important;
  }
}

/* Instruction note */
.al-instruction {
  text-align: center;
  font-size: 12.5px;
  color: var(--text-dim, #9CA0A8);
  margin-top: 20px;
  font-style: italic;
}
/* ──────────────────────────────────────────────────────────────────────────── */
`;
  document.head.appendChild(style);
}

/* ── Build the DOM for one rung ── */
function buildRung(tier, idx, totalTiers) {
  const li = document.createElement("li");
  li.className = "al-rung";
  li.dataset.tierId = tier.tier_id;
  li.setAttribute("role", "listitem");
  li.setAttribute("aria-label", `${tier.tier_id} — ${tier.tier_name}`);

  li.innerHTML = `
    <div class="al-dot-wrap" aria-hidden="true">
      <div class="al-dot">${esc(tier.tier_id)}</div>
    </div>
    <div class="al-rung-body">
      <div class="al-rung-header">
        <span class="al-tier-id">${esc(tier.tier_id)}</span>
        <span class="al-tier-name">${esc(tier.tier_name)}</span>
        ${kyeRequiredBadge(tier.kye_required)}
      </div>
      <p class="al-rung-desc">${esc(tier.description)}</p>
      <div class="al-roles">
        <span class="al-role"><strong>Human:</strong> ${esc(humanRoleLabel(tier.human_oversight_role))}</span>
        <span class="al-role"><strong>Agent:</strong> ${esc(agentScopeLabel(tier.agent_authority_scope))}</span>
      </div>
    </div>
  `;
  return li;
}

/* ── Main mount function ── */
function mountLadder(host, tiers) {
  if (!tiers || !tiers.length) {
    host.textContent = "Autonomy tier data unavailable.";
    return;
  }

  injectCSS();
  host.classList.add("al-host");

  const reducedMotion = window.matchMedia(REDUCED_MOTION_MQ).matches;

  // State
  let activeIdx = 0; // 0 = A0 (bottom rung)

  // Build wrapper
  const wrapper = document.createElement("div");
  wrapper.className = "al-wrapper";

  // Controls
  const controls = document.createElement("div");
  controls.className = "al-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Autonomy ladder controls");

  const climbBtn = document.createElement("button");
  climbBtn.className = "al-btn al-btn--climb";
  climbBtn.type = "button";
  climbBtn.innerHTML = `<span class="ms" aria-hidden="true">arrow_upward</span> Authorise — climb`;

  const refuseBtn = document.createElement("button");
  refuseBtn.className = "al-btn al-btn--refuse";
  refuseBtn.type = "button";
  refuseBtn.innerHTML = `<span class="ms" aria-hidden="true">arrow_downward</span> Refuse / de-escalate`;

  controls.appendChild(climbBtn);
  controls.appendChild(refuseBtn);

  // Status line
  const statusEl = document.createElement("div");
  statusEl.className = "al-status";
  statusEl.setAttribute("aria-live", "polite");
  statusEl.setAttribute("role", "status");

  // Ladder list (A0 at bottom, A3 at top — column-reverse)
  const ladder = document.createElement("ul");
  ladder.className = "al-ladder";
  ladder.setAttribute("role", "list");
  ladder.setAttribute("aria-label", "KYE Autonomy Tier Ladder — A0 (bottom) to A3 (top)");

  const rungs = tiers.map((tier, idx) => buildRung(tier, idx, tiers.length));
  rungs.forEach((r) => ladder.appendChild(r));

  // Instruction
  const note = document.createElement("p");
  note.className = "al-instruction";
  note.textContent = "Use the buttons above to simulate an agent action climbing or being refused on the autonomy ladder.";
  if (reducedMotion) {
    note.textContent = "Static ladder — motion disabled by your system preference.";
  }

  wrapper.appendChild(controls);
  wrapper.appendChild(statusEl);
  wrapper.appendChild(ladder);
  wrapper.appendChild(note);
  host.appendChild(wrapper);

  /* ── Render active rung ── */
  function renderActive(newIdx, direction) {
    rungs.forEach((rung, i) => {
      rung.classList.remove("is-active", "is-climbed", "is-refused", "al-anim-climb", "al-anim-refuse");
    });

    const activeRung = rungs[newIdx];
    activeRung.classList.add("is-active");

    if (!reducedMotion && direction === "climb") {
      activeRung.classList.add("al-anim-climb");
      activeRung.addEventListener("animationend", () => activeRung.classList.remove("al-anim-climb"), { once: true });
    } else if (!reducedMotion && direction === "refuse") {
      activeRung.classList.add("al-anim-refuse");
      activeRung.addEventListener("animationend", () => activeRung.classList.remove("al-anim-refuse"), { once: true });
    }

    // Update button states
    climbBtn.disabled = newIdx >= tiers.length - 1;
    refuseBtn.disabled = newIdx <= 0;
  }

  /* ── Flash trail ── */
  function flashTrail(fromIdx, toIdx, kind) {
    if (reducedMotion) return;
    const min = Math.min(fromIdx, toIdx);
    const max = Math.max(fromIdx, toIdx);
    for (let i = min; i <= max; i++) {
      const rung = rungs[i];
      rung.classList.add(kind === "climb" ? "is-climbed" : "is-refused");
      const delay = Math.abs(i - fromIdx) * 60;
      setTimeout(() => {
        rung.classList.remove("is-climbed", "is-refused");
      }, 520 + delay);
    }
  }

  /* ── Climb handler ── */
  climbBtn.addEventListener("click", () => {
    if (activeIdx >= tiers.length - 1) return;
    const fromIdx = activeIdx;
    activeIdx++;
    const tier = tiers[activeIdx];

    flashTrail(fromIdx, activeIdx, "climb");
    renderActive(activeIdx, "climb");

    statusEl.className = "al-status is-climb";
    statusEl.textContent = `Authorised — climbing to ${tier.tier_id} (${tier.tier_name})`;
    setTimeout(() => {
      statusEl.className = "al-status";
      statusEl.textContent = `Active: ${tier.tier_id} — ${tier.tier_name}`;
    }, 2400);
  });

  /* ── Refuse / de-escalate handler ── */
  refuseBtn.addEventListener("click", () => {
    if (activeIdx <= 0) return;
    const fromIdx = activeIdx;
    activeIdx--;
    const tier = tiers[activeIdx];

    flashTrail(fromIdx, activeIdx, "refuse");
    renderActive(activeIdx, "refuse");

    statusEl.className = "al-status is-refuse";
    statusEl.textContent = `Refused — de-escalating to ${tier.tier_id} (${tier.tier_name})`;
    setTimeout(() => {
      statusEl.className = "al-status";
      statusEl.textContent = `Active: ${tier.tier_id} — ${tier.tier_name}`;
    }, 2400);
  });

  /* ── Initial render ── */
  renderActive(activeIdx, null);
  statusEl.textContent = `Active: ${tiers[activeIdx].tier_id} — ${tiers[activeIdx].tier_name}`;
}

/* ── Entry point ── */
export function initAutonomyLadder() {
  const hosts = document.querySelectorAll("[data-kye-autonomy-ladder]");
  if (!hosts.length) return;

  loadTiers().then((tiers) => {
    hosts.forEach((host) => {
      if (host.dataset.alMounted) return;
      host.dataset.alMounted = "1";
      mountLadder(host, tiers);
    });
  });
}
