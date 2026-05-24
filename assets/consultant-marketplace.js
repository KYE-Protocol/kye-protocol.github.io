/* Consultant marketplace — search + filter + render.
 * Fetches /api/v1/consultants?status=active&limit=100 and filters client-side.
 * Handles empty / error / loading states gracefully.
 * Mounted on /marketplace/consultants.html.
 *
 * No framework. Plain JS. CSP-safe.
 */
(function () {
  var STATE = {
    all: [],
    filters: {
      sectors: new Set(),
      jurisdictions: new Set(),
      certifications: new Set(),
    },
    query: '',
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function meta(text) {
    var m = document.querySelector('[data-cm-meta]');
    if (m) m.textContent = text;
  }

  function renderEmpty(host, kind) {
    if (kind === 'none-active') {
      host.innerHTML =
        '<div class="cm-empty">' +
          'The directory is open but no consultants have been listed yet. ' +
          'Be the first &mdash; apply at <a href="../solutions/consultants.html">/solutions/consultants.html</a>.' +
        '</div>';
    } else if (kind === 'no-match') {
      host.innerHTML =
        '<div class="cm-empty">' +
          'No consultants match your filters. Try clearing a chip, or apply at ' +
          '<a href="../solutions/consultants.html">/solutions/consultants.html</a> to be the first in this slice.' +
        '</div>';
    } else if (kind === 'error') {
      host.innerHTML =
        '<div class="cm-empty">' +
          'Could not load the directory right now. Refresh to retry, or apply at ' +
          '<a href="../solutions/consultants.html">/solutions/consultants.html</a>.' +
        '</div>';
    }
  }

  function renderCard(c) {
    var slug = c.slug || c.id || '';
    var sectors = (c.sectors || []).slice(0, 6)
      .map(function (s) { return '<span class="cm-chip" aria-pressed="true">' + esc(s) + '</span>'; })
      .join('');
    var jurisdictions = (c.jurisdictions || []).join(', ');
    var reviewCount = c.signed_review_count != null ? c.signed_review_count : (c.review_count || 0);
    var cert = c.certification || c.tier || 'associate';
    return (
      '<article class="cm-card" data-id="' + esc(c.id || slug) + '">' +
        '<span class="cm-badge">' + esc(cert) + '</span>' +
        '<h3>' + esc(c.name || c.firm_name || 'Unnamed consultant') + '</h3>' +
        '<div class="cm-firm">' + esc(c.firm_name || '') + (c.role ? ' &middot; ' + esc(c.role) : '') + '</div>' +
        (sectors ? '<div class="cm-chip-row">' + sectors + '</div>' : '') +
        (jurisdictions ? '<div class="cm-juris"><span class="ms" aria-hidden="true">public</span> ' + esc(jurisdictions) + '</div>' : '') +
        '<div class="cm-reviews"><span class="ms" aria-hidden="true">verified</span> ' + esc(String(reviewCount)) + ' signed review' + (reviewCount === 1 ? '' : 's') + '</div>' +
        '<a class="cm-profile-link" href="/consultants/' + esc(slug) + '">View profile &rarr;</a>' +
      '</article>'
    );
  }

  function matches(c) {
    var f = STATE.filters;
    var q = STATE.query.toLowerCase();

    if (q) {
      var hay = [
        c.name, c.firm_name, c.role,
        (c.sectors || []).join(' '),
        (c.jurisdictions || []).join(' '),
        c.certification, c.tier,
      ].join(' ').toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }

    if (f.sectors.size) {
      var cs = new Set(c.sectors || []);
      var any = false;
      f.sectors.forEach(function (v) { if (cs.has(v)) any = true; });
      if (!any) return false;
    }
    if (f.jurisdictions.size) {
      var cj = new Set((c.jurisdictions || []));
      var anyJ = false;
      f.jurisdictions.forEach(function (v) { if (cj.has(v) || cj.has('global')) anyJ = true; });
      if (!anyJ) return false;
    }
    if (f.certifications.size) {
      var cert = (c.certification || c.tier || '').toLowerCase();
      if (!f.certifications.has(cert)) return false;
    }
    return true;
  }

  function render() {
    var host = document.getElementById('cm-results');
    if (!host) return;

    if (!STATE.all.length) {
      renderEmpty(host, 'none-active');
      meta('0 consultants listed.');
      return;
    }

    var hits = STATE.all.filter(matches);
    meta(hits.length + ' of ' + STATE.all.length + ' consultants match.');
    if (!hits.length) {
      renderEmpty(host, 'no-match');
      return;
    }
    host.innerHTML = hits.map(renderCard).join('');
  }

  function wireFilters() {
    var chips = document.querySelectorAll('.cm-controls .cm-chip[data-filter-value]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var group = chip.parentNode.getAttribute('data-filter-group');
        var value = chip.getAttribute('data-filter-value');
        if (!group || !value) return;
        var set = STATE.filters[group];
        if (!set) return;
        if (set.has(value)) {
          set.delete(value);
          chip.setAttribute('aria-pressed', 'false');
        } else {
          set.add(value);
          chip.setAttribute('aria-pressed', 'true');
        }
        render();
      });
    });

    var q = document.getElementById('cm-query');
    if (q) {
      var t = null;
      q.addEventListener('input', function () {
        if (t) clearTimeout(t);
        t = setTimeout(function () {
          STATE.query = q.value.trim();
          render();
        }, 120);
      });
    }
  }

  async function load() {
    var host = document.getElementById('cm-results');
    if (!host) return;
    meta('Loading consultants…');
    try {
      // Use the public marketplace endpoint (on the apex Pages project).
      // The earlier path /api/v1/consultants was the admin-owner endpoint
      // and is gated by admin auth; the marketplace must read from a
      // public, curated view (status in {onboarding,certified}).
      var res = await fetch('/api/marketplace/consultants?limit=200', {
        headers: { 'accept': 'application/json' },
      });
      var data = await res.json().catch(function () { return { ok: false, consultants: [] }; });
      // Normalise field names for the existing card renderer (which
      // reads c.name / c.firm_name) — the API returns display_name.
      var items = ((data && data.consultants) || []).map(function (c) {
        return {
          id:         c.id,
          name:       c.display_name,
          firm_name:  c.display_name,
          bio:        c.bio,
          sectors:    c.sectors || [],
          country:    c.country,
          jurisdictions: c.country ? [c.country] : [],
          certification: c.certification_level || c.status,
          status:     c.status,
          website:    c.website,
          linkedin:   c.linkedin,
        };
      });
      STATE.all = items;
      render();
    } catch (e) {
      STATE.all = [];
      renderEmpty(host, 'error');
      meta('Could not load directory.');
    }
  }

  function init() {
    wireFilters();
    load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
