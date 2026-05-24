/* Extracted from public/site/assurance-card.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
  (function(){
    var tabs = document.querySelectorAll('.rc-tab[data-rc]');
    if (!tabs.length) return;
    function activate(key){
      tabs.forEach(function(t){ t.setAttribute('aria-selected', t.getAttribute('data-rc') === key ? 'true' : 'false'); });
      document.querySelectorAll('[id^="rc-panel-"]').forEach(function(p){
        if (p.id === 'rc-panel-' + key) p.setAttribute('data-active', '');
        else p.removeAttribute('data-active');
      });
    }
    tabs.forEach(function(t){ t.addEventListener('click', function(){ activate(t.getAttribute('data-rc')); }); });
  })();
