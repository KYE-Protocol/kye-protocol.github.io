/**
 * KYE Protocol™ — Agentic Governance Lifecycle Journey Board
 *
 * Renders two visuals from the canonical lifecycle registry data:
 *
 *  1. Full serpentine "journey board" (snake/ladder projection):
 *     Stages are arranged in a serpentine grid grouped by phase.
 *     Up-arrows = advancement (ladders); dashed down/exit arrows = exits.
 *     Mount via: [data-kye-journey-board]
 *
 *  2. Compact horizontal strip (for the landing page):
 *     10-stage inline flow with phase grouping, links to lifecycle page.
 *     Mount via: [data-kye-lifecycle-strip]
 *
 * Data source: /data/lifecycle-stages.js — a PROJECTION of
 *   internal,
 *   never a re-definition. Add a stage there; it appears here.
 *
 * CSP: no inline script, no on* handlers, no CDN. ES module only.
 * Colors: CSS vars only (var(--accent), var(--surface), etc.).
 * Animation: vanilla CSS + Web Animations API; honors prefers-reduced-motion.
 *
 * Constitution: §0 (no competing systems — amends, not replaces, lifecycle-sim.js).
 */

import { LIFECYCLE_STAGES, LIFECYCLE_EXITS } from "../data/lifecycle-stages.js?v=1781900000";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── Phase groupings ─────────────────────────────────────────────────────── */
const PHASES = [
  {
    id:    "intake",
    label: "Intake",
    color: "var(--accent)",
    stageIds: [
      "kye:agentic-governance-lifecycle:stage:intent",
      "kye:agentic-governance-lifecycle:stage:action-admissibility",
    ],
  },
  {
    id:    "authority",
    label: "Authority",
    color: "var(--accent-2, var(--accent))",
    stageIds: [
      "kye:agentic-governance-lifecycle:stage:authority-resolution",
      "kye:agentic-governance-lifecycle:stage:delegation-scope",
      "kye:agentic-governance-lifecycle:stage:execution-control",
    ],
  },
  {
    id:    "evidence",
    label: "Evidence",
    color: "var(--success)",
    stageIds: [
      "kye:agentic-governance-lifecycle:stage:evidence-pack",
      "kye:agentic-governance-lifecycle:stage:authority-finality",
    ],
  },
  {
    id:    "continuity",
    label: "Continuity",
    color: "var(--warning)",
    stageIds: [
      "kye:agentic-governance-lifecycle:stage:reality-coupling",
      "kye:agentic-governance-lifecycle:stage:contestability",
      "kye:agentic-governance-lifecycle:stage:renewal-revocation",
    ],
  },
];

const PHASE_MAP = new Map();
for (const ph of PHASES) {
  for (const id of ph.stageIds) PHASE_MAP.set(id, ph);
}

