/**
 * action-capture-hero.js — KYE Action Capture Hero (native, CSP-clean).
 *
 * The one-glance demonstration of the protocol's primitive: SELECT any
 * AI-agent action → RESOLVE its authority at the moment it forms →
 * SEAL the decision as signed evidence. A cursor selects an action on a
 * capture card; the card resolves the authority contract (entity · action ·
 * scope · policy · approver · status) and stamps the evidence as sealed.
 * Four scenes cycle through the four flows the protocol governs:
 *   1. action   → authority gate   (out-of-scope wire → REFUSED)
 *   2. payment  → spend-scope      (in-scope charge   → ADMITTED)
 *   3. decision → Decision Map     (advisory + human sign-off → ADMITTED)
 *   4. audit    → Evidence Pack    (offline replay    → VERIFIED)
 *
 * CONSTRAINTS honoured (constitution §0.4 / §16 / patent-safety):
 *   - CSP script-src 'self': this is a self-contained ES module under
 *     assets/, no inline script, no CDN, no third-party animation lib.
 *     Animation = Web Animations API + CSS only (zero deps).
 *   - color-canonical / no hardcoded hex: every colour comes from the CSS
 *     design tokens (var(--accent) for the cursor/selection/seal,
 *     var(--success)/var(--danger) for verdicts). This module sets text +
 *     classes only — never inline colours.
 *   - prefers-reduced-motion: collapses to a single static scene (the
 *     before→after capture card), no cursor, no cycling.
 *   - patent-safety: only the CONTRACT surface is shown (entity / action /
 *     scope / policy / approver / status / evidence: sealed). No signing
 *     internals, no mechanism — the contract is patent-safe, the mechanism
 *     is never on screen.
 *
 * §0: this is the canonical Action Capture demonstrator. It does not
 * compete with the hero's refuse-mid-action figure (.rma) — that figure
 * shows the single refuse/admit beat above the fold; this module is the
 * four-flow capture surface placed further down. One concept, one module.
 */

// Contract-only scenes. Every field is contract-level (safe to disclose).
const SCENES = [
  {
    flow: 'Action',
    entity: 'Procurement Agent',
    action: 'Wire €182,400 → Supplier-X',
    scope: '≤ €25,000 · supplier on allowlist',
    policy: 'Purpose Permission™ · authority gate',
    approver: '—',
    verdict: 'refused',
    status: 'Refused · out of scope',
  },
  {
    flow: 'Payment',
    entity: 'Checkout Agent',
    action: 'Charge £34.99 · phone charger',
    scope: '≤ £100 · retail · single merchant',
    policy: 'Spend scope · per-transaction cap',
    approver: 'auto',
    verdict: 'admitted',
    status: 'Admitted · within scope',
  },
  {
    flow: 'Decision',
    entity: 'Clinical Assistant',
    action: 'Recommend dosage adjustment',
    scope: 'advisory only · human sign-off required',
    policy: 'Decision Map™ · informed approval',
    approver: 'Dr. Patel (clinician)',
    verdict: 'admitted',
    status: 'Admitted · approver bound',
  },
  {
    flow: 'Audit',
    entity: 'Audit replay',
    action: 'Replay 2026-Q2 governed decisions',
    scope: 'read · published-key verification',
    policy: 'Resilience Loop™ · Evidence Pack™',
    approver: 'Independent auditor',
    verdict: 'verified',
    status: 'Verified · offline, key-only',
  },
];

const FIELDS = [
  ['entity', 'Entity'],
  ['action', 'Action'],
  ['scope', 'Scope'],
  ['policy', 'Policy'],
  ['approver', 'Approver'],
];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function buildCard(mount) {
  mount.innerHTML = '';
  const stage = el('div', 'ach-stage');

  const card = el('div', 'ach-card');
  const head = el('div', 'ach-card-head');
  head.appendChild(el('span', 'ach-flow', 'Action'));
  head.appendChild(el('span', 'ach-evidence', 'evidence: pending'));
  card.appendChild(head);

  const rows = {};
  for (const [key, label] of FIELDS) {
    const row = el('div', 'ach-row ach-row-' + key);
    row.appendChild(el('span', 'ach-key', label));
    const val = el('span', 'ach-val', '—');
    row.appendChild(val);
    rows[key] = val;
    card.appendChild(row);
  }

  const statusRow = el('div', 'ach-status');
  const statusDot = el('span', 'ach-status-dot');
  const statusText = el('span', 'ach-status-text', 'Resolving authority…');
  statusRow.appendChild(statusDot);
  statusRow.appendChild(statusText);
  card.appendChild(statusRow);

  const cursor = el('div', 'ach-cursor');
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 2 L3 19 L8 14 L11 21 L14 20 L11 13 L18 13 Z"/></svg>';

  stage.appendChild(card);
  stage.appendChild(cursor);
  mount.appendChild(stage);

  return {
    stage,
    card,
    cursor,
    flow: head.querySelector('.ach-flow'),
    evidence: head.querySelector('.ach-evidence'),
    rows,
    statusText,
    actionRow: card.querySelector('.ach-row-action'),
  };
}

