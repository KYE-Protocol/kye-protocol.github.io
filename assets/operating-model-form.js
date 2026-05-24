/* Extracted from public/site/operating-model.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
  (function(){
    var btn = document.getElementById('rd-go');
    if (!btn) return;
    function classify() {
      var pay = document.getElementById('rd-payment').checked;
      var clin = document.getElementById('rd-clinical').checked;
      var leg = document.getElementById('rd-legal').checked;
      var infra = document.getElementById('rd-infra').checked;
      var ext = document.getElementById('rd-external').checked;
      var dat = document.getElementById('rd-data').checked;
      var auto = document.getElementById('rd-autonomy').value;

      var tier = 'low';
      var profiles = ['kye.core.v1', 'kye.authority.v1', 'kye.evidence.v1'];
      var gates = [];
      var cbs = [];
      var evidence = ['authority_grant', 'state_snapshot', 'policy_decision'];
      var policy = 'allow';

      if (pay)   { tier = 'high';     gates.push('payment_execution'); cbs.push('payment.prepare → payment.execute'); profiles.push('kye.payment.v1'); evidence.push('decision_map', 'evidence_pack'); }
      if (clin)  { tier = 'critical'; gates.push('clinical_action');   cbs.push('suggest → perform clinical step');    profiles.push('kye.health.v1'); evidence.push('decision_map', 'evidence_pack'); }
      if (leg)   { tier = (tier === 'critical' ? tier : 'high'); gates.push('contract_signature'); cbs.push('draft contract → sign contract'); evidence.push('decision_map'); }
      if (infra) { tier = (tier === 'critical' ? tier : 'high'); gates.push('infrastructure_command'); cbs.push('plan → execute command'); evidence.push('decision_map'); }
      if (ext)   { gates.push('external_message');                     cbs.push('draft email → send email'); }
      if (dat)   { tier = (tier === 'critical' || tier === 'high' ? tier : 'medium'); gates.push('data_export'); cbs.push('prepare export → release export'); profiles.push('kye.discoverability.v1'); }

      if (auto === 'autonomous' && (pay || clin || leg || infra)) policy = 'require_approval (autonomous_execution_not_allowed)';
      else if (auto === 'commit_with_approval' && tier !== 'low') policy = 'require_approval';
      else if (auto === 'advisory') policy = 'allow (no commit boundary crossed)';
      else if (gates.length > 0) policy = 'require_approval at gates';
      else policy = 'allow';

      profiles.push('kye.operating_model.v1');
      profiles.push('kye.continuity.v1');

      function fmt(arr) { return arr.length ? arr.map(function(x){ return '<code>' + x + '</code>'; }).join(' &middot; ') : '<em>none</em>'; }

      document.getElementById('rd-tier').innerHTML        = '<code>' + tier + '</code>';
      document.getElementById('rd-profiles').innerHTML    = fmt(profiles);
      document.getElementById('rd-gates').innerHTML       = fmt(gates);
      document.getElementById('rd-cbs').innerHTML         = fmt(cbs);
      document.getElementById('rd-evidence').innerHTML    = fmt(evidence);
      document.getElementById('rd-policy').innerHTML      = '<code>' + policy + '</code>';

      document.getElementById('rd-output').hidden = false;
      document.getElementById('rd-output').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    btn.addEventListener('click', classify);
    var form = document.getElementById('rd-form');
    if (form) form.addEventListener('submit', function(ev){ ev.preventDefault(); });
  })();