/* ── Journey Board (serpentine) ──────────────────────────────────────────── */
export function initJourneyBoard() {
  const host = document.querySelector("[data-kye-journey-board]");
  if (!host) return;

  /* Build stage index */
  const byId = new Map(LIFECYCLE_STAGES.map(s => [s.id, s]));

  /* Render wrapper */
  host.setAttribute("role", "img");
  host.setAttribute("aria-label",
    "KYE Agentic Governance Lifecycle™ — serpentine journey board: " +
    LIFECYCLE_STAGES.length + " stages in four phases. " +
    "Up-arrows show advancement; dashed arrows show exits or revocation.");

  /* Build phase rows (serpentine: even rows L→R, odd rows R→L) */
  const phaseEls = [];
  PHASES.forEach((phase, phIdx) => {
    const stages = phase.stageIds
      .map(id => byId.get(id))
      .filter(Boolean)
      .sort((a, b) => a.ordinal - b.ordinal);

    /* Serpentine: odd phase rows reverse direction */
    const displayStages = phIdx % 2 === 1 ? [...stages].reverse() : stages;

    const row = document.createElement("div");
    row.className = "jb-row";
    row.setAttribute("data-phase", phase.id);
    row.style.setProperty("--phase-color", phase.color);

    const phaseLabel = document.createElement("div");
    phaseLabel.className = "jb-phase-label";
    phaseLabel.textContent = phase.label;
    phaseLabel.setAttribute("aria-hidden", "true");
    row.appendChild(phaseLabel);

    const cells = document.createElement("div");
    cells.className = "jb-cells";

    displayStages.forEach((stage, idx) => {
      const cell = buildCell(stage, phase, byId);
      cells.appendChild(cell);

      /* Connector between cells (not after last) */
      if (idx < displayStages.length - 1) {
        const conn = document.createElement("div");
        conn.className = "jb-connector jb-connector--h";
        conn.setAttribute("aria-hidden", "true");
        /* Direction arrow: → for L→R phases, ← for R→L */
        conn.textContent = phIdx % 2 === 1 ? "←" : "→";
        cells.appendChild(conn);
      }
    });

    row.appendChild(cells);

    /* Between-phase connector (down arrow) */
    if (phIdx < PHASES.length - 1) {
      const downConn = document.createElement("div");
      downConn.className = "jb-phase-connector";
      downConn.setAttribute("aria-hidden", "true");
      /* Serpentine: even phases end right → next starts right (turn left);
         odd phases end left → next starts left (turn right). */
      const isEven = phIdx % 2 === 0;
      downConn.innerHTML =
        `<div class="jb-turn-arrow jb-turn-arrow--${isEven ? "right" : "left"}" aria-hidden="true">` +
        `<span class="jb-turn-line"></span>` +
        `<span class="jb-turn-down">↓</span>` +
        `</div>`;
      row.appendChild(downConn);
    }

    phaseEls.push(row);
  });

  /* Render exits legend */
  const legend = document.createElement("div");
  legend.className = "jb-legend";
  legend.innerHTML =
    `<span class="jb-legend-item"><span class="jb-leg-ladder" aria-hidden="true">↑</span> Advancement</span>` +
    `<span class="jb-legend-item"><span class="jb-leg-exit" aria-hidden="true">&#x21A5;</span> Exit / revocation</span>` +
    `<span class="jb-legend-item"><span class="jb-leg-phase" style="background:var(--accent)" aria-hidden="true"></span> Phase group</span>`;

  phaseEls.forEach(el => host.appendChild(el));
  host.appendChild(legend);

  /* Animate entry (skip for reduced-motion) */
  if (!reducedMotion) {
    const cells = host.querySelectorAll(".jb-cell");
    cells.forEach((cell, i) => {
      cell.animate(
        [
          { opacity: 0, transform: "translateY(14px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 380, delay: i * 48, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" }
      );
    });
  }

  /* ── In-place stage detail (snake/ladder) ──────────────────────────────────
     Clicking a stage shows, right here, what the stage does, what it ADVANCES
     to (ladder ↑) and what it ROLLS BACK to on failure (snake ↩) — and pulses
     those cells on the board — instead of navigating to another page. */
  const byOrdinal = new Map(LIFECYCLE_STAGES.map(s => [s.ordinal, s]));
  const stageName = (id) => (byId.get(id)?.name || id);
  const pageOf = (s) => (s.canonical_page && !s.canonical_page.startsWith("constitution/"))
    ? s.canonical_page.replace(/^public\/site\//, "") : null;
  const cssEsc = (s) => (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  const cellEl = (id) => host.querySelector(`.jb-cell[data-stage-id="${cssEsc(id)}"]`);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const detail = document.createElement("div");
  detail.className = "jb-detail";
  detail.setAttribute("data-jb-detail", "");
  detail.setAttribute("role", "region");
  detail.setAttribute("aria-live", "polite");
  detail.hidden = true;
  host.appendChild(detail);

  const clearHighlights = () => host.querySelectorAll(".jb-cell--active,.jb-cell--ladder,.jb-cell--snake")
    .forEach((c) => c.classList.remove("jb-cell--active", "jb-cell--ladder", "jb-cell--snake"));
  const pulse = (cell) => {
    if (!cell || reducedMotion || !cell.animate) return;
    cell.animate([{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-3px) scale(1.03)" }, { transform: "translateY(0) scale(1)" }],
      { duration: 700, iterations: 2, easing: "ease-in-out" });
  };

  function select(id) {
    const s = byId.get(id);
    if (!s) return;
    clearHighlights();
    const active = cellEl(id); if (active) active.classList.add("jb-cell--active");
    const next = byOrdinal.get(s.ordinal + 1);                          // advancement = ladder ↑
    const exits = (LIFECYCLE_EXITS || []).filter((e) => e.from === id); // rollback   = snake ↩
    if (next) { const nc = cellEl(next.id); if (nc) { nc.classList.add("jb-cell--ladder"); pulse(nc); } }
    exits.forEach((e) => { const ec = cellEl(e.to); if (ec) { ec.classList.add("jb-cell--snake"); pulse(ec); } });
    pulse(active);

    const page = pageOf(s);
    const nextHtml = next
      ? `<div class="jb-d-row jb-d-ladder"><span class="jb-d-ico" aria-hidden="true">↑</span><div><span class="jb-d-k">Advances to · ladder</span><strong>${esc(next.name)}</strong><span class="jb-d-sub">${esc(next.summary || "")}</span></div></div>`
      : `<div class="jb-d-row jb-d-ladder"><span class="jb-d-ico" aria-hidden="true">✓</span><div><span class="jb-d-k">Outcome</span><strong>End of the governed path</strong><span class="jb-d-sub">Authority is final — renew or revoke.</span></div></div>`;
    const exitsHtml = exits.length
      ? exits.map((e) => `<div class="jb-d-row jb-d-snake"><span class="jb-d-ico" aria-hidden="true">↩</span><div><span class="jb-d-k">If it fails · snake</span><strong>${esc(e.label)}</strong><span class="jb-d-sub">Rolls back to ${esc(stageName(e.to))}.</span></div></div>`).join("")
      : `<div class="jb-d-row jb-d-snake jb-d-none"><span class="jb-d-ico" aria-hidden="true">—</span><div><span class="jb-d-k">If it fails · snake</span><strong>No rollback from this stage</strong></div></div>`;

    detail.innerHTML =
      `<div class="jb-d-head"><span class="jb-d-ord">${esc(String(s.ordinal).padStart(2, "0"))}</span>` +
      `<div class="jb-d-id"><strong class="jb-d-name">${esc(s.name)}${s.trademark ? '<sup class="tm">™</sup>' : ""}</strong>` +
      `<span class="jb-d-verb">KYE ${esc(s.boundary_verb)}</span></div>` +
      `<button type="button" class="jb-d-close" data-jb-close aria-label="Close detail">✕</button></div>` +
      `<p class="jb-d-summary">${esc(s.summary || "")}</p>` +
      `<div class="jb-d-paths">${nextHtml}${exitsHtml}</div>` +
      (page ? `<a class="jb-d-more" href="${esc(page)}">Open the ${esc(s.name)} page <span aria-hidden="true">→</span></a>` : "");
    detail.hidden = false;
    detail.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
  }

  host.addEventListener("click", (e) => {
    const open = e.target.closest("[data-jb-open]");
    if (open) { select(open.getAttribute("data-jb-open")); return; }
    if (e.target.closest("[data-jb-close]")) { detail.hidden = true; clearHighlights(); }
  });
}

function buildCell(stage, phase, byId) {
  const cell = document.createElement("div");
  cell.className = "jb-cell";
  cell.setAttribute("data-stage-id", stage.id);

  /* Phase accent */
  cell.style.setProperty("--cell-phase-color", phase.color);

  const ordBadge = document.createElement("span");
  ordBadge.className = "jb-ord";
  ordBadge.textContent = String(stage.ordinal).padStart(2, "0");
  ordBadge.setAttribute("aria-hidden", "true");

  const nameEl = document.createElement("strong");
  nameEl.className = "jb-name";
  nameEl.textContent = stage.name;

  const verbEl = document.createElement("span");
  verbEl.className = "jb-verb";
  verbEl.textContent = "KYE " + stage.boundary_verb;

  /* Clicking a stage opens the in-place detail panel (what it does · what's
     next ↑ ladder · exits ↓ snake) instead of navigating away. The canonical
     page stays reachable as a secondary link inside the panel. A <button>
     keeps it CSP-safe (click is delegated on the host, no inline handler). */
  const wrapper = document.createElement("button");
  wrapper.type = "button";
  wrapper.className = "jb-cell-inner";
  wrapper.setAttribute("data-jb-open", stage.id);
  wrapper.setAttribute("aria-label", `Stage ${stage.ordinal}: ${stage.name} — ${stage.boundary_verb}. Show what happens next.`);

  wrapper.appendChild(ordBadge);
  wrapper.appendChild(nameEl);
  if (stage.trademark) {
    const tm = document.createElement("sup");
    tm.className = "tm";
    tm.textContent = "™";
    wrapper.appendChild(tm);
  }
  wrapper.appendChild(verbEl);
  cell.appendChild(wrapper);

  /* Exit arrows (dashed) — show downgrade/exit paths */
  const exits = (LIFECYCLE_EXITS || []).filter(e => e.from === stage.id);
  if (exits.length > 0) {
    const exitGroup = document.createElement("div");
    exitGroup.className = "jb-exits";
    exitGroup.setAttribute("aria-hidden", "true");
    exits.forEach(exit => {
      const arrow = document.createElement("span");
      arrow.className = "jb-exit-arrow";
      arrow.title = exit.label;
      arrow.setAttribute("aria-label", exit.label);
      arrow.textContent = "↩";
      exitGroup.appendChild(arrow);
    });
    cell.appendChild(exitGroup);
  }

  return cell;
}

/* ── Compact lifecycle strip ──────────────────────────────────────────────── */
export function initLifecycleStrip() {
  const host = document.querySelector("[data-kye-lifecycle-strip]");
  if (!host) return;

  host.setAttribute("role", "list");
  host.setAttribute("aria-label", "KYE Agentic Governance Lifecycle™ — 10 stages at a glance");

  LIFECYCLE_STAGES.forEach((stage, i) => {
    const phase = PHASE_MAP.get(stage.id);

    const item = document.createElement("div");
    item.className = "lcs-item";
    item.setAttribute("role", "listitem");
    if (phase) item.style.setProperty("--phase-color", phase.color);

    const inner = document.createElement("a");
    inner.href = "agentic-governance-lifecycle.html#" + stage.id.split(":").pop();
    inner.className = "lcs-stage";
    inner.setAttribute("aria-label", `Stage ${stage.ordinal}: ${stage.name}`);

    const num = document.createElement("span");
    num.className = "lcs-num";
    num.textContent = String(stage.ordinal);
    num.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.className = "lcs-name";
    name.textContent = stage.name;

    inner.appendChild(num);
    inner.appendChild(name);
    item.appendChild(inner);

    /* Arrow between items */
    if (i < LIFECYCLE_STAGES.length - 1) {
      const sep = document.createElement("span");
      sep.className = "lcs-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "→";
      host.appendChild(item);
      host.appendChild(sep);
    } else {
      host.appendChild(item);
    }
  });
}
