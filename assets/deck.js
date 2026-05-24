/* KYE Protocol™ — Sales deck controller.
 *
 * One-file controller for public/site/deck.html. Handles:
 *   - Keyboard nav (← → Home End f p)
 *   - URL hash routing (#slide-N)
 *   - Progress bar + slide counter
 *   - Sequential bullet stagger on slide reveal
 *   - Reduced-motion fallback (fade only)
 *   - Mobile vertical scroll mode (delegates to native scroll snap)
 *   - ?notes=1 presenter strip
 *   - Print mode toggle (`p` key) that flattens slides for export
 *   - Adoption ladder rung clicks (slide 5) reveal stage details
 *
 * Patent-safety: NO mechanism vocabulary. Only user-visible primitives.
 */

(function () {
  'use strict';

  const root = document.querySelector('[data-deck]');
  if (!root) return;

  const slides = Array.from(root.querySelectorAll('[data-slide]'));
  const total = slides.length;
  if (!total) return;

  const counterEl = document.querySelector('[data-deck-counter]');
  const progressEl = document.querySelector('[data-deck-progress]');
  const prevBtn = document.querySelector('[data-deck-prev]');
  const nextBtn = document.querySelector('[data-deck-next]');
  const notesStrip = document.querySelector('[data-deck-notes]');

  const params = new URLSearchParams(window.location.search);
  const notesEnabled = params.get('notes') === '1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.matchMedia('(max-width: 720px)');

  if (notesEnabled && notesStrip) {
    notesStrip.hidden = false;
    document.body.classList.add('deck-notes-on');
  }

  let current = 0;

  function clamp(n) {
    if (n < 0) return 0;
    if (n > total - 1) return total - 1;
    return n;
  }

  function setHash(i) {
    const desired = '#slide-' + (i + 1);
    if (window.location.hash !== desired) {
      try { history.replaceState(null, '', desired); } catch (_) { /* noop */ }
    }
  }

  function parseHash() {
    const m = /^#slide-(\d+)$/.exec(window.location.hash);
    if (!m) return 0;
    return clamp(parseInt(m[1], 10) - 1);
  }

  function updateChrome() {
    if (counterEl) counterEl.textContent = (current + 1) + ' / ' + total;
    if (progressEl) progressEl.style.setProperty('--p', String(((current + 1) / total) * 100) + '%');
    if (prevBtn) prevBtn.disabled = current === 0;
    if (nextBtn) nextBtn.disabled = current === total - 1;
    if (notesEnabled && notesStrip) {
      const note = slides[current].getAttribute('data-notes') || '';
      notesStrip.textContent = note;
    }
  }

  function staggerBullets(slide) {
    const items = slide.querySelectorAll('[data-stagger] > *');
    items.forEach((el, i) => {
      el.style.setProperty('--stagger-delay', (i * 60) + 'ms');
      el.classList.remove('is-in');
      // restart animation
      // eslint-disable-next-line no-unused-expressions
      el.offsetWidth;
      el.classList.add('is-in');
    });
  }

  function show(nextIndex, opts) {
    opts = opts || {};
    nextIndex = clamp(nextIndex);
    if (nextIndex === current && !opts.force) return;

    const dir = nextIndex > current ? 1 : -1;
    const outgoing = slides[current];
    const incoming = slides[nextIndex];

    if (!mobile.matches) {
      // Desktop: slide-out / slide-in animation.
      if (outgoing && outgoing !== incoming) {
        outgoing.classList.remove('is-current');
        outgoing.classList.add(dir === 1 ? 'is-leaving-left' : 'is-leaving-right');
        const cleanup = () => {
          outgoing.classList.remove('is-leaving-left', 'is-leaving-right');
        };
        if (reducedMotion) cleanup();
        else setTimeout(cleanup, 320);
      }
      incoming.classList.remove('is-leaving-left', 'is-leaving-right');
      incoming.classList.add('is-current');
    } else {
      // Mobile: scroll the slide into view; let CSS scroll-snap handle visuals.
      incoming.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }

    current = nextIndex;
    setHash(current);
    updateChrome();
    staggerBullets(incoming);
  }

  // Keyboard nav
  document.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    if (ev.key === 'ArrowRight' || ev.key === 'PageDown' || ev.key === ' ') {
      ev.preventDefault();
      show(current + 1);
    } else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') {
      ev.preventDefault();
      show(current - 1);
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      show(0);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      show(total - 1);
    } else if (ev.key === 'f' || ev.key === 'F') {
      ev.preventDefault();
      toggleFullscreen();
    } else if (ev.key === 'p' || ev.key === 'P') {
      ev.preventDefault();
      togglePrintMode();
    }
  });

  function toggleFullscreen() {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function togglePrintMode() {
    document.body.classList.toggle('deck-print-mode');
  }

  if (prevBtn) prevBtn.addEventListener('click', () => show(current - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => show(current + 1));

  // Click on a slide-counter chip jumps to that slide.
  document.querySelectorAll('[data-deck-jump]').forEach((el) => {
    el.addEventListener('click', () => {
      const target = parseInt(el.getAttribute('data-deck-jump'), 10) - 1;
      show(target);
    });
  });

  // Touch swipe (mobile + tablet)
  let touchStartX = 0;
  let touchStartY = 0;
  root.addEventListener('touchstart', (ev) => {
    if (!ev.touches || !ev.touches[0]) return;
    touchStartX = ev.touches[0].clientX;
    touchStartY = ev.touches[0].clientY;
  }, { passive: true });
  root.addEventListener('touchend', (ev) => {
    if (mobile.matches) return; // mobile uses native scroll
    if (!ev.changedTouches || !ev.changedTouches[0]) return;
    const dx = ev.changedTouches[0].clientX - touchStartX;
    const dy = ev.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) show(current + 1); else show(current - 1);
    }
  }, { passive: true });

  // Hash-driven nav (back/forward)
  window.addEventListener('hashchange', () => {
    const i = parseHash();
    if (i !== current) show(i);
  });

  // Adoption-ladder rung interactivity on slide 5
  document.querySelectorAll('[data-rung]').forEach((rung) => {
    rung.addEventListener('click', () => {
      const group = rung.closest('[data-ladder]');
      if (!group) return;
      group.querySelectorAll('[data-rung]').forEach((r) => r.classList.remove('is-active'));
      rung.classList.add('is-active');
      const id = rung.getAttribute('data-rung');
      const panels = group.querySelectorAll('[data-rung-panel]');
      panels.forEach((p) => {
        p.hidden = p.getAttribute('data-rung-panel') !== id;
      });
    });
  });

  // Initial show
  current = parseHash();
  // Mark all non-current slides as off so the first reveal is clean.
  slides.forEach((s, i) => {
    s.classList.toggle('is-current', i === current);
  });
  updateChrome();
  staggerBullets(slides[current]);
})();
