/* KYE Protocol™ landing — orchestrator. */
import { initHeroStats }    from "./assets/hero-stats.js?v=1781900000";
import { mountKyeComponents } from "./assets/components.js?v=1781900000";
import { initBeforeAfter }  from "./assets/before-after.js?v=1781900000";
import { initTrustGraph }   from "./assets/trust-graph.js?v=1781900000";
import { initDecisionFlow } from "./assets/decision-flow.js?v=1781900000";
import { initCascadeViz }   from "./assets/cascade-viz.js?v=1781900000";
import { initDashboard }    from "./assets/dashboard.js?v=1781900000";
import { initComparison }   from "./assets/comparison.js?v=1781900000";
import { initUrnParser }    from "./assets/urn-parser.js?v=1781900000";
import { initProfiles }     from "./assets/profiles.js?v=1781900000";
import { initLifecycleSim } from "./assets/lifecycle-sim.js?v=1781900000";
import { initVocabBrowser } from "./assets/vocab-browser.js?v=1781900000";
import { initScrollTop }    from "./assets/scroll-top.js?v=1781900000";
import { initQuickstart, initStarCta } from "./assets/quickstart.js?v=1781900000";
import { initFlowViz }    from "./assets/flow-viz.js?v=1781900000";
import { initAgentPurchaseSim } from "./assets/agent-purchase-sim.js?v=1781900000";
import { initRoleRouter } from "./assets/role-router.js?v=1781900000";
import { initDecisionMap } from "./assets/decision-map-viz.js?v=1781900000";
import { initConnectorExplorer } from "./assets/connector-explorer.js?v=1781900000";
import { initBlastRadius } from "./assets/blast-radius-viz.js?v=1781900000";
import { initEvidencePackPreview } from "./assets/evidence-pack-preview.js?v=1781900000";
import { initSelfAuditBadge } from "./assets/self-audit-badge.js?v=1781900000";
import { initActionCaptureHero } from "./assets/action-capture-hero.js?v=1781900000";
import { initClipboard } from "./assets/clipboard.js?v=1781900000";
import { initAutonomyLadder } from "./assets/autonomy-ladder.js?v=1781900000";
import { initJourneyBoard, initLifecycleStrip } from "./assets/journey-board.js?v=1781900000";
import { initLibrary } from "./assets/library.js?v=1781900000";
// Side-effect import — auto-arms the in-page pilot apply modal so every
// <a href="pilot-apply.html?sku=…"> on every page opens an iframe modal
// instead of redirecting. Wave O.
import "./assets/pilot-modal.js?v=1781900000";

// ── One-time auto-heal (runs on every page) ──────────────────────────────
// A pre-2026-05 landing registered a service worker that pins some devices to
// stale HTML out of Cache Storage — they keep seeing the old, broken UI no
// matter what is deployed. The site no longer uses a service worker, so on
// every fresh page load we unregister any surviving worker and drop its
// caches. This un-pins returning users automatically (the /reset route +
// Clear-Site-Data header remain the guaranteed manual fallback). Harmless when
// nothing is registered; never touches the ?v=-versioned HTTP asset cache.
try {
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations()
      .then((regs) => { for (const r of regs) r.unregister(); })
      .catch(() => {});
  }
  if (typeof caches !== "undefined" && caches.keys) {
    caches.keys().then((keys) => { for (const k of keys) caches.delete(k); }).catch(() => {});
  }
} catch (_) { /* never block page init on the heal */ }

const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Each initializer is isolated. The list runs top-to-bottom; before
// this guard, a throw in ONE widget aborted the module and left every
// widget below it unmounted (blank/empty boxes). safe() contains the
// failure and logs it so a single broken widget can't blank the page.
function safe(label, fn) {
  try {
    fn();
  } catch (err) {
    console.warn(`[kye] init failed: ${label}`, err);
  }
}

// Mount shared chrome (header, footer, scroll-top, year-stamp) BEFORE
// any other init so subsequent components find canonical markup.
safe("mountKyeComponents", mountKyeComponents);

safe("initHeroStats", initHeroStats);
safe("initBeforeAfter", initBeforeAfter);
safe("initTrustGraph", initTrustGraph);
safe("initDecisionFlow", initDecisionFlow);
safe("initCascadeViz", initCascadeViz);
safe("initDashboard", initDashboard);
safe("initComparison", initComparison);
safe("initUrnParser", initUrnParser);
safe("initProfiles", initProfiles);
safe("initLifecycleSim", initLifecycleSim);
safe("initVocabBrowser", initVocabBrowser);
safe("initScrollTop", initScrollTop);
safe("initQuickstart", initQuickstart);
safe("initStarCta", initStarCta);
safe("initFlowViz", initFlowViz);
safe("initAgentPurchaseSim", initAgentPurchaseSim);
safe("initRoleRouter", initRoleRouter);
safe("initDecisionMap", initDecisionMap);
safe("initConnectorExplorer", initConnectorExplorer);
safe("initBlastRadius", initBlastRadius);
safe("initEvidencePackPreview", initEvidencePackPreview);
safe("initSelfAuditBadge", initSelfAuditBadge);
safe("initActionCaptureHero", initActionCaptureHero);
safe("initClipboard", initClipboard);
safe("initAutonomyLadder", initAutonomyLadder);
safe("initJourneyBoard", initJourneyBoard);
safe("initLifecycleStrip", initLifecycleStrip);
safe("initLibrary", initLibrary);

/* WebMCP: expose KYE Protocol™ tools to AI agents via the browser. */
import { initWebMcp } from "./assets/webmcp.js?v=1781900000";
safe("initWebMcp", initWebMcp);

// Re-scan for sandbox links once every other initializer has finished
/* Theme toggle — persists to localStorage ONLY when the user explicitly
   toggles. The OS preference is honoured for the initial render but is
   NEVER written to localStorage on its own — otherwise a single page
   view would lock every subsequent page to OS-default-dark even when
   the user never clicked anything. */
