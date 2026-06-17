// Live-fetch the pack manifest and populate the size table.
// Defensive: any failure falls back to a "manifest unavailable" notice.
(function () {
  function esc(s) { return String(s).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
  function fmt(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    return n.toLocaleString('en-US');
  }
  fetch('/openapi/agent-native/index.json', { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(manifest => {
      var body = document.getElementById('an-pack-body');
      if (!body || !manifest || !Array.isArray(manifest.packs)) return;
      body.innerHTML = manifest.packs.map(p => {
        var src = (p.bytes && p.bytes.source_canonical_json) || 0;
        var pack = (p.bytes && p.bytes.pack) || 0;
        var ratio = (p.bytes && p.bytes.ratio_pct) || 0;
        var pct = Math.max(2, Math.min(100, Number(ratio) || 0));
        return '<tr>'
          + '<td><code>' + esc(p.spec) + '</code></td>'
          + '<td class="num">' + fmt(src) + '</td>'
          + '<td class="num">' + fmt(pack) + '</td>'
          + '<td><span class="ratio-bar"><span style="width:' + pct + '%"></span></span>'
          + esc(Number(ratio).toFixed(2)) + ' %</td>'
          + '</tr>';
      }).join('');
    })
    .catch(function () {
      var body = document.getElementById('an-pack-body');
      if (body) body.innerHTML = '<tr><td class="placeholder" colspan="4">Pack manifest unavailable at /openapi/agent-native/index.json.</td></tr>';
    });
})();
