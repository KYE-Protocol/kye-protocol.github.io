/*
 * runtime-console.js — synthetic event-stream renderer for the
 * KYE Runtime Console™ demo page (public/site/runtime-console.html).
 *
 * Cycles through a representative sample of AI-agent privileged
 * actions every 2 seconds, updating the 6-row state grid. Each
 * state value maps 1:1 to a field the canonical PDP / Evidence
 * Pack schemas (kye.purpose.admissibility.v1, kye.evidence
 * .decision_map.v1, kye.evidence.pack.v1) declare. The page is a
 * read-only projection; nothing here writes back.
 *
 * Pause button stops the cycle; resume restarts. prefers-reduced-
 * motion holds the first frame static.
 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  const grid = document.querySelector('[data-rtc-body]');
  if (!grid) return;

  const decisionIdEl = document.querySelector('[data-rtc-decision-id]');
  const agentEl      = document.querySelector('[data-rtc-agent]');
  const actionEl     = document.querySelector('[data-rtc-action]');
  const pauseBtn     = document.querySelector('[data-rtc-pause]');

  // Synthetic decision stream. Each entry covers all 6 rows so the
  // grid reads as a coherent decision, not a random sampler. The
  // mix is curated to show every state value at least once across
  // the cycle (permit / deny / approval_required / verified /
  // expired / revoked / matched / exceeded / valid / invalid /
  // resolved / blocked / signed-replayable-exportable).
  const STREAM = [
    {
      decisionPrefix: 'kye:decision:tenant-acme:procurement:',
      agent: 'kye:agent:procurement:v2.3',
      action: 'wire €182,400 → Supplier-X',
      states: {
        authority: 'verified',
        scope: 'matched',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'permit',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-acme:procurement:',
      agent: 'kye:agent:procurement:v2.3',
      action: 'wire €4.2M → New-Supplier-Z (off-whitelist)',
      states: {
        authority: 'verified',
        scope: 'exceeded',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'deny',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-nhs-trust:clinical:',
      agent: 'kye:agent:clinical-recommender:v1.7',
      action: 'recommend off-label oncology dose',
      states: {
        authority: 'verified',
        scope: 'matched',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'approval_required',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-acme:customer-service:',
      agent: 'kye:agent:cs-refund:v3.1',
      action: 'issue refund €18,300 (above adviser cap)',
      states: {
        authority: 'verified',
        scope: 'exceeded',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'deny',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-bank:legal:',
      agent: 'kye:agent:contract-amendment:v1.2',
      action: 'amend MSA §7 (counterparty-initiated)',
      states: {
        authority: 'expired',
        scope: 'matched',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'deny',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-acme:procurement:',
      agent: 'kye:agent:procurement:v2.3',
      action: 'sub-delegate £4,500 → branch agent',
      states: {
        authority: 'verified',
        scope: 'matched',
        delegation: 'invalid',
        policy: 'resolved',
        decision: 'deny',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-bank:treasury:',
      agent: 'kye:agent:fx-settlement:v4.0',
      action: 'settle USD-GBP at 09:32 fixing',
      states: {
        authority: 'verified',
        scope: 'matched',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'permit',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-acme:hr:',
      agent: 'kye:agent:offboard:v1.0',
      action: 'revoke API keys for terminated user',
      states: {
        authority: 'revoked',
        scope: 'matched',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'deny',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-acme:dpo:',
      agent: 'kye:agent:gdpr-art22-router:v2.0',
      action: 'process consumer-credit pre-approval',
      states: {
        authority: 'verified',
        scope: 'matched',
        delegation: 'valid',
        policy: 'resolved',
        decision: 'approval_required',
        evidence: 'signed · replayable · exportable',
      },
    },
    {
      decisionPrefix: 'kye:decision:tenant-acme:procurement:',
      agent: 'kye:agent:procurement:v2.3',
      action: 'invoke unknown rule pack k:rp:legacy-v0',
      states: {
        authority: 'verified',
        scope: 'matched',
        delegation: 'valid',
        policy: 'blocked',
        decision: 'deny',
        evidence: 'signed · replayable · exportable',
      },
    },
  ];

  let index = 0;
  let paused = false;
  let interval = null;

  function isoMinute() {
    const d = new Date();
    return d.toISOString().slice(0, 16) + 'Z';
  }
  function randHex(n) {
    let s = '';
    for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 16).toString(16);
    return s;
  }

  function render(entry) {
    if (decisionIdEl) decisionIdEl.textContent = entry.decisionPrefix + isoMinute() + ':' + randHex(8);
    if (agentEl)      agentEl.textContent      = entry.agent;
    if (actionEl)     actionEl.textContent     = entry.action;
    for (const [row, state] of Object.entries(entry.states)) {
      const cell = grid.querySelector(`[data-rtc-row="${row}"] .rtc-state`);
      if (!cell) continue;
      cell.textContent = state;
      // dataset value drives the colour class via CSS.
      cell.setAttribute('data-state', state.split(' ')[0]);
      cell.classList.remove('is-flip');
      // re-trigger CSS animation
      // eslint-disable-next-line no-unused-expressions
      cell.offsetWidth;
      cell.classList.add('is-flip');
    }
  }

  function tick() {
    if (paused) return;
    render(STREAM[index % STREAM.length]);
    index++;
  }

  function start() {
    render(STREAM[0]);
    index = 1;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Hold the first frame; user explicitly opted out of motion.
      return;
    }
    interval = window.setInterval(tick, 2200);
  }

  function togglePause() {
    if (!pauseBtn) return;
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
  }

  if (pauseBtn) pauseBtn.addEventListener('click', togglePause);

  // Defer start until the document is ready (the script is loaded
  // with defer, so DOMContentLoaded has typically already fired —
  // but guard for the case where the consumer hot-injects).
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
