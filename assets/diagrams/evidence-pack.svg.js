/* KYE Protocol™ — Evidence Pack™ animated diagram.
 *
 * CSS-driven animation (no SMIL, no JS RAF loop) — every motion is a
 * keyframe declared inline in the <style> block. The mount() function
 * injects the SVG once + restarts the animation on each call so
 * reveal-from-offscreen plays cleanly.
 *
 * Scene (≤300ms motions, 4s pause, infinite loop):
 *   1. Bytes (small chips) flow in from the left
 *   2. Envelope assembles around them
 *   3. Wax seal lands centred
 *   4. Ed25519 signature line draws underneath
 *   5. Checkmark appears
 *
 * Uses --accent / --surface-* tokens via inherited currentColor where
 * possible; explicit fill values fall back to safe defaults for the
 * embed contexts where the host has no token set.
 *
 * §0 single canonical: every "evidence pack" diagram on the site uses
 * THIS module. Do not author a parallel one.
 */

const SVG_HTML = `
<svg viewBox="0 0 320 200" role="img" aria-labelledby="ep-svg-title ep-svg-desc"
     xmlns="http://www.w3.org/2000/svg" class="kye-diagram kye-diagram-evidence">
  <title id="ep-svg-title">Evidence Pack™ — assembly animation</title>
  <desc id="ep-svg-desc">Bytes flow into an envelope, a wax seal lands, an Ed25519 signature draws underneath, and a verification checkmark appears.</desc>
  <defs>
    <linearGradient id="ep-env-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="var(--accent, #6366f1)" stop-opacity="0.10"/>
      <stop offset="1" stop-color="var(--accent, #6366f1)" stop-opacity="0.03"/>
    </linearGradient>
  </defs>

  <!-- Byte chips flowing in -->
  <g class="ep-bytes">
    <rect class="ep-byte ep-byte-1" x="18" y="44" width="20" height="10" rx="2" fill="var(--accent, #6366f1)" opacity="0.55"/>
    <rect class="ep-byte ep-byte-2" x="18" y="64" width="28" height="10" rx="2" fill="var(--accent, #6366f1)" opacity="0.55"/>
    <rect class="ep-byte ep-byte-3" x="18" y="84" width="22" height="10" rx="2" fill="var(--accent, #6366f1)" opacity="0.55"/>
    <rect class="ep-byte ep-byte-4" x="18" y="104" width="30" height="10" rx="2" fill="var(--accent, #6366f1)" opacity="0.55"/>
  </g>

  <!-- Envelope -->
  <g class="ep-envelope">
    <rect x="110" y="50" width="180" height="110" rx="6"
          fill="url(#ep-env-grad)"
          stroke="var(--accent, #6366f1)" stroke-width="1.4"
          opacity="0.0"/>
    <path d="M 110 50 L 200 110 L 290 50"
          fill="none"
          stroke="var(--accent, #6366f1)" stroke-width="1.4"
          opacity="0.0"
          class="ep-envelope-flap"/>
  </g>

  <!-- Wax seal -->
  <g class="ep-seal" transform="translate(200 110)">
    <circle r="0" fill="var(--accent, #6366f1)" opacity="0.0" class="ep-seal-disc"/>
    <text y="4" text-anchor="middle"
          font-family="ui-monospace, SFMono-Regular, Menlo, monospace"
          font-size="10" font-weight="700"
          fill="white" opacity="0">KYE</text>
  </g>

  <!-- Signature line (draw-on path) -->
  <path class="ep-signature"
        d="M 130 145 q 8 -6 16 0 t 16 0 t 16 0 t 16 0 t 16 0 t 16 0 t 16 0 t 16 0"
        fill="none"
        stroke="var(--accent, #6366f1)" stroke-width="1.6"
        stroke-linecap="round"
        stroke-dasharray="220"
        stroke-dashoffset="220"
        opacity="0.0"/>

  <!-- Verification checkmark -->
  <g class="ep-check" transform="translate(260 165)" opacity="0">
    <circle r="14" fill="#10b981"/>
    <path d="M -6 0 L -1 5 L 7 -5" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <style>
    .kye-diagram-evidence .ep-byte {
      transform-origin: 18px center;
      animation: ep-byte-flow 4000ms ease-in-out infinite;
    }
    .kye-diagram-evidence .ep-byte-1 { animation-delay: 0ms; }
    .kye-diagram-evidence .ep-byte-2 { animation-delay: 80ms; }
    .kye-diagram-evidence .ep-byte-3 { animation-delay: 160ms; }
    .kye-diagram-evidence .ep-byte-4 { animation-delay: 240ms; }
    @keyframes ep-byte-flow {
      0%   { opacity: 0; transform: translateX(0); }
      10%  { opacity: 0.85; }
      35%  { opacity: 0.55; transform: translateX(90px); }
      42%  { opacity: 0; transform: translateX(95px); }
      100% { opacity: 0; transform: translateX(0); }
    }
    .kye-diagram-evidence .ep-envelope rect,
    .kye-diagram-evidence .ep-envelope-flap {
      animation: ep-envelope-in 4000ms ease-in-out infinite;
    }
    @keyframes ep-envelope-in {
      0%, 35%  { opacity: 0; }
      48%      { opacity: 1; }
      100%     { opacity: 1; }
    }
    .kye-diagram-evidence .ep-seal-disc {
      animation: ep-seal-land 4000ms ease-in-out infinite;
    }
    @keyframes ep-seal-land {
      0%, 55%   { r: 0; opacity: 0; }
      60%       { r: 18; opacity: 0.9; }
      65%       { r: 14; opacity: 1; }
      100%      { r: 14; opacity: 1; }
    }
    .kye-diagram-evidence .ep-seal text {
      animation: ep-fade-in 4000ms ease-in-out infinite;
      animation-delay: 0ms;
    }
    @keyframes ep-fade-in {
      0%, 62%   { opacity: 0; }
      70%       { opacity: 1; }
      100%      { opacity: 1; }
    }
    .kye-diagram-evidence .ep-signature {
      animation: ep-sig-draw 4000ms ease-in-out infinite;
    }
    @keyframes ep-sig-draw {
      0%, 70%   { stroke-dashoffset: 220; opacity: 0; }
      72%       { opacity: 1; }
      85%       { stroke-dashoffset: 0; opacity: 1; }
      100%      { stroke-dashoffset: 0; opacity: 1; }
    }
    .kye-diagram-evidence .ep-check {
      animation: ep-check-pop 4000ms ease-in-out infinite;
      transform-origin: 260px 165px;
    }
    @keyframes ep-check-pop {
      0%, 87%   { opacity: 0; transform: translate(260px, 165px) scale(0.4); }
      92%       { opacity: 1; transform: translate(260px, 165px) scale(1.15); }
      96%       { transform: translate(260px, 165px) scale(1); }
      100%      { opacity: 1; transform: translate(260px, 165px) scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      .kye-diagram-evidence .ep-byte,
      .kye-diagram-evidence .ep-envelope rect,
      .kye-diagram-evidence .ep-envelope-flap,
      .kye-diagram-evidence .ep-seal-disc,
      .kye-diagram-evidence .ep-seal text,
      .kye-diagram-evidence .ep-signature,
      .kye-diagram-evidence .ep-check {
        animation: none !important;
        opacity: 1 !important;
        stroke-dashoffset: 0 !important;
      }
      .kye-diagram-evidence .ep-seal-disc { r: 14; }
    }
  </style>
</svg>`;

export function mount(container) {
  if (!container) return;
  // Idempotent — replace whatever is in the container so re-mount
  // (e.g. after a SPA-style nav) restarts the animation cleanly.
  container.innerHTML = SVG_HTML;
  container.classList.add("kye-diagram-host");
}