(function initThemeToggle() {
  const STORE_KEY = "kye-theme";
  const root = document.documentElement;
  const btn = document.querySelector("[data-theme-toggle]");
  if (!btn) return;
  function osPrefersDark() {
    return typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function currentTheme() {
    const explicit = root.getAttribute("data-theme");
    if (explicit === "dark" || explicit === "light") return explicit;
    return osPrefersDark() ? "dark" : "light";
  }
  function updateButtonLabel(t) {
    btn.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme");
    btn.title = t === "dark" ? "Light mode" : "Dark mode";
  }
  function applyAndPersist(t) {
    root.setAttribute("data-theme", t);
    updateButtonLabel(t);
    try {
      localStorage.setItem(STORE_KEY, t);
      // Mark this as a user-driven choice so the inline <head> bootstrap
      // will honour it on next load. Without this flag, the bootstrap
      // forces "light" regardless of any kye-theme value present (fixes
      // sticky-dark for users whose localStorage was poisoned by older
      // versions that wrote "dark" on first paint).
      localStorage.setItem("kye-theme-user-chose", "true");
    } catch (_) { /* ignore */ }
  }
  // Initial render: label only. NEVER touch localStorage here — the
  // inline bootstrap script in <head> has already applied the persisted
  // value (if any). If localStorage was empty, leave it empty so the
  // OS preference can change later without being baked in.
  updateButtonLabel(currentTheme());
  btn.addEventListener("click", () => applyAndPersist(currentTheme() === "dark" ? "light" : "dark"));
})();

/* Audience toggle — All / Business / Technical. Persists to localStorage. */
(function initAudienceToggle() {
  const KEY = "kye-audience";
  const buttons = document.querySelectorAll(".aud-btn[data-audience]");
  if (!buttons.length) return;
  function apply(aud) {
    if (aud === "all") document.body.removeAttribute("data-audience");
    else document.body.setAttribute("data-audience", aud);
    buttons.forEach((b) => b.classList.toggle("is-active", b.dataset.audience === aud));
    try { localStorage.setItem(KEY, aud); } catch (_) {}
  }
  let saved = "all";
  try { saved = localStorage.getItem(KEY) || "all"; } catch (_) {}
  if (!["all", "business", "technical"].includes(saved)) saved = "all";
  apply(saved);
  buttons.forEach((b) => b.addEventListener("click", () => apply(b.dataset.audience)));
})();

/* Footer disclosure default — components.js emits every <details
   class="footer-col"> with `open`. On mobile we collapse groups 2-7
   on initial load so the footer doesn't read as 5+ screens of scroll.
   On resize (e.g. orientation change), we re-evaluate. The groups
   stay individually collapsible at any breakpoint for a11y. */
(function initFooterCols() {
  const MOBILE_MAX = 760;
  function apply() {
    const isMobile = typeof matchMedia !== 'undefined' && matchMedia(`(max-width: ${MOBILE_MAX}px)`).matches;
    document.querySelectorAll('.footer-col').forEach((d, i) => {
      if (d.dataset.userToggled === 'true') return; // respect explicit clicks
      if (isMobile) {
        if (i === 0) d.setAttribute('open', '');
        else d.removeAttribute('open');
      } else {
        d.setAttribute('open', '');
      }
    });
  }
  function wire() {
    document.querySelectorAll('.footer-col').forEach((d) => {
      const summary = d.querySelector(':scope > summary');
      if (summary) summary.addEventListener('click', () => { d.dataset.userToggled = 'true'; });
    });
  }
  function run() { apply(); wire(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
  // Re-evaluate on viewport size class changes only (not on every resize tick).
  if (typeof matchMedia !== 'undefined') {
    matchMedia(`(max-width: ${MOBILE_MAX}px)`).addEventListener('change', apply);
  }
})();

/* Mega-nav dropdowns — close on outside click, escape, and on selecting a link.
   Also enforce single-open (close other open dropdowns when one opens). */
(function initMegaNav() {
  const megas = document.querySelectorAll('.mega');
  if (!megas.length) return;
  function closeAll(except) {
    megas.forEach(d => { if (d !== except) d.removeAttribute('open'); });
  }
  megas.forEach(d => {
    d.addEventListener('toggle', () => { if (d.open) closeAll(d); });
    d.querySelectorAll('a').forEach(a => a.addEventListener('click', () => closeAll(null)));
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.mega')) closeAll(null);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeAll(null);
  });
})();

/* Section accordion — collapses sections by default (per data-default-open).
   Persists state per-section in localStorage. Adds Expand all / Collapse all
   controls to the first .accordion-controls element on the page. */
(function initSectionAccordion() {
  const sections = document.querySelectorAll('.section.collapsible');
  if (!sections.length) return;
  const KEY = id => `kye-sec-${id}`;
  sections.forEach(sec => {
    const details = sec.querySelector('details');
    if (!details) return;
    let stored;
    try { stored = localStorage.getItem(KEY(sec.id)); } catch(_) {}
    const defaultOpen = sec.dataset.defaultOpen === 'true';
    const initial = stored == null ? defaultOpen : stored === 'true';
    if (initial) details.setAttribute('open', '');
    else details.removeAttribute('open');
    details.addEventListener('toggle', () => {
      try { localStorage.setItem(KEY(sec.id), String(details.open)); } catch(_) {}
    });
  });
  document.querySelectorAll('[data-accordion-expand-all]').forEach(b =>
    b.addEventListener('click', () => sections.forEach(s => {
      const d = s.querySelector('details'); if (d) d.setAttribute('open', '');
    })));
  document.querySelectorAll('[data-accordion-collapse-all]').forEach(b =>
    b.addEventListener('click', () => sections.forEach(s => {
      const d = s.querySelector('details'); if (d) d.removeAttribute('open');
    })));
})();

/* FAQ audience filter — tabs filter <details class="faq-item" data-faq-aud="...">
 * Also hides .faq-group-h section headers whose siblings are all hidden, so
 * a category with zero matching items doesn't show an orphan heading.
 */
(function initFaqFilter() {
  const tabs = document.querySelectorAll('.faq-filter');
  const items = document.querySelectorAll('.faq-item');
  const headers = document.querySelectorAll('.faq-group-h');
  if (!tabs.length || !items.length) return;
  function apply(aud) {
    tabs.forEach(t => {
      const on = t.dataset.faqFilter === aud;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    items.forEach(it => {
      const auds = (it.dataset.faqAud || 'all').split(/\s+/);
      const show = aud === 'all' || auds.includes(aud) || auds.includes('all');
      it.classList.toggle('faq-hidden', !show);
    });
    // Hide a group header iff every following sibling .faq-item up to the next
    // .faq-group-h is hidden.
    headers.forEach(h => {
      let n = h.nextElementSibling, anyVisible = false;
      while (n && !n.classList.contains('faq-group-h')) {
        if (n.classList.contains('faq-item') && !n.classList.contains('faq-hidden')) { anyVisible = true; break; }
        n = n.nextElementSibling;
      }
      h.classList.toggle('faq-hidden', !anyVisible);
    });
  }
  tabs.forEach(t => t.addEventListener('click', () => apply(t.dataset.faqFilter)));
})();

/* Drawer wiring lives in assets/components.js wireDrawer(). */

/* Material Symbols font-load gate — set html.ms-loaded once the icon
   font is actually delivered. Until then, .ms spans stay invisible
   so the literal ligature text ('play_circle' etc) never flashes.

   Hardened (2026-05-12): the prior fallback unconditionally added
   ms-loaded after 800ms even when the network blocked Google Fonts.
   Now we only add ms-loaded once document.fonts.check() returns true
   for the actual font — meaning the glyphs are really rendering.
   If the check is still false after 5s, give up and leave .ms hidden;
   the labels remain readable. */
(function gateMaterialSymbols() {
  const FAMILY = '"Material Symbols Outlined"';
  const TEST = `24px ${FAMILY}`;
  const ICON = 'home';
  const markLoaded = () => document.documentElement.classList.add('ms-loaded');

  if (!document.fonts || !document.fonts.load) {
    // Browser without Font Loading API. Probe by measuring the literal
    // ligature width against a known fallback width; if it differs, the
    // font has substituted.
    setTimeout(() => {
      const probe = document.createElement('span');
      probe.textContent = ICON;
      probe.style.cssText = `position:absolute;left:-9999px;font:${TEST};white-space:nowrap`;
      document.body.appendChild(probe);
      const widthWithMs = probe.offsetWidth;
      probe.style.fontFamily = 'serif';
      const widthFallback = probe.offsetWidth;
      document.body.removeChild(probe);
      if (widthWithMs > 0 && Math.abs(widthWithMs - widthFallback) > 4) markLoaded();
    }, 600);
    return;
  }

  let attempts = 0;
  const tick = () => {
    attempts++;
    if (document.fonts.check(TEST, ICON)) {
      markLoaded();
      return;
    }
    if (attempts < 10) setTimeout(tick, 400);
    /* else: give up; .ms stays hidden, labels remain readable */
  };

  document.fonts.load(TEST, ICON).then(() => {
    // Verify the load actually delivered the font (not a transient
    // promise-resolve in headless / blocked environments).
    if (document.fonts.check(TEST, ICON)) markLoaded();
    else tick();
  }).catch(() => {
    /* swallow */
  });
  // Also poll in case the load() never resolves.
  setTimeout(tick, 400);
})();

/* Compliance-framework badges inside sector cards.
   Replaces every .sector-frameworks block (currently a dot-joined
   string like "SOC 2 · ISO 27001 · PCI DSS 4.0") with individually-
   coloured badges so the eye can scan frameworks at a glance. */
(function initFrameworkBadges() {
  const FW = {
    'SOC 2':         { slug: 'soc2',     hue: '#6366f1' },
    'ISO 27001':     { slug: 'iso27001', hue: '#34A853' },
    'ISO 27001:2022':{ slug: 'iso27001', hue: '#34A853' },
    'ISO 42001':     { slug: 'iso42001', hue: '#0F9D58' },
    'PCI DSS':       { slug: 'pcidss',   hue: '#F4B400' },
    'PCI DSS 4.0':   { slug: 'pcidss',   hue: '#F4B400' },
    'PSD2':          { slug: 'psd2',     hue: '#FF6D00' },
    'PSD3':          { slug: 'psd3',     hue: '#FF6D00' },
    'PSD2/3':        { slug: 'psd2',     hue: '#FF6D00' },
    'PSD2/PSD3':     { slug: 'psd2',     hue: '#FF6D00' },
    'DORA':          { slug: 'dora',     hue: '#1565C0' },
    'NIS2':          { slug: 'nis2',     hue: '#3F51B5' },
    'EU AI Act':     { slug: 'euaiact',  hue: '#EA4335' },
    'HIPAA':         { slug: 'hipaa',    hue: '#D81B60' },
    'GDPR':          { slug: 'gdpr',     hue: '#8E24AA' },
    'NIST 800-207':  { slug: 'nist800',  hue: '#5F6368' },
    'NIST AI RMF':   { slug: 'nistairmf', hue: '#455A64' },
    'NIST CSF':      { slug: 'nistcsf',  hue: '#37474F' },
    'FedRAMP':       { slug: 'fedramp',  hue: 'var(--color-brand-500)' },
    'MiCA':          { slug: 'mica',     hue: '#C2185B' },
    'FFIEC':         { slug: 'ffiec',    hue: '#0277BD' },
    'RBI':           { slug: 'rbi',      hue: '#009688' },
    'MAS':           { slug: 'mas',      hue: '#6750A4' },
    'CRR3':          { slug: 'crr3',     hue: '#00838F' },
    'IEC 62443':     { slug: 'iec62443', hue: '#6D4C41' },
    'FAA':           { slug: 'faa',      hue: '#1565C0' },
    'EASA':          { slug: 'easa',     hue: '#3949AB' },
    'ICAO':          { slug: 'icao',     hue: 'var(--color-info-500)' },
    'IATA':          { slug: 'iata',     hue: '#0288D1' },
    'IMO':           { slug: 'imo',      hue: '#00838F' },
    'IFRS':          { slug: 'ifrs',     hue: '#5D4037' },
    '42 CFR Part 2': { slug: 'cfr42',    hue: '#AD1457' },
  };
  // Selectors that should render their text content as framework badges.
  // Anywhere a card lists compliance frameworks separated by ' · ' / ' | '
  // / ' / ' / commas, this tagger transforms the inline string into
  // individually-coloured chips.
  // Step 1 — colour the leading <strong> of each <li> in .cf-grid-list
  // so the "horizontal frameworks" list reads as per-framework badges
  // without rebuilding the markup.
  for (const li of document.querySelectorAll('.cf-grid-list li')) {
    const strong = li.querySelector(':scope > strong');
    if (!strong || strong.dataset.fwkBadged) continue;
    const meta = FW[strong.textContent.trim()];
    if (!meta) continue;
    strong.dataset.fwkBadged = '1';
    strong.style.background    = `color-mix(in srgb, ${meta.hue} 14%, transparent)`;
    strong.style.borderColor   = `color-mix(in srgb, ${meta.hue} 32%, transparent)`;
    strong.style.color         = meta.hue;
  }

  // Step 1b — colour every [data-fwk] chip on frameworks.html (and
  // anywhere else) using the same hue map. Looks up by content text
  // first, then falls back to the data-fwk slug.
  const SLUG_TO_HUE = Object.fromEntries(Object.values(FW).map(m => [m.slug, m.hue]));
  for (const el of document.querySelectorAll('[data-fwk]')) {
    if (el.dataset.fwkColoured || el.classList.contains('fwk-badge') === false && el.classList.contains('fwk-card') === false) {
      // We only style fwk-badge chips here; fwk-cards just get a tinted left rail
    }
    if (el.dataset.fwkColoured) continue;
    if (!el.classList.contains('fwk-badge')) continue;
    const slug = el.dataset.fwk;
    const hue  = SLUG_TO_HUE[slug] || FW[el.textContent.trim()]?.hue || '#5F6368';
    el.dataset.fwkColoured = '1';
    el.style.background    = `color-mix(in srgb, ${hue} 14%, transparent)`;
    el.style.borderColor   = `color-mix(in srgb, ${hue} 32%, transparent)`;
    el.style.color         = hue;
    el.style.border        = el.style.border || '1px solid currentColor';
  }
  // Tint .fwk-card left border by its data-fwk slug
  for (const card of document.querySelectorAll('.fwk-card[data-fwk]')) {
    const slug = card.dataset.fwk;
    const hue  = SLUG_TO_HUE[slug] || '#5F6368';
    card.style.borderLeft = `4px solid ${hue}`;
  }

  // Step 2 — replace dot-joined framework strings with split badges
  const SELECTORS = [
    '.sector-frameworks',
    '.compliance-list',
    '.fwk-list',
    '[data-fwk-list]',
  ];
  const blocks = document.querySelectorAll(SELECTORS.join(','));
  if (!blocks.length) return;
  for (const el of blocks) {
    if (el.dataset.fwkBuilt) continue;
    const text = (el.textContent || '').trim();
    if (!text) continue;
    // Split on the most common separators used across the site
    const parts = text
      .split(/\s*[·|]\s*|(?:\s*,\s*)/)
      .map(s => s.trim())
      .filter(Boolean);
    if (parts.length < 1) continue;
    el.innerHTML = '';
    el.dataset.fwkBuilt = '1';
    el.classList.add('sector-frameworks-badged');
    for (const p of parts) {
      const meta = FW[p] || { slug: 'misc', hue: '#5F6368' };
      const span = document.createElement('span');
      span.className = 'fwk-badge';
      span.dataset.fwk = meta.slug;
      span.style.setProperty('--fwk', meta.hue);
      span.textContent = p;
      el.appendChild(span);
    }
  }
})();

/* Whitepaper section icons + per-section pager + reading progress.
   Prefixes each <h2 id> in .wp-article with a coloured Material
   icon based on the section id. Builds a 'previous / next' pager
   at the end of the article so users don't have to scroll back
   to the TOC. Also injects a small floating progress indicator
   showing 'N / total' as the user scrolls. */
(function initWhitepaperChrome() {
  const article = document.querySelector('.wp-article');
  if (!article) return;
  const ICON_FOR = {
    abstract:     ['description',         'var(--color-brand-500)'],
    problem:      ['report_problem',      '#EA4335'],
    prior:        ['compare_arrows',      '#5F6368'],
    design:       ['architecture',        '#6366f1'],
    model:        ['hub',                 '#8E24AA'],
    architecture: ['account_tree',        '#00838F'],
    contract:     ['handshake',           '#3F51B5'],
    runtime:      ['settings_input_component', '#009688'],
    profiles:     ['stacked_bar_chart',   '#F57C00'],
    sectors:      ['domain',              '#5F6368'],
    compliance:   ['rule',                '#6366f1'],
    conformance:  ['fact_check',          'var(--color-brand-500)'],
    addenda:      ['playlist_add_check',  '#8E24AA'],
    security:     ['lock',                '#EA4335'],
    governance:   ['gavel',               '#3F51B5'],
    roadmap:      ['route',               '#F57C00'],
    references:   ['format_quote',        '#5F6368'],
  };
  const sections = Array.from(article.querySelectorAll('h2[id]'));
  if (!sections.length) return;

  // 1. Section icons
  for (const h of sections) {
    const id = h.id.replace(/-.*$/, '');
    const meta = ICON_FOR[h.id] || ICON_FOR[id];
    if (!meta) continue;
    const [name, colour] = meta;
    if (h.querySelector('.wp-h2-icon')) continue;
    const span = document.createElement('span');
    span.className = 'ms wp-h2-icon';
    span.setAttribute('aria-hidden', 'true');
    span.style.color = colour;
    span.textContent = name;
    h.prepend(span);
    h.dataset.section = h.id;
    h.style.setProperty('--wp-h2-c', colour);
  }

  // 2. Per-section pager just before .wp-cite
  const cite = article.querySelector('.wp-cite');
  const pager = document.createElement('nav');
  pager.className = 'wp-pager';
  pager.setAttribute('aria-label', 'Whitepaper section navigation');
  const list = document.createElement('ol');
  list.className = 'wp-pager-list';
  sections.forEach((h, i) => {
    const li = document.createElement('li');
    const a  = document.createElement('a');
    a.href = '#' + h.id;
    const c = ICON_FOR[h.id] ? ICON_FOR[h.id][1] : (ICON_FOR[h.id.replace(/-.*$/, '')] || ['', '#5F6368'])[1];
    a.style.setProperty('--wp-h2-c', c);
    a.innerHTML = `<span class="wp-pager-num">${String(i + 1).padStart(2, '0')}</span><span class="wp-pager-t">${h.textContent.replace(/^[^A-Za-z0-9]+/, '').replace(/^[a-z_]+\s*/, '')}</span>`;
    li.appendChild(a);
    list.appendChild(li);
  });
  pager.appendChild(list);
  if (cite) cite.parentNode.insertBefore(pager, cite);
  else article.appendChild(pager);

  // 3. Floating section indicator
  const indicator = document.createElement('div');
  indicator.className = 'wp-section-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  indicator.innerHTML = `<span class="wp-section-indicator-num"></span><span class="wp-section-indicator-t"></span>`;
  document.body.appendChild(indicator);
  const numEl = indicator.querySelector('.wp-section-indicator-num');
  const tEl   = indicator.querySelector('.wp-section-indicator-t');
  function update() {
    const y = window.scrollY + 120;
    let active = sections[0];
    let activeIdx = 0;
    for (let i = 0; i < sections.length; i++) {
      if (sections[i].offsetTop <= y) { active = sections[i]; activeIdx = i; }
      else break;
    }
    numEl.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(sections.length).padStart(2, '0')}`;
    tEl.textContent = active.textContent.replace(/^[^A-Za-z0-9]+/, '');
    const pct = Math.max(0, Math.min(1, (window.scrollY) / (document.documentElement.scrollHeight - window.innerHeight)));
    indicator.style.setProperty('--wp-progress', String(pct));
    indicator.classList.toggle('is-visible', window.scrollY > 200);
  }
  let raf = 0;
  window.addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; update(); });
  }, { passive: true });
  update();
})();

/* Readiness self-test scorer.
   Scores the 12 yes/no/partial answers (0/5/10 each) into a 0–100
   band, summarises by dimension, and lists prioritised gaps with
   the named KYE Protocol™ profile that closes each. Runs entirely
   in the browser — no submission. */
(function initReadiness() {
  const form = document.querySelector('[data-rd-form]');
  if (!form) return;
  const result = document.getElementById('rd-result');
  const scoreEl = result.querySelector('[data-rd-score]');
  const bandEl  = result.querySelector('[data-rd-band]');
  const summary = result.querySelector('[data-rd-summary]');
  const gapsEl  = result.querySelector('[data-rd-gaps]');

  const dims = {
    identity:   { label: 'Identity',   profile: 'kye-entity-1.0',     advice: 'Issue a single durable URN per agent and bind every identifier to a public key. The KYE™ entity registry is the source of truth.' },
    delegation: { label: 'Delegation', profile: 'kye-delegation-1.0', advice: 'Build a signed delegation chain from each agent up to a human or business; enforce attenuation so children cannot exceed parents.' },
    capability: { label: 'Capability', profile: 'pep', advice: 'Make every tool / MCP / function a first-class capability with parameter-level scope. No implicit "the API key works" authority.' },
    decision:   { label: 'Decision',   profile: 'kye-runtime-1.0',    advice: 'Every authorize call returns an explainable, signed decision (Decision Map™) replayable from public keys alone.' },
    audit:      { label: 'Audit',      profile: 'kye-audit-1.0',      advice: 'Append-only, hash-linked audit chain; ship evidence packs in OSCAL or KYE™ structured form so auditors can map directly to framework controls.' },
    recovery:   { label: 'Recovery',   profile: 'evidence-replay',   advice: 'Quarantine + cascade revoke in <1s; break-glass as a signed contract (request → decision → proof), not an admin button.' },
  };

  function band(score) {
    if (score >= 85) return { tag: 'A', cls: 'rd-band-a', text: 'Audit-ready — Authority Finality™ posture is mature.' };
    if (score >= 65) return { tag: 'B', cls: 'rd-band-b', text: 'Solid foundations — close the targeted gaps below to reach audit-ready.' };
    if (score >= 40) return { tag: 'C', cls: 'rd-band-c', text: 'Partial coverage — significant gaps remain. Pick one dimension and harden it first.' };
    return                { tag: 'D', cls: 'rd-band-d', text: 'Authority Finality™ is not yet in place. Start with identity + delegation; the other dimensions depend on them.' };
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form);
    let total = 0, max = 0;
    const byDim = {};
    Object.keys(dims).forEach(d => { byDim[d] = { score: 0, max: 0, gaps: [] }; });

    for (const q of form.querySelectorAll('.rd-q')) {
      const dim = q.dataset.rdDim;
      const radio = q.querySelector('input[type=radio]:checked');
      if (!radio) continue;
      const v = parseInt(radio.value, 10);
      total += v; max += 10;
      byDim[dim].score += v;
      byDim[dim].max   += 10;
      if (v < 10) {
        byDim[dim].gaps.push({
          q: q.querySelector('.rd-h').textContent.trim(),
          partial: v === 5,
        });
      }
    }
    const score = Math.round((total / max) * 100);
    const b = band(score);
    scoreEl.textContent = score;
    bandEl.textContent = b.tag;
    bandEl.className = 'rd-band ' + b.cls;
    summary.textContent = b.text;

    // Build gap list, sorted by dimension score ascending (worst first).
    const ordered = Object.entries(byDim)
      .filter(([, v]) => v.gaps.length)
      .sort((a, b) => (a[1].score / a[1].max) - (b[1].score / b[1].max));

    gapsEl.innerHTML = '';
    if (!ordered.length) {
      const li = document.createElement('li');
      li.className = 'rd-gap rd-gap-clean';
      li.innerHTML = '<strong>No gaps detected.</strong> Authority Finality™ posture is mature on every dimension. Verify by replaying a recent decision against your public keys and shipping the evidence pack.';
      gapsEl.appendChild(li);
    } else {
      for (const [d, v] of ordered) {
        const li = document.createElement('li');
        li.className = 'rd-gap';
        const pct = Math.round((v.score / v.max) * 100);
        const items = v.gaps.map(g => `<li>${g.q}${g.partial ? ' <em class="rd-tag-partial">(partial)</em>' : ''}</li>`).join('');
        li.innerHTML = `
          <header class="rd-gap-h">
            <span class="rd-gap-dim">${dims[d].label}</span>
            <span class="rd-gap-pct">${pct}%</span>
          </header>
          <p class="rd-gap-advice">${dims[d].advice}</p>
          <p class="rd-gap-profile">Closing profile: <code data-code="profile">${dims[d].profile}</code></p>
          <ul class="rd-gap-items">${items}</ul>
        `;
        gapsEl.appendChild(li);
      }
    }
    result.hidden = false;
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  form.addEventListener('reset', () => {
    result.hidden = true;
  });
})();

/* Use-case trace animation. Each .uc-card has a 6-step .uc-trace
   (Entity → Delegation → Capability → Decision → Audit → Recovery).
   We inject a "▶ Play trace" button at the top of every .uc-trace and
   sequentially light up each .uc-step with a 900ms stagger, then pulse
   the .uc-outcome at the end. Click again to reset. Uses prefers-
   reduced-motion to skip the stagger when set. */
(function initUseCaseTraceAnimation() {
  const cards = document.querySelectorAll('.uc-card');
  if (!cards.length) return;
  const reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  cards.forEach(card => {
    const trace = card.querySelector('.uc-trace');
    if (!trace) return;
    const steps = Array.from(trace.querySelectorAll('li'));
    if (!steps.length) return;
    const outcome = card.querySelector('.uc-outcome');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'uc-play';
    btn.innerHTML = '<span class="ms" aria-hidden="true">play_arrow</span><span class="uc-play-l">Play trace</span>';
    btn.setAttribute('aria-label', 'Animate the 6-step trace for this use case');
    trace.insertBefore(btn, trace.firstChild);

    let timers = [];
    let playing = false;

    function reset() {
      timers.forEach(t => clearTimeout(t));
      timers = [];
      steps.forEach(s => s.classList.remove('is-on', 'is-done'));
      outcome && outcome.classList.remove('is-done');
      card.classList.remove('uc-playing');
      btn.querySelector('.uc-play-l').textContent = 'Play trace';
      btn.querySelector('.ms').textContent = 'play_arrow';
      playing = false;
    }

    function play() {
      reset();
      playing = true;
      card.classList.add('uc-playing');
      btn.querySelector('.uc-play-l').textContent = 'Reset';
      btn.querySelector('.ms').textContent = 'replay';
      const stagger = reduced ? 0 : 900;
      steps.forEach((s, i) => {
        timers.push(setTimeout(() => {
          s.classList.add('is-on');
        }, i * stagger));
        timers.push(setTimeout(() => {
          s.classList.add('is-done');
        }, i * stagger + (reduced ? 0 : 700)));
      });
      timers.push(setTimeout(() => {
        if (outcome) outcome.classList.add('is-done');
      }, steps.length * stagger + (reduced ? 0 : 200)));
    }

    btn.addEventListener('click', () => {
      if (playing) reset();
      else play();
    });
  });
})();

/* Open-banking / agent-purchasing flow animation. Both pages render
   numbered steps as <ol class="ob-flow"><li><span class="ob-step">N.</span>
   …</li></ol>. We inject a "▶ Play flow" button immediately before each
   .ob-flow and sequentially light up each <li> with a 900ms stagger.
   Click again to reset. Honors prefers-reduced-motion. */
(function initObFlowAnimation() {
  const flows = document.querySelectorAll('.ob-flow');
  if (!flows.length) return;
  const reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  flows.forEach(flow => {
    const steps = Array.from(flow.querySelectorAll(':scope > li'));
    if (!steps.length) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ob-play';
    btn.innerHTML = '<span class="ms" aria-hidden="true">play_arrow</span><span class="ob-play-l">Play flow</span>';
    btn.setAttribute('aria-label', 'Animate the flow step-by-step');
    flow.parentNode.insertBefore(btn, flow);

    let timers = [];
    let playing = false;

    function reset() {
      timers.forEach(t => clearTimeout(t));
      timers = [];
      steps.forEach(s => s.classList.remove('is-on', 'is-done'));
      flow.classList.remove('is-playing');
      btn.querySelector('.ob-play-l').textContent = 'Play flow';
      btn.querySelector('.ms').textContent = 'play_arrow';
      playing = false;
    }

    function play() {
      reset();
      playing = true;
      flow.classList.add('is-playing');
      btn.querySelector('.ob-play-l').textContent = 'Reset';
      btn.querySelector('.ms').textContent = 'replay';
      const stagger = reduced ? 0 : 900;
      steps.forEach((s, i) => {
        timers.push(setTimeout(() => s.classList.add('is-on'),    i * stagger));
        timers.push(setTimeout(() => s.classList.add('is-done'),  i * stagger + (reduced ? 0 : 700)));
      });
    }

    btn.addEventListener('click', () => {
      if (playing) reset(); else play();
    });
  });
})();

/* Authority Finality before→after diagram interactivity.
   Each AFTER dim card carries data-af-dim="<slug>". The matching
   BEFORE pain carries data-af-pain="<slug>". Click / Enter / Space
   on a dim toggles the cross-highlight; clicking again clears it.
   No-op when the section isn't on the page (other pages reuse the
   same main.js bundle). */
(function initAuthorityFinalityDiagram() {
  const diagram = document.querySelector('.af-diagram[data-af-interactive]');
  if (!diagram) return;
  const dims  = diagram.querySelectorAll('[data-af-dim]');
  const pains = diagram.querySelectorAll('[data-af-pain]');
  if (!dims.length || !pains.length) return;
  function clear() {
    diagram.classList.remove('has-selection');
    dims.forEach(d => { d.classList.remove('is-active'); d.setAttribute('aria-pressed', 'false'); });
    pains.forEach(p => p.classList.remove('is-paired'));
  }
  function select(slug) {
    diagram.classList.add('has-selection');
    dims.forEach(d => {
      const on = d.dataset.afDim === slug;
      d.classList.toggle('is-active', on);
      d.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    pains.forEach(p => p.classList.toggle('is-paired', p.dataset.afPain === slug));
  }
  dims.forEach(d => {
    d.addEventListener('click', () => {
      const slug = d.dataset.afDim;
      if (d.classList.contains('is-active')) clear();
      else select(slug);
    });
    d.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        d.click();
      } else if (e.key === 'Escape') {
        clear();
        d.blur();
      }
    });
  });
})();

/* Whitepaper / legal code-snippet colour tagger.
   Walks every <code> inside .wp-article and assigns a data-code
   attribute based on the snippet's content. CSS handles the
   actual colour (see §FINAL-26). */
(function initCodeSnippetColours() {
  // Tag every <code> on every page with a data-code category so the
  // CSS in §FINAL-26/31/32 can colour it. Order matters — earlier
  // patterns win. The final fallback ('misc') catches anything else
  // so no <code> ever renders in the default grey-on-grey.
  const codes = document.querySelectorAll('code');
  if (!codes.length) return;
  for (const el of codes) {
    if (el.dataset.code) continue;
    const t = (el.textContent || '').trim();
    if (!t) continue;

    // High-priority semantic categories
    if      (/^(GET|POST|PUT|PATCH|DELETE)\s+\//.test(t))                                el.dataset.code = 'endpoint';
    else if (/^allow(_with_constraints)?$/.test(t))                                      el.dataset.code = 'allow';
    else if (/^(deny|quarantine)$/.test(t))                                              el.dataset.code = 'deny';
    else if (/^require_(approval|step_up|human_review|recovery)$/.test(t))               el.dataset.code = 'condition';

    // KYE typed records, including PascalCase short names with no KYE prefix
    else if (/^KYE[A-Z]/.test(t))                                                        el.dataset.code = 'type';
    else if (/^[A-Z][a-zA-Z0-9]+$/.test(t) && /[a-z][A-Z]/.test(t))                      el.dataset.code = 'type';

    // Profile / schema versions: kye.x.y.v1
    else if (/^kye\.[a-z0-9_]+\.v[0-9]/.test(t))                                         el.dataset.code = 'profile';

    // URNs: kye:class:td:sub:local
    else if (/^kye:[a-z0-9_-]+:/.test(t))                                                el.dataset.code = 'urn';

    // npm packages: @scope/name
    else if (/^@[a-z0-9_-]+\/[a-z0-9_-]+$/.test(t))                                      el.dataset.code = 'package';

    // HTTP headers: capitalised words with hyphens (Accept-Version, Idempotency-Key, X-Break-Glass-...)
    else if (/^[A-Z][a-zA-Z0-9]*(-[A-Z][a-zA-Z0-9]*)+$/.test(t))                         el.dataset.code = 'header';

    // File paths and well-known URLs
    else if (/^\//.test(t) || /\//.test(t) && /\.(md|json|yaml|yml|js|ts|py|go|sql)$/.test(t))
                                                                                          el.dataset.code = 'path';
    else if (/^(private|public|src|scripts|node_modules|schemas)\//.test(t))             el.dataset.code = 'path';
    else if (/\.[a-z0-9_-]+\.(dev|com|io|org)(\/|$)/.test(t))                            el.dataset.code = 'path';

    // Filenames ending with .md / .json (without leading dir)
    else if (/^[a-z0-9_-]+\.(md|json|yaml|yml)$/.test(t))                                el.dataset.code = 'path';

    // Generic snake_case identifiers (state names, field names)
    else if (/^[a-z][a-z0-9_]*$/.test(t) && t.includes('_'))                             el.dataset.code = 'field';

    // Single-word lowercase identifiers (labels, lineage, ownership)
    else if (/^[a-z][a-z0-9]*$/.test(t))                                                 el.dataset.code = 'field';

    // Anything else → misc (still coloured, no longer grey)
    else                                                                                  el.dataset.code = 'misc';
  }
})();

/* Contact modal — Talk to us / Drop us a line.
   All submissions open a mailto: to [email protected] with the
   form fields prefilled in the body. No backend, no third party. */
(function initContactModal() {
  const triggers = document.querySelectorAll('[data-contact-trigger]');
  if (!triggers.length) return;

  const CONTACT_EMAIL = '[email protected]';
  let backdrop = document.getElementById('kye-contact-modal');

  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'kye-contact-modal';
    backdrop.className = 'kye-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'kye-contact-title');
    backdrop.innerHTML = `
      <div class="kye-modal">
        <button type="button" class="kye-modal-close" aria-label="Close" data-modal-close>&times;</button>
        <h3 id="kye-contact-title">Talk to us</h3>
        <p class="kye-modal-sub">Send a note straight to the maintainers. Submitting opens your mail client &mdash; nothing leaves your machine until you press <em>send</em>.</p>
        <form data-contact-form novalidate>
          <!-- Honeypot field — hidden from real users via CSS .kye-hp,
               but visible to bots which fill it. Server drops any
               submission where this is non-empty. -->
          <div class="kye-hp" aria-hidden="true">
            <label>Leave this empty: <input type="text" name="website" autocomplete="off" tabindex="-1" /></label>
          </div>
          <div class="kye-modal-grid">
            <div>
              <label for="kye-contact-name">Name <span class="kye-req" aria-label="required">*</span></label>
              <input type="text" id="kye-contact-name" name="name" autocomplete="name" required />
            </div>
            <div>
              <label for="kye-contact-email">Email <span class="kye-req" aria-label="required">*</span></label>
              <input type="email" id="kye-contact-email" name="email" autocomplete="email" required />
            </div>
            <div>
              <label for="kye-contact-org">Company <span class="kye-req" aria-label="required">*</span></label>
              <input type="text" id="kye-contact-org" name="organisation" autocomplete="organization" required />
            </div>
            <div>
              <label for="kye-contact-phone">Contact number <span class="kye-req" aria-label="required">*</span></label>
              <input type="tel" id="kye-contact-phone" name="phone" autocomplete="tel" inputmode="tel" required />
            </div>
            <div>
              <label for="kye-contact-position">Your role <span class="kye-req" aria-label="required">*</span></label>
              <select id="kye-contact-position" name="position" required>
                <option value="" disabled selected>Select your role&hellip;</option>
                <option value="board">Board / executive</option>
                <option value="cio">CIO / CTO</option>
                <option value="ciso">CISO / security lead</option>
                <option value="risk">Risk officer</option>
                <option value="compliance">Compliance / GRC</option>
                <option value="legal">Legal / general counsel</option>
                <option value="audit">Internal audit</option>
                <option value="regulator">Regulator / supervisor</option>
                <option value="architect">Architect / staff engineer</option>
                <option value="engineer">Engineer / developer</option>
                <option value="product">Product manager</option>
                <option value="procurement">Procurement / vendor management</option>
                <option value="founder">Founder / CEO</option>
                <option value="researcher">Researcher / academic</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label for="kye-contact-topic">Topic <span class="kye-req" aria-label="required">*</span></label>
              <select id="kye-contact-topic" name="topic" required>
                <option value="general">General enquiry</option>
                <option value="adoption">Adoption &mdash; integrating KYE Protocol&#8482;</option>
                <option value="sales">Speak to sales &mdash; KYE Cloud Gateway&#8482; / pricing</option>
                <option value="conformance">Conformance &amp; certification</option>
                <option value="partnership">Partnership / pilot</option>
                <option value="training">Training partner enquiry</option>
                <option value="trademark">Trademark policy</option>
                <option value="patent">Patent licensing</option>
                <option value="security">Security advisory</option>
              </select>
            </div>
          </div>
          <label for="kye-contact-message">Message <span class="kye-req" aria-label="required">*</span></label>
          <textarea id="kye-contact-message" name="message" required></textarea>
          <p class="kye-modal-note"><span class="kye-req">*</span> All marked fields are required.</p>
          <label class="kye-modal-accept" for="kye-contact-accept">
            <input type="checkbox" id="kye-contact-accept" name="accept" required />
            <span>I have read and accept the <a href="legal.html#terms" target="_blank" rel="noopener">terms &amp; conditions</a> and <a href="legal.html#privacy" target="_blank" rel="noopener">privacy policy</a>, and I confirm the information above is accurate.</span>
          </label>
          <div class="kye-modal-actions">
            <button type="button" class="btn btn-ghost" data-modal-close>Cancel</button>
            <button type="submit" class="btn btn-primary" data-submit disabled>Send via email</button>
          </div>
          <p class="kye-modal-meta">Your mail client will open with a pre-filled message to <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>. Nothing leaves your device until you press <em>Send</em>.</p>
        </form>
      </div>
    `;
    document.body.appendChild(backdrop);
  }

  function open() {
    backdrop.classList.add('is-open');
    const first = backdrop.querySelector('input, textarea, select');
    if (first) first.focus();
  }
  function close() {
    backdrop.classList.remove('is-open');
  }

  // Track SKU-tier context — set when an SKU CTA opens the modal; cleared on submit.
  // When set, the modal submits to /api/engage-access (SKU pipeline)
  // instead of /api/contact (general enquiry). Universal pattern §27 §4.
  let accessTier = null;

  triggers.forEach(t => t.addEventListener('click', e => {
    e.preventDefault();
    // Honour data-prefill-* attributes on the trigger so per-page CTAs
    // (e.g. SKU "Request access" buttons on governed-ui/pricing) can
    // pre-set the topic + a tier marker in the message body. Constitution
    // §0 — one modal, parameterised, no parallel forms.
    const topic = t.getAttribute('data-prefill-topic');
    const tier  = t.getAttribute('data-prefill-tier');
    accessTier = tier || null;
    if (topic) {
      const topicSel = backdrop.querySelector('select[name="topic"]');
      if (topicSel && [...topicSel.options].some(o => o.value === topic)) {
        topicSel.value = topic;
      }
    }
    if (tier) {
      const msg = backdrop.querySelector('textarea[name="message"]');
      if (msg && !msg.value.includes('Tier:')) {
        const prefix = `Tier: ${tier.toUpperCase()}\nSKU: KYE-GUI-${tier.toUpperCase()}-001\n\nScope (please describe):\n  • Agent classes:\n  • Protected systems:\n  • Business units:\n  • Regulatory exposure:\n  • Deployment topology:\n\n`;
        msg.value = prefix + (msg.value || '');
      }
    }
    open();
  }));

  backdrop.addEventListener('click', e => {
    if (e.target === backdrop) close();
    if (e.target.matches('[data-modal-close]')) close();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && backdrop.classList.contains('is-open')) close();
  });

  const form = backdrop.querySelector('[data-contact-form]');
  const acceptBox = form.querySelector('#kye-contact-accept');
  const submitBtn = form.querySelector('[data-submit]');
  acceptBox.addEventListener('change', () => {
    submitBtn.disabled = !acceptBox.checked;
  });

  // Submit: POST to /api/contact (Cloudflare Pages Function → configured
  // mail provider → info@kyeprotocol.com). On success show inline thank-you. On failure
  // (no API key configured / server 5xx / network), fall back to
  // mailto: so submissions are never silently dropped.
  // Parse the SKU "Scope (please describe):" checklist out of the
  // message textarea. The prefill template adds `  • Agent classes: …`
  // bullet rows; the user fills in the value after the colon. Returns
  // an object with one key per scope dimension.
  function parseScopeFromMessage(message) {
    const out = {};
    const keys = {
      'agent classes': 'agent_classes',
      'protected systems': 'protected_systems',
      'business units': 'business_units',
      'regulatory exposure': 'regulatory_exposure',
      'deployment topology': 'deployment_topology',
    };
    for (const line of String(message || '').split('\n')) {
      const m = /^\s*[•\-*]\s*([^:]+):\s*(.*)$/.exec(line);
      if (!m) continue;
      const k = m[1].trim().toLowerCase();
      if (keys[k]) out[keys[k]] = m[2].trim();
    }
    return out;
  }

  function buildMailto(payload, acceptedAt) {
    const subject = `[KYE Protocol] ${payload.topic} — ${payload.name || 'enquiry'}`;
    const body = [
      `From: ${payload.name} <${payload.email}>`,
      `Company: ${payload.organisation}`,
      `Phone:   ${payload.phone}`,
      `Role:    ${payload.position}`,
      `Topic:   ${payload.topic}`,
      '',
      payload.message,
      '',
      '---',
      `Accepted: terms & conditions + privacy policy at ${acceptedAt}`,
      '— Sent via the KYE Protocol™ contact form'
    ].join('\n');
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function showInlineStatus(message, level) {
    let s = form.querySelector('[data-contact-status]');
    if (!s) {
      s = document.createElement('p');
      s.setAttribute('data-contact-status', '');
      s.className = 'kye-modal-status';
      form.querySelector('.kye-modal-actions').after(s);
    }
    s.dataset.level = level;
    s.textContent = message;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!acceptBox.checked) return;
    const fd = new FormData(form);
    const payload = {
      name: (fd.get('name') || '').toString().trim(),
      email: (fd.get('email') || '').toString().trim(),
      organisation: (fd.get('organisation') || '').toString().trim(),
      phone: (fd.get('phone') || '').toString().trim(),
      position: (fd.get('position') || '').toString().trim(),
      topic: (fd.get('topic') || 'general').toString(),
      message: (fd.get('message') || '').toString().trim(),
      website: (fd.get('website') || '').toString(), // honeypot
      accept: acceptBox.checked,
    };
    const acceptedAt = new Date().toISOString();

    submitBtn.disabled = true;
    showInlineStatus('Sending…', 'pending');

    try {
      // Universal endpoint routing — SKU access requests go to
      // /api/engage-access (full pipeline: D1 + audit emit + admin email
      // with embedded action buttons + auto-reply). Everything else
      // goes to /api/contact. Switched by the accessTier flag set when
      // an SKU CTA opened the modal.
      const endpoint = accessTier ? '/api/engage-access' : '/api/contact';
      // Parse the SKU scope-prefix back into structured fields so the
      // engagement API can persist them on dedicated columns.
      const scope = accessTier ? parseScopeFromMessage(payload.message) : {};
      const apiPayload = accessTier
        ? {
            tier: accessTier,
            name: payload.name,
            email: payload.email,
            organisation: payload.organisation,
            phone: payload.phone,
            role: payload.position,
            message: payload.message,
            agent_classes: scope.agent_classes,
            protected_systems: scope.protected_systems,
            business_units: scope.business_units,
            regulatory_exposure: scope.regulatory_exposure,
            deployment_topology: scope.deployment_topology,
            website: payload.website,
            consent_accepted: !!acceptBox.checked,
            accepted_at: acceptedAt,
          }
        : { ...payload, accepted_at: acceptedAt };
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(apiPayload),
      });
      const data = await r.json().catch(() => ({}));

      if (r.ok && data.ok) {
        showInlineStatus('Thanks — your message has reached the maintainers. We reply within two business days.', 'success');
        form.reset();
        submitBtn.disabled = true;
        setTimeout(close, 2500);
        return;
      }

      // Server signalled fallback (no API key configured / send failure).
      if (data.fallback === 'mailto') {
        showInlineStatus('Opening your email client as a fallback…', 'fallback');
        window.location.href = buildMailto(payload, acceptedAt);
        setTimeout(close, 600);
        return;
      }

      // Generic server error
      if (data.error === 'rate_limited') {
        showInlineStatus(`Too many submissions. Try again in ${data.retry_after_seconds || 60}s.`, 'error');
      } else {
        showInlineStatus(`Could not send (${data.error || r.status}). Opening your email client as a fallback…`, 'error');
        window.location.href = buildMailto(payload, acceptedAt);
        setTimeout(close, 800);
      }
      submitBtn.disabled = false;
    } catch (err) {
      // Network failure — fall back to mailto so nothing is dropped.
      showInlineStatus('Network error. Opening your email client as a fallback…', 'fallback');
      window.location.href = buildMailto(payload, acceptedAt);
      setTimeout(close, 800);
      submitBtn.disabled = false;
    }
  });
})();

/* Persona tabs (buyers.html) — supports deep-link via #persona-<id> */
(function () {
  const tabs = document.querySelectorAll('[data-persona-tab]');
  if (!tabs.length) return;
  function activate(pid, opts) {
    let activeBtn = null;
    document.querySelectorAll('.persona-tab').forEach(t => {
      const sel = t.dataset.personaTab === pid;
      t.setAttribute('aria-selected', sel ? 'true' : 'false');
      if (sel) activeBtn = t;
    });
    document.querySelectorAll('.persona-panel').forEach(p => {
      if (p.id === 'persona-' + pid) p.setAttribute('data-active', '');
      else p.removeAttribute('data-active');
    });
    history.replaceState(null, '', '#persona-' + pid);
    // Always bring the active tab into view (matters on mobile where the
    // tab strip is a horizontal-scroll row).
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
    if (opts && opts.scrollSection) {
      const strip = document.querySelector('.persona-tabs');
      if (strip) strip.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  tabs.forEach(t => t.addEventListener('click', () => activate(t.dataset.personaTab)));
  const hash = (location.hash || '').replace(/^#persona-/, '');
  if (hash && document.getElementById('persona-' + hash)) activate(hash, { scrollSection: true });
})();


// Homepage "home-fold" disclosure — auto-open if an anchor inside it
// is targeted (so `#why-kye` deep links still work after the section
// landed inside a collapsed <details>). Re-checks on hashchange so
// in-page anchor links also expand the fold.
(function() {
  function openFoldsContainingHash() {
    const h = (location.hash || "").replace(/^#/, "");
    if (!h) return;
    const target = document.getElementById(h);
    if (!target) return;
    let el = target.parentElement;
    while (el) {
      if (el.tagName === "DETAILS" && el.classList.contains("home-fold") && !el.open) {
        el.open = true;
      }
      el = el.parentElement;
    }
    // After expansion, scroll to the target so the user sees it.
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "auto", block: "start" });
    });
  }
  openFoldsContainingHash();
  window.addEventListener("hashchange", openFoldsContainingHash);
})();


// With/without toggle — `data-kye-wow` (DESIGN-SYSTEM.md §13.2).
// Replaces the retired data-kye-ba slider (16:7 aspect-ratio that
// wasted ~400px of vertical for one comparator + had pointerevent
// edge cases on touch + selection-text interference).
//
// Structure: a tablist of buttons each with [data-target=<name>],
// and panels with [data-panel=<name>]. Click flips aria-pressed +
// data-active. Keyboard ←/→ rotates focus + selection (WCAG 1.4.3 +
// ARIA Authoring Practices "tablist").
(function() {
  const all = document.querySelectorAll('[data-kye-wow]');
  if (!all.length) return;
  all.forEach(root => {
    const tabs = Array.from(root.querySelectorAll('.kye-wow-tab'));
    const panels = Array.from(root.querySelectorAll('.kye-wow-panel'));
    if (tabs.length < 2 || panels.length < 2) return;

    function activate(name) {
      tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.target === name)));
      panels.forEach(p => {
        if (p.dataset.panel === name) p.setAttribute('data-active', '');
        else p.removeAttribute('data-active');
      });
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => activate(t.dataset.target));
      t.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const next = (i + dir + tabs.length) % tabs.length;
          tabs[next].focus();
          activate(tabs[next].dataset.target);
        }
      });
    });
  });
})();

