/* KYE Protocol™ — scroll-reveal + motion primitive.
 *
 * Single canonical motion system per constitution §0 (zero competing
 * systems). Pages opt in by adding selectors that already exist in the
 * markup (.section, .cn-card, .prim-card, .biz-list li, .h-section);
 * this module observes them with an IntersectionObserver and toggles
 * a single `.kye-reveal-in` class once they enter the viewport.
 *
 * Banking-grade restraint per §0.4: 280ms duration, 50ms stagger,
 * 12px translateY rise, no parallax, no particle bg. The
 * `prefers-reduced-motion: reduce` media query in styles.css collapses
 * the keyframe to a no-op (opacity 1, translateY 0, duration 0).
 *
 * No external dependency. No GSAP, no AOS — they would be a §0
 * violation of "one motion system".
 *
 * Constitution: §0, §3, §4 (uses existing tokens only — see styles.css).
 *
 * 2026-05-28 — landing uplift wave 1.
 */

const REVEAL_SELECTORS = [
  "section.section",
  ".cn-card",
  ".prim-card",
  ".biz-list li",
  ".h-section",
  "[data-kye-reveal]",
];

// Per-page first-paint guard. Re-entry (e.g. SPA-style nav, devtools
// reload of the module) is a no-op; existing observers are reused.
let _observer = null;
let _initCount = 0;

/**
 * Initialise scroll-reveal across the page. Idempotent — safe to call
 * multiple times. Returns the observer so callers can disconnect for
 * unit tests; production code never disconnects (the observer is
 * cheap and the unobserve-on-reveal step trims it organically).
 */
export function initScrollReveal() {
  _initCount += 1;

  // Honour the user's reduced-motion preference: skip the observer
  // entirely and reveal everything immediately. The CSS @media query
  // also collapses the motion, but skipping the observer saves the
  // IntersectionObserver allocation on devices that don't want motion.
  if (typeof window === "undefined") return null;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const el of document.querySelectorAll(REVEAL_SELECTORS.join(","))) {
      el.classList.add("kye-reveal", "kye-reveal-in");
    }
    return null;
  }

  // Browsers without IntersectionObserver (very old) — reveal everything
  // immediately. This is the "fail safe to visible" rule: a broken
  // observer must never leave content invisible.
  if (typeof IntersectionObserver === "undefined") {
    for (const el of document.querySelectorAll(REVEAL_SELECTORS.join(","))) {
      el.classList.add("kye-reveal", "kye-reveal-in");
    }
    return null;
  }

  // Stagger siblings inside a common parent — only when they share the
  // same direct parent AND that parent itself isn't a section (sections
  // get their own reveal). Stagger is applied via inline
  // `transition-delay` so the CSS only carries the duration/easing.
  const groupStaggerStep = 50; // ms

  // Pre-pass: tag elements as `.kye-reveal` (sets the off state) and
  // assign per-element stagger delay. We never write `style.transition`
  // — only the `transition-delay` property — so author CSS controls
  // duration/easing in one place (styles.css §kye-reveal).
  const candidates = Array.from(document.querySelectorAll(REVEAL_SELECTORS.join(",")));
  const parentSeen = new Map();
  for (const el of candidates) {
    if (!el.classList.contains("kye-reveal")) el.classList.add("kye-reveal");
    if (el.classList.contains("kye-reveal-in")) continue; // already revealed
    const parent = el.parentElement;
    if (!parent) continue;
    const idx = parentSeen.get(parent) || 0;
    parentSeen.set(parent, idx + 1);
    // Cap stagger so a long list never delays the last item by seconds.
    const cappedIdx = Math.min(idx, 6);
    if (cappedIdx > 0) {
      el.style.transitionDelay = `${cappedIdx * groupStaggerStep}ms`;
    }
  }

  if (_observer) {
    // Re-observe any new candidates that weren't around at first init.
    for (const el of candidates) {
      if (!el.classList.contains("kye-reveal-in")) _observer.observe(el);
    }
    return _observer;
  }

  _observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      el.classList.add("kye-reveal-in");
      // Unobserve once revealed — the animation is one-shot. Cheaper
      // than letting the observer fire forever as the user scrolls.
      _observer.unobserve(el);
    }
  }, {
    // threshold 0 (reveal on first contact) + 80px bottom margin: the
    // element animates in as soon as ~80px of it has entered, so it
    // reveals as the user scrolls toward it (rather than after they've
    // stopped on it). MUST be 0, never a fraction: a fractional
    // threshold (e.g. 0.12) can never be satisfied by an element taller
    // than viewport / threshold — its max intersection ratio is
    // viewportHeight / elementHeight. A tall section (e.g. an 18-card
    // grid stacked single-column on mobile) would then stay at
    // opacity:0 forever, leaving a blank scroll region. "Fail safe to
    // visible" (see the no-IntersectionObserver branch above) requires a
    // height-independent trigger.
    threshold: 0,
    rootMargin: "0px 0px -80px 0px",
  });

  for (const el of candidates) {
    if (el.classList.contains("kye-reveal-in")) continue;
    _observer.observe(el);
  }

  // Above-the-fold elements that are already visible at first paint
  // should reveal immediately — IntersectionObserver fires async on
  // first frame, so without this the hero region briefly flashes
  // invisible. Manual first-frame sync for any candidate whose
  // bounding rect intersects the viewport already.
  if (typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(() => {
      const viewH = window.innerHeight || document.documentElement.clientHeight;
      for (const el of candidates) {
        if (el.classList.contains("kye-reveal-in")) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top < viewH * 0.95 && rect.bottom > 0) {
          el.classList.add("kye-reveal-in");
          _observer.unobserve(el);
        }
      }
    });
  }

  return _observer;
}

/**
 * initRefuseMidActionAnimation — toggles `.rma-play` on every `.rma`
 * figure once it enters the viewport. Same observer family as scroll-
 * reveal but separate, because the .rma figure has its own keyframe
 * timeline and shouldn't fire until visible. Idempotent. Above-the-
 * fold figures play immediately on first frame; deeper figures wait
 * for IntersectionObserver. prefers-reduced-motion skips entirely.
 */
let _rmaObserver = null;
export function initRefuseMidActionAnimation() {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return null;
  }
  if (typeof IntersectionObserver === "undefined") {
    for (const el of document.querySelectorAll(".rma")) el.classList.add("rma-play");
    return null;
  }
  if (_rmaObserver) {
    for (const el of document.querySelectorAll(".rma")) {
      if (!el.classList.contains("rma-play")) _rmaObserver.observe(el);
    }
    return _rmaObserver;
  }
  _rmaObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("rma-play");
      _rmaObserver.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
  for (const el of document.querySelectorAll(".rma")) _rmaObserver.observe(el);
  if (typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(() => {
      const viewH = window.innerHeight || document.documentElement.clientHeight;
      for (const el of document.querySelectorAll(".rma")) {
        if (el.classList.contains("rma-play")) continue;
        const r = el.getBoundingClientRect();
        if (r.top < viewH * 0.95 && r.bottom > 0) {
          el.classList.add("rma-play");
          _rmaObserver.unobserve(el);
        }
      }
    });
  }
  return _rmaObserver;
}

// Convenience export for diagnostics — caller can read the init count
// (used by the test:no-stubs gate's "actually wired" check + by the
// dev console).
export function _kyeMotionDiagnostics() {
  return { initCount: _initCount, observerActive: !!_observer, rmaObserverActive: !!_rmaObserver };
}
