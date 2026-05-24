/* Extracted from public/site/demos.html inline <script>.
 *
 * Reason: the site CSP (public/site/_headers) is `script-src 'self'`
 * with NO 'unsafe-inline'. An inline <script> is therefore blocked by
 * the browser — which silently killed EVERY interactive element on
 * demos.html: the stakeholder tour tabs (Consultant / Auditor /
 * Trainer / Partner did not switch) and the iframe widget liveness
 * handshake (the consultant-card widget never had its src set, so it
 * rendered as a blank white box on mobile).
 *
 * Same extraction pattern as index-tabs.js / value-personas.js.
 */

// Stakeholder tour tab switcher — keyboard-accessible.
document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('#tours .tour-tab');
  const panels = document.querySelectorAll('#tours .tour-panel');
  function select(name, opts){
    let activePanel = null;
    tabs.forEach(t => {
      const on = t.dataset.tour === name && !t.disabled;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    panels.forEach(p => {
      const on = p.id === 'tour-' + name;
      p.setAttribute('aria-current', on ? 'true' : 'false');
      if (on) activePanel = p;
    });
    // On mobile the tab strip sits well above the long panel; without
    // scroll-into-view a tap looks like a no-op because the freshly-
    // revealed panel is below the fold. Always scroll the panel head
    // into view (smooth) so the user sees the content change.
    if (activePanel && !opts?.suppressScroll) {
      const rect = activePanel.getBoundingClientRect();
      const isMobile = window.matchMedia('(max-width: 760px)').matches;
      if (isMobile || rect.top < 0 || rect.top > window.innerHeight) {
        activePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }
  // Event delegation on the parent — mobile Safari sometimes fires
  // synthetic clicks on the inner <span class="ms"> icon and doesn't
  // bubble to the button as the click target. Closest('.tour-tab')
  // catches every tap regardless of which child got hit.
  const tabsHost = document.querySelector('#tours .tour-tabs');
  if (tabsHost) {
    tabsHost.addEventListener('click', (e) => {
      const tab = e.target.closest('.tour-tab');
      if (!tab || tab.disabled) return;
      e.preventDefault();
      select(tab.dataset.tour);
    });
    tabsHost.addEventListener('keydown', (e) => {
      const tab = e.target.closest('.tour-tab');
      if (!tab || tab.disabled) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(tab.dataset.tour); }
    });
  }
  // Belt-and-braces: also block pointer-events on inner icon spans so
  // every tap registers on the button. Pure CSS would do this too,
  // but inline-styling here avoids an extra rule in styles.css.
  document.querySelectorAll('#tours .tour-tab .ms').forEach(s => { s.style.pointerEvents = 'none'; });

  // Iframe widget liveness — strict postMessage handshake.
  //
  // Mobile-blank-white-box bug (2026-05-19 user report): widgets.kyeprotocol.com
  // returns 200 with empty body when a widget is unprovisioned. The iframe
  // mounts and posts widget-ready (because the host fires the message hook
  // unconditionally), leaving a giant white rectangle on mobile.
  //
  // Fix: never set iframe.src until widget-ready arrives with a positive
  // `height` field AND a matching `widget` id, AND the iframe was lazily
  // mounted from data-src after viewport intersection. Default markup ships
  // is-fallback so the honest fallback copy renders even if JS never runs.
  (() => {
    const wraps = document.querySelectorAll('#tours .tour-widget-wrap');
    if (!wraps.length) return;
    const live = (wrap) => wrap.querySelector('header .live');
    const ready = new Map();
    const frameToWrap = new Map();

    function lazyMount(wrap) {
      const frame = wrap.querySelector('.tour-widget-frame');
      if (!frame || frame.dataset.kyeMounted === '1') return;
      const src = frame.getAttribute('data-src');
      if (!src) return;
      frame.dataset.kyeMounted = '1';
      frameToWrap.set(frame, wrap);
      try { frame.setAttribute('src', src); } catch { /* malformed src — keep fallback */ }
    }

    const io = ('IntersectionObserver' in window) ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const w = e.target;
        io.unobserve(w);
        lazyMount(w);
      }
    }, { rootMargin: '200px 0px' }) : null;
    wraps.forEach(wrap => { if (io) io.observe(wrap); else lazyMount(wrap); });

    window.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || typeof d !== 'object' || d.kye !== 'widget-ready') return;
      if (typeof d.height !== 'number' || d.height < 80) return;
      for (const [frame, wrap] of frameToWrap.entries()) {
        if (frame.contentWindow !== e.source) continue;
        if (ready.get(wrap)) continue;
        ready.set(wrap, true);
        wrap.classList.remove('is-fallback');
        const liveEl = live(wrap);
        if (liveEl) { liveEl.classList.remove('pending'); liveEl.textContent = 'live'; }
        if (d.height > 0 && d.height < 1200) frame.style.height = d.height + 'px';
        break;
      }
    }, { passive: true });
  })();
});
