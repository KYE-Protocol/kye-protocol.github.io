/* KYE Protocol™ — on-screen error beacon (diagnostic).
 *
 * Opt-in only: does NOTHING unless the URL carries ?debug=1 (or #debug).
 * When enabled it captures uncaught JS errors + unhandled promise
 * rejections — including ES-module load/parse failures — and renders them
 * in a fixed on-screen banner, so a device with no devtools (e.g. iOS
 * Safari on a phone) can still surface the exact failing file:line.
 *
 * Loaded as a CLASSIC script as early as possible so it is installed
 * before the module bootstrap runs and can catch its failure. Same-origin
 * scripts report full message/source/line to window 'error'.
 */
(function () {
  try {
    var qs = (location.search || '') + ' ' + (location.hash || '');
    if (!/\bdebug=1\b|#debug\b/.test(qs)) return;
  } catch (_) { return; }

  function box() {
    var el = document.getElementById('kye-error-beacon');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'kye-error-beacon';
    el.setAttribute('role', 'alert');
    el.style.cssText = [
      'position:fixed', 'left:0', 'right:0', 'bottom:0', 'z-index:2147483647',
      'max-height:55vh', 'overflow:auto', 'margin:0', 'padding:10px 12px',
      'font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace',
      'color:#fff', 'background:#7f1d1d', 'border-top:3px solid #ef4444',
      'white-space:pre-wrap', 'word-break:break-word'
    ].join(';');
    var fn = function () {
      el.style.cssText += ';font:16px/1 system-ui;text-align:center;cursor:pointer';
    };
    var add = function () { (document.body || document.documentElement).appendChild(el); };
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
    return el;
  }
  function emit(title, detail) {
    var el = box();
    var line = document.createElement('div');
    line.textContent = '⚠ ' + title + (detail ? '  —  ' + detail : '');
    el.appendChild(line);
  }
  window.addEventListener('error', function (e) {
    if (e && e.filename) emit(e.message || 'Script error', (e.filename.split('/').pop()) + ':' + e.lineno + ':' + e.colno);
    else if (e && e.message) emit(e.message, '');
    else emit('Resource failed to load', (e && e.target && (e.target.src || e.target.href) || '').split('/').pop());
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    emit('Unhandled promise rejection', (r && (r.message || r.toString && r.toString())) || String(r));
  });
  emit('debug beacon active', 'uncaught errors will appear here · iOS ' + (navigator.userAgent.match(/OS [\d_]+/) || [''])[0]);
})();
