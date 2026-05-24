/* Extracted from public/site/sandbox.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
(function () {
  const form = document.getElementById('sb-form');
  if (!form) return;

  // Deterministic decision derived from inputs
  function derive(inputs) {
    if (inputs.force) return inputs.force;
    if (inputs.amount > 1000) return 'require_approval';
    if (inputs.counterparty.includes('blocked')) return 'deny';
    return 'allow_with_constraints';
  }

  function tagify(json) {
    return json
      .replace(/("[^"]+")(:)/g, '<span class="k">$1</span>$2')
      .replace(/: ("[^"]*")/g, ': <span class="s">$1</span>')
      .replace(/: (true|false|null)/g, ': <span class="warn">$1</span>')
      .replace(/: (\d+)/g, ': <span class="ok">$1</span>');
  }

  function read() {
    const fd = new FormData(form);
    return {
      actor_id:     fd.get('actor_id') || '',
      principal_id: fd.get('principal_id') || '',
      action:       fd.get('action') || '',
      amount:       Number(fd.get('amount') || 0),
      counterparty: fd.get('counterparty') || '',
      idem:         fd.get('idem') || '',
      force:        fd.get('force') || '',
    };
  }

  function render() {
    const v = read();
    const decision = derive(v);
    const decisionId = 'kye:decision:01HSANDBOX' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const reqObj = {
      schema_version: 'kye.runtime_authorize_request.v1',
      actor:               { entity_id: v.actor_id },
      acting_on_behalf_of: { entity_id: v.principal_id },
      action:              v.action,
      scope: {
        amount_cap: { value: v.amount, currency: 'EUR' },
        counterparty: v.counterparty,
      },
      idempotency_key: v.idem,
    };
    const reqJson = JSON.stringify(reqObj, null, 2);
    const curlCmd = [
      'curl -X POST https://localhost:4000/v1/runtime/authorize \\',
      "  -H 'content-type: application/json' \\",
      "  -H 'idempotency-key: " + v.idem + "' \\",
      "  -d '" + JSON.stringify(reqObj) + "'"
    ].join('\n');

    const respObj = {
      schema_version: 'kye.policy_decision.v1',
      policy_decision_id: decisionId,
      decision: decision,
      reasons: decision === 'allow_with_constraints'
        ? ['delegation_active', 'scope_match', 'state_healthy']
        : decision === 'require_approval'
          ? ['amount_exceeds_threshold', 'approval_workflow_engaged']
          : ['scope_violation', 'counterparty_blocked'],
      obligations: decision === 'allow_with_constraints' ? ['audit.emit', 'evidence_pack.generate'] : [],
      stop_conditions: ['actor.stop_signal', 'delegation.revoked', 'credential.compromised'],
      decision_map_url: 'https://localhost:4000/v1/decisions/' + decisionId + '/map',
      evidence_pack_url: 'https://localhost:4000/v1/evidence-packs/' + decisionId,
      authority_chain: [
        { delegation_id: 'kye:del:bank-z:01', from: v.principal_id, to: v.actor_id, capability_id: v.action },
      ],
      issued_at: new Date().toISOString(),
      signature: { alg: 'ed25519', kid: 'kye:key:gw-01:2026Q2', value: 'b64.<truncated-in-sandbox>' },
    };
    const respJson = JSON.stringify(respObj, null, 2);

    document.getElementById('sb-request').innerHTML  = tagify(reqJson);
    document.getElementById('sb-curl').textContent   = curlCmd;
    document.getElementById('sb-response').innerHTML = tagify(respJson);
  }

  form.addEventListener('input', render);
  render();

  // Tabs
  document.querySelectorAll('[data-sb-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.sbTab;
      document.querySelectorAll('.sb-tab').forEach(t => t.setAttribute('aria-selected', t.dataset.sbTab === id ? 'true' : 'false'));
      document.querySelectorAll('.sb-tabpanel').forEach(p => {
        if (p.id === 'sb-panel-' + id) p.setAttribute('data-active', '');
        else p.removeAttribute('data-active');
      });
    });
  });

  // Copy buttons
  document.querySelectorAll('[data-sb-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.sbCopy;
      const el = document.getElementById('sb-' + id);
      const text = el.innerText;
      try { await navigator.clipboard.writeText(text); btn.textContent = 'copied'; setTimeout(() => btn.textContent = 'copy', 1200); }
      catch { btn.textContent = 'copy failed'; }
    });
  });
})();
