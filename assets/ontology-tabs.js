/* Extracted from public/site/ontology.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
  (function(){
    var tabs = document.querySelectorAll('.mt-tab[data-mt]');
    if (!tabs.length) return;
    function activate(key){
      tabs.forEach(function(t){ t.setAttribute('aria-selected', t.getAttribute('data-mt') === key ? 'true' : 'false'); });
      document.querySelectorAll('.mt-panel').forEach(function(p){
        if (p.id === 'mt-panel-' + key) p.setAttribute('data-active', '');
        else p.removeAttribute('data-active');
      });
    }
    tabs.forEach(function(t){
      t.addEventListener('click', function(){ activate(t.getAttribute('data-mt')); });
    });
  })();
