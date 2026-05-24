/* Extracted from public/site/index.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
      (function () {
        var tabs = document.querySelectorAll('.wk-tab[data-wk]');
        tabs.forEach(function (tab) {
          tab.addEventListener('click', function () {
            var key = tab.getAttribute('data-wk');
            tabs.forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
            document.querySelectorAll('.wk-panel').forEach(function (p) {
              if (p.id === 'wk-panel-' + key) p.setAttribute('data-active', '');
              else p.removeAttribute('data-active');
            });
          });
        });
      })();
    