/* Nielsen heuristic #1 — Visibility of System Status (2026-05-19).
 *
 * Auto-applies `.is-loading` (spinner) + then `.is-success` / `.is-error`
 * (visual feedback) to any form's primary submit button when the form
 * is submitted. Pages that already handle their own loading state
 * (e.g. the contact modal which manages submitBtn.disabled directly)
 * remain authoritative — this handler honours the existing
 * `data-loading-managed` opt-out attribute.
 *
 * Adds focus-visible polyfill behaviour: any non-form button that's
 * marked data-async will show a brief is-loading after click. */
(function initCtaVisibilityFeedback() {
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    if (form.hasAttribute('data-loading-managed')) return;
    const btn = form.querySelector('button[type="submit"], input[type="submit"], [data-submit]');
    if (!btn) return;
    // Skip if already managing loading state
    if (btn.classList.contains('is-loading')) return;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    // Auto-clear after a safe timeout in case the network never
    // resolves — keeps the user from staring at a spinner forever.
    setTimeout(() => {
      if (btn.classList.contains('is-loading')) {
        btn.classList.remove('is-loading');
        btn.removeAttribute('aria-busy');
      }
    }, 12000);
  }, true);

  // Async buttons that don't live in a form (e.g. "Try in browser"
  // launches) — opt in via data-async-feedback.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-async-feedback]');
    if (!btn) return;
    if (btn.classList.contains('is-loading')) return;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    setTimeout(() => {
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
    }, 1500);
  });
})();
