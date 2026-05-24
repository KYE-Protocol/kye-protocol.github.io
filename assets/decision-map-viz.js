/**
 * KYE Protocol™ — Decision Map™ visual viewer.
 *
 * Renders a Decision Map™ as an inline SVG chain. Visitors pass a
 * chain object; this viewer draws labelled nodes for each link the
 * caller supplied and colour-codes the final decision by family
 * (allow / approve / deny).
 *
 * IMPORTANT — this is a presentational renderer, not the canonical
 * Decision Map™ schema. The canonical node-set, the node ordering,
 * and the chain-composition rule are part of the patent track and are
 * not disclosed in this repository. The sample chain below is an
 * illustrative subset that lets the landing page show the concept; it
 * is NOT the production canonical form.
 */

const NODE_TYPES = {
  principal:  { icon: 'person',          label: 'principal',  hint: 'on whose behalf' },
  delegation: { icon: 'share',           label: 'delegation', hint: 'signed grant' },
  actor:      { icon: 'smart_toy',       label: 'actor',      hint: 'who acted' },
  capability: { icon: 'extension',       label: 'capability', hint: 'what action' },
  scope:      { icon: 'crop_free',       label: 'scope',      hint: 'within what bounds' },
  state:      { icon: 'bolt',            label: 'state',      hint: 'lifecycle status' },
  policy:     { icon: 'policy',          label: 'policy',     hint: 'binding rule' },
  decision:   { icon: 'gavel',           label: 'decision',   hint: 'verdict + reason' },
  audit:      { icon: 'history',         label: 'audit',      hint: 'append-only entry' },
  evidence:   { icon: 'verified',        label: 'evidence',   hint: 'signed pack' },
};

const DECISION_FAMILY = {
  allow:                  'is-allow',
  allow_with_constraints: 'is-allow',
  require_approval:       'is-approve',
  require_step_up:        'is-approve',
  require_human_review:   'is-approve',
  require_recovery:       'is-approve',
  quarantine:             'is-deny',
  deny:                   'is-deny',
};

// Illustrative subset only — the canonical Decision Map™ node-set,
// node ordering, and chain-composition rule are part of the patent
// track and are not disclosed in this repository.
const SAMPLE_CHAIN = {
  decision: 'allow_with_constraints',
  reason:   'illustrative_example',
  nodes: [
    { type: 'actor',      ref: 'kye:entity:agent:shopping_agent_456',      short: 'shopping_agent' },
    { type: 'capability', ref: 'kye:capability:payment_action:card_purchase', short: 'card_purchase' },
    { type: 'policy',     ref: 'kye:policy:agent_purchase_v1',             short: 'agent_purchase_v1' },
  ],
  audit_ref:     'kye:audit:event_001',
  evidence_refs: ['kye:evidence-pack:demo_001'],
};

function nodeHTML(node) {
  const cfg = NODE_TYPES[node.type] || { icon: 'circle', label: node.type, hint: '' };
  return `
    <li class="dm-node" data-node-type="${node.type}">
      <span class="ms dm-node-ico" aria-hidden="true">${cfg.icon}</span>
      <div class="dm-node-body">
        <div class="dm-node-type">${cfg.label}</div>
        <div class="dm-node-short">${escape(node.short)}</div>
        <div class="dm-node-ref"><code>${escape(node.ref)}</code></div>
        ${cfg.hint ? `<div class="dm-node-hint">${cfg.hint}</div>` : ''}
      </div>
    </li>
  `;
}

function decisionNodeHTML(decision, reason) {
  const family = DECISION_FAMILY[decision] || '';
  const cfg = NODE_TYPES.decision;
  return `
    <li class="dm-node dm-decision ${family}" data-node-type="decision">
      <span class="ms dm-node-ico" aria-hidden="true">${cfg.icon}</span>
      <div class="dm-node-body">
        <div class="dm-node-type">${cfg.label}</div>
        <div class="dm-node-short"><strong>${escape(decision)}</strong></div>
        <div class="dm-node-ref"><code>reason: ${escape(reason)}</code></div>
      </div>
    </li>
  `;
}

function bottomBindingsHTML(data) {
  const audit = data.audit_ref
    ? `<div class="dm-binding"><span class="ms">history</span><span class="dm-binding-k">audit_ref</span><code>${escape(data.audit_ref)}</code></div>`
    : '';
  const evidence = (data.evidence_refs || []).map(ref =>
    `<div class="dm-binding"><span class="ms">verified</span><span class="dm-binding-k">evidence_ref</span><code>${escape(ref)}</code></div>`
  ).join('');
  return `<div class="dm-bindings">${audit}${evidence}</div>`;
}

function escape(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function renderDecisionMap(host, data = SAMPLE_CHAIN) {
  if (!host) return;
  const chainNodes = (data.nodes || []).map(nodeHTML).join('');
  const decision   = decisionNodeHTML(data.decision || 'allow', data.reason || '—');
  host.classList.add('dm-host');
  host.innerHTML = `
    <ol class="dm-chain" aria-label="Decision Map authority chain">
      ${chainNodes}
      ${decision}
    </ol>
    ${bottomBindingsHTML(data)}
  `;
}

export function initDecisionMap() {
  const hosts = document.querySelectorAll('[data-decision-map]');
  if (!hosts.length) return;
  hosts.forEach(host => {
    if (host.dataset.dmMounted) return;
    host.dataset.dmMounted = '1';
    renderDecisionMap(host, SAMPLE_CHAIN);
  });
}
