/* Extracted from public/site/evidence-pack-demo.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
(function(){
  var pairs = [
    ['oa-json', '/examples/audit-pilot-demo/observed-action-payment-prepare.json'],
    ['se-json', '/examples/audit-pilot-demo/shadow-evaluation-payment-prepare.json'],
    ['ag-json', '/examples/audit-pilot-demo/authority-gap-001.json'],
    ['gr-json', '/examples/audit-pilot-demo/guard-recommendation-001.json']
  ];
  pairs.forEach(function(p){
    var el = document.getElementById(p[0]);
    if (!el) return;
    fetch(p[1]).then(function(r){ return r.ok ? r.text() : Promise.reject(r.status); })
      .then(function(text){
        try { el.textContent = JSON.stringify(JSON.parse(text), null, 2); }
        catch(_){ el.textContent = text; }
      })
      .catch(function(){ el.textContent = '(unable to load ' + p[1] + ' in this preview — file ships in the repo)'; });
  });
})();
