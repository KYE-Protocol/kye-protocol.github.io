/* Wave AB — Stakeholder Reports Tabs.
 * Vanilla JS WCAG-AA tab pattern for #report-tabs (public/site/index.html).
 *
 * Implements the WAI-ARIA Authoring Practices "Tabs with Automatic
 * Activation" pattern:
 *   - click on tab → activate
 *   - ArrowLeft / ArrowRight → move focus + activate previous/next tab (wraps)
 *   - Home / End → first / last tab
 *   - Enter / Space → activate focused tab (redundant with native button;
 *     spec-compliant fallback if a non-button host ever uses the same JS)
 *   - roving tabindex: only the selected tab is tabindex="0"
 *   - on load: if URL hash matches a tab id (e.g. #rtab-ciso), activate it
 */
(function () {
  var root = document.getElementById('report-tabs');
  if (!root) return;

  var tabs = Array.prototype.slice.call(
    root.querySelectorAll('.report-tabs-strip [role="tab"]')
  );
  if (!tabs.length) return;

  function panelOf(tab) {
    var id = tab.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
  }

  function activate(tab, opts) {
    opts = opts || {};
    tabs.forEach(function (t) {
      var isActive = t === tab;
      t.setAttribute('aria-selected', isActive ? 'true' : 'false');
      t.setAttribute('tabindex', isActive ? '0' : '-1');
      var panel = panelOf(t);
      if (panel) {
        if (isActive) panel.classList.remove('is-hidden');
        else panel.classList.add('is-hidden');
      }
    });
    if (opts.focus !== false) {
      try { tab.focus(); } catch (e) { /* never break the page */ }
    }
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { activate(tab); });
  });

  // Keyboard navigation lives on the tablist (event delegation).
  var tablist = root.querySelector('.report-tabs-strip[role="tablist"]');
  if (tablist) {
    tablist.addEventListener('keydown', function (e) {
      var current = document.activeElement;
      var idx = tabs.indexOf(current);
      if (idx === -1) return;
      var next = null;
      switch (e.key) {
        case 'ArrowRight':
          next = tabs[(idx + 1) % tabs.length];
          break;
        case 'ArrowLeft':
          next = tabs[(idx - 1 + tabs.length) % tabs.length];
          break;
        case 'Home':
          next = tabs[0];
          break;
        case 'End':
          next = tabs[tabs.length - 1];
          break;
        case 'Enter':
        case ' ':
        case 'Spacebar':
          // Native <button> already activates on Enter/Space — this
          // is the spec-compliant fallback if a non-button host adopts
          // the same module.
          activate(current);
          e.preventDefault();
          return;
        default:
          return;
      }
      if (next) {
        e.preventDefault();
        activate(next);
      }
    });
  }

  // Deep-link: #rtab-<role> activates that tab on load (no focus jump).
  var hash = (window.location.hash || '').replace(/^#/, '');
  if (hash) {
    var hit = tabs.filter(function (t) { return t.id === hash; })[0];
    if (hit) activate(hit, { focus: false });
  }
})();