function paint(ui, scene) {
  ui.flow.textContent = scene.flow;
  for (const [key] of FIELDS) ui.rows[key].textContent = scene[key];
}

function setVerdict(ui, scene) {
  ui.card.dataset.verdict = scene.verdict;
  ui.statusText.textContent = scene.status;
  ui.evidence.textContent = 'evidence: sealed';
  ui.card.dataset.sealed = 'true';
}

function resetVerdict(ui) {
  ui.card.dataset.verdict = 'resolving';
  ui.card.dataset.sealed = 'false';
  ui.statusText.textContent = 'Resolving authority…';
  ui.evidence.textContent = 'evidence: pending';
}

export function initActionCaptureHero() {
  if (typeof document === 'undefined') return null;
  const mount = document.querySelector('[data-kye-action-capture]');
  if (!mount) return null;

  const ui = buildCard(mount);
  const reduce = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reduced motion / no Web Animations: render one resolved scene, static.
  if (reduce || typeof ui.cursor.animate !== 'function') {
    const s = SCENES[0];
    paint(ui, s);
    setVerdict(ui, s);
    mount.dataset.achMode = 'static';
    return ui;
  }

  // Paint the first scene immediately so the card is meaningful before it
  // ever scrolls into view (no empty "—" frame); the cursor-led cycle takes
  // over once the section enters the viewport.
  paint(ui, SCENES[0]);
  resetVerdict(ui);

  let i = 0;
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearAll = () => { timers.forEach(clearTimeout); timers = []; };

  function playScene() {
    clearAll();
    const scene = SCENES[i];
    resetVerdict(ui);
    paint(ui, scene);

    // Cursor glides from the card's lead-in to the Action row, then clicks.
    const cardBox = ui.card.getBoundingClientRect();
    const stageBox = ui.stage.getBoundingClientRect();
    const actBox = ui.actionRow.getBoundingClientRect();
    const fromX = (cardBox.left - stageBox.left) + 18;
    const fromY = (cardBox.bottom - stageBox.top) + 28;
    const toX = (actBox.left - stageBox.left) + Math.min(actBox.width - 24, 188);
    const toY = (actBox.top - stageBox.top) + actBox.height / 2;

    ui.cursor.style.opacity = '0';
    try {
      ui.cursor.animate(
        [
          { transform: `translate(${fromX}px, ${fromY}px)`, opacity: 0 },
          { transform: `translate(${(fromX + toX) / 2}px, ${(fromY + toY) / 2}px)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${toX}px, ${toY}px)`, opacity: 1 },
        ],
        { duration: 820, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards' },
      );
    } catch (_) {
      ui.cursor.style.transform = `translate(${toX}px, ${toY}px)`;
      ui.cursor.style.opacity = '1';
    }

    // Click pulse on the action row as the cursor lands.
    later(() => {
      ui.actionRow.classList.add('ach-selected');
      try {
        ui.cursor.animate(
          [{ transform: `translate(${toX}px, ${toY}px) scale(1)` },
           { transform: `translate(${toX}px, ${toY}px) scale(.82)`, offset: 0.5 },
           { transform: `translate(${toX}px, ${toY}px) scale(1)` }],
          { duration: 220, easing: 'ease-out' },
        );
      } catch (_) { /* no-op */ }
    }, 820);

    // Authority resolves → verdict + evidence seal.
    later(() => setVerdict(ui, scene), 1500);

    // Hold, then clear selection + advance to the next flow.
    later(() => ui.actionRow.classList.remove('ach-selected'), 3200);
    later(() => { i = (i + 1) % SCENES.length; playScene(); }, 3600);
  }

  // Only animate once on screen — and pause when scrolled away.
  if (typeof IntersectionObserver === 'function') {
    let running = false;
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !running) { running = true; playScene(); }
        else if (!e.isIntersecting && running) { running = false; clearAll(); }
      }
    }, { threshold: 0.25 });
    obs.observe(ui.stage);
  } else {
    playScene();
  }

  return ui;
}
