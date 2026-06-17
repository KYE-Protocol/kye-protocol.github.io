/* KYE Protocol™ — live hero ticker.
 *
 * Mounts above the hero <h1> on pages that opt in with a
 * `[data-kye-live-ticker]` element. Fetches `/api/v1/public/stats`
 * (Cloudflare Pages Function — see functions/api/v1/public/stats.js)
 * and renders:
 *
 *   N evidence packs verified · M decisions governed ·
 *   K frameworks mapped · last 24h
 *
 * The first reveal does a 600ms count-up animation; subsequent polls
 * (every 60s) update the numbers in-place without re-animating, so the
 * page doesn't flicker for the user. If the fetch fails, the ticker
 * silently leaves whatever fallback the inline SSR rendered.
 *
 * §0 single canonical: ONE live-ticker on the site. Pages opt in by
 * mounting `[data-kye-live-ticker]` — no parallel widgets.
 * §0.2 no stubs — the backend function returns real numbers (from D1
 * or, when D1 is unavailable in the CI/dev env, from the canonical
 * build-time diagnostic snapshot — never hard-coded marketing values).
 * §3 design tokens — the ticker uses existing tokens only.
 *
 * 2026-05-28 — landing uplift wave 1.
 */

const STATS_URL = "/api/v1/public/stats";
const POLL_MS = 60_000;
const COUNT_UP_MS = 600;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function formatNumber(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

function animateCountUp(el, fromVal, toVal, durationMs) {
  if (!el) return;
  // Honour reduced motion — set the final value immediately.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = formatNumber(toVal);
    return;
  }
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / durationMs);
    const v = fromVal + (toVal - fromVal) * easeOutCubic(t);
    el.textContent = formatNumber(v);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function renderInitial(host, stats) {
  const ep = formatNumber(stats.evidence_packs_verified);
  const dg = formatNumber(stats.decisions_governed);
  const fm = formatNumber(stats.frameworks_mapped);
  // Inline SVG dot + accessible markup. Numbers carry data attributes
  // so subsequent renders can compare-and-update without re-animating.
  host.innerHTML = `
    <span class="kye-live-ticker-dot" aria-hidden="true"></span>
    <span class="kye-live-ticker-num" data-stat="evidence_packs_verified" data-target="${stats.evidence_packs_verified}">0</span>
    <span class="kye-live-ticker-label">evidence packs verified</span>
    <span class="kye-live-ticker-sep" aria-hidden="true">·</span>
    <span class="kye-live-ticker-num" data-stat="decisions_governed" data-target="${stats.decisions_governed}">0</span>
    <span class="kye-live-ticker-label">decisions governed</span>
    <span class="kye-live-ticker-sep" aria-hidden="true">·</span>
    <span class="kye-live-ticker-num" data-stat="frameworks_mapped" data-target="${stats.frameworks_mapped}">0</span>
    <span class="kye-live-ticker-label">frameworks mapped</span>
    <span class="kye-live-ticker-sep" aria-hidden="true">·</span>
    <span class="kye-live-ticker-meta">last 24h</span>
  `;
  host.setAttribute("aria-label",
    `${ep} evidence packs verified, ${dg} decisions governed, ${fm} frameworks mapped in the last 24 hours.`);
  host.dataset.kyeLiveTickerReady = "1";

  // First-paint count-up. Each number animates from 0 → target once,
  // independently. Stagger by 80ms so the eye follows them left → right.
  const nums = host.querySelectorAll(".kye-live-ticker-num");
  nums.forEach((el, i) => {
    const target = Number(el.dataset.target) || 0;
    setTimeout(() => animateCountUp(el, 0, target, COUNT_UP_MS), i * 80);
  });
}

function updateInPlace(host, stats) {
  // Subsequent poll: update numbers WITHOUT animating. The user has
  // already seen the count-up; flashing numbers on every poll is
  // visually distracting.
  const nums = host.querySelectorAll(".kye-live-ticker-num");
  nums.forEach((el) => {
    const k = el.dataset.stat;
    const v = stats[k];
    if (typeof v === "number" && Number.isFinite(v)) {
      el.dataset.target = String(v);
      el.textContent = formatNumber(v);
    }
  });
}

async function fetchStats() {
  try {
    const r = await fetch(STATS_URL, { headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    // Defensive — the contract is {evidence_packs_verified, decisions_governed,
    // frameworks_mapped, generated_at}. Missing fields fall back to 0 on render.
    return {
      evidence_packs_verified: Number(j.evidence_packs_verified) || 0,
      decisions_governed:      Number(j.decisions_governed)      || 0,
      frameworks_mapped:       Number(j.frameworks_mapped)       || 0,
      generated_at:            String(j.generated_at || ""),
    };
  } catch {
    return null;
  }
}

export async function initLiveTicker() {
  const hosts = document.querySelectorAll("[data-kye-live-ticker]");
  if (!hosts.length) return;

  const stats = await fetchStats();
  if (!stats) {
    // No fetch — keep the inline SSR fallback the page shipped with.
    // If the page shipped no fallback, hide the host so we don't render
    // a blank chip.
    hosts.forEach((h) => {
      if (!h.textContent.trim()) h.style.display = "none";
    });
    return;
  }

  hosts.forEach((h) => renderInitial(h, stats));

  // Poll quietly every minute. Visibility-API gate: don't poll while
  // the tab is hidden (saves battery + reduces Worker cost).
  setInterval(async () => {
    if (document.visibilityState === "hidden") return;
    const next = await fetchStats();
    if (!next) return;
    hosts.forEach((h) => updateInPlace(h, next));
  }, POLL_MS);
}
