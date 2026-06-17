/* KYE Protocol™ — Replay Proof™ animated diagram.
 *
 * A clock spins backwards (rewinding to the moment of the original
 * decision), bytes stream out of the clock face and verify against
 * a "JWKS" key glyph, and a green offline-verified check appears.
 *
 * §0 single canonical: every "replay" or "verify offline" diagram on
 * the marketing site uses THIS module.
 */

const SVG_HTML = `
<svg viewBox="0 0 320 200" role="img" aria-labelledby="rp-svg-title rp-svg-desc"
     xmlns="http://www.w3.org/2000/svg" class="kye-diagram kye-diagram-replay">
  <title id="rp-svg-title">Replay Proof™ — verify offline animation</title>
  <desc id="rp-svg-desc">A clock face rewinds, bytes stream into a verification key glyph, and an offline-verified checkmark appears.</desc>

  <!-- Clock face (rewinds) -->
  <g class="rp-clock" transform="translate(70 100)">
    <circle r="42" fill="var(--surface-2, #f3f4f6)" stroke="var(--accent, #6366f1)" stroke-width="2" opacity="0.85"/>
    <!-- Tick marks -->
    <g stroke="var(--accent, #6366f1)" stroke-width="1.2" opacity="0.5">
      <line x1="0"  y1="-38" x2="0"  y2="-32"/>
      <line x1="38" y1="0"   x2="32" y2="0"/>
      <line x1="0"  y1="38"  x2="0"  y2="32"/>
      <line x1="-38" y1="0"  x2="-32" y2="0"/>
    </g>
    <!-- Hour hand -->
    <line class="rp-hand-hour" x1="0" y1="0" x2="0" y2="-18"
          stroke="var(--accent, #6366f1)" stroke-width="2.4" stroke-linecap="round"/>
    <!-- Minute hand -->
    <line class="rp-hand-min" x1="0" y1="0" x2="0" y2="-28"
          stroke="var(--accent, #6366f1)" stroke-width="1.6" stroke-linecap="round"/>
    <circle r="2.4" fill="var(--accent, #6366f1)"/>
  </g>

  <!-- Bytes streaming right -->
  <g class="rp-stream">
    <circle class="rp-byte rp-byte-1" cx="120" cy="100" r="3" fill="var(--accent, #6366f1)" opacity="0"/>
    <circle class="rp-byte rp-byte-2" cx="120" cy="100" r="3" fill="var(--accent, #6366f1)" opacity="0"/>
    <circle class="rp-byte rp-byte-3" cx="120" cy="100" r="3" fill="var(--accent, #6366f1)" opacity="0"/>
  </g>

  <!-- JWKS key glyph -->
  <g class="rp-key" transform="translate(220 100)">
    <circle r="20" fill="none" stroke="var(--accent, #6366f1)" stroke-width="2" opacity="0.85"/>
    <rect x="14" y="-3" width="22" height="6" rx="1" fill="var(--accent, #6366f1)" opacity="0.85"/>
    <rect x="28" y="-3" width="4" height="9" fill="var(--accent, #6366f1)" opacity="0.85"/>
    <rect x="34" y="-3" width="4" height="6" fill="var(--accent, #6366f1)" opacity="0.85"/>
    <text y="38" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="var(--text-muted, #6b7280)">JWKS</text>
  </g>

  <!-- Offline-verified check -->
  <g class="rp-check" transform="translate(280 100)" opacity="0">
    <circle r="14" fill="#10b981"/>
    <path d="M -6 0 L -1 5 L 7 -5" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- "offline" caption -->
  <text class="rp-caption" x="160" y="172" text-anchor="middle"
        font-family="ui-monospace, SFMono-Regular, Menlo, monospace"
        font-size="9" fill="var(--accent, #6366f1)" opacity="0">verifies offline · no vendor in the path</text>

  <style>
    .kye-diagram-replay .rp-hand-hour {
      transform-origin: 0 0;
      animation: rp-rewind-hour 4000ms ease-in-out infinite;
    }
    .kye-diagram-replay .rp-hand-min {
      transform-origin: 0 0;
      animation: rp-rewind-min 4000ms ease-in-out infinite;
    }
    @keyframes rp-rewind-hour {
      0%   { transform: rotate(120deg); }
      40%  { transform: rotate(-90deg); }
      100% { transform: rotate(-90deg); }
    }
    @keyframes rp-rewind-min {
      0%   { transform: rotate(0deg); }
      40%  { transform: rotate(-720deg); }
      100% { transform: rotate(-720deg); }
    }
    .kye-diagram-replay .rp-byte {
      animation: rp-byte-stream 4000ms ease-in-out infinite;
    }
    .kye-diagram-replay .rp-byte-1 { animation-delay: 1100ms; }
    .kye-diagram-replay .rp-byte-2 { animation-delay: 1280ms; }
    .kye-diagram-replay .rp-byte-3 { animation-delay: 1460ms; }
    @keyframes rp-byte-stream {
      0%   { opacity: 0; transform: translateX(0); }
      3%   { opacity: 1; }
      18%  { opacity: 1; transform: translateX(96px); }
      22%  { opacity: 0; transform: translateX(100px); }
      100% { opacity: 0; transform: translateX(0); }
    }
    .kye-diagram-replay .rp-check {
      animation: rp-check-pop 4000ms ease-in-out infinite;
      transform-origin: 280px 100px;
    }
    @keyframes rp-check-pop {
      0%, 50%   { opacity: 0; transform: translate(280px, 100px) scale(0.4); }
      55%       { opacity: 1; transform: translate(280px, 100px) scale(1.15); }
      60%       { transform: translate(280px, 100px) scale(1); }
      100%      { opacity: 1; transform: translate(280px, 100px) scale(1); }
    }
    .kye-diagram-replay .rp-caption {
      animation: rp-fade-in 4000ms ease-in-out infinite;
    }
    @keyframes rp-fade-in {
      0%, 60%  { opacity: 0; }
      66%      { opacity: 1; }
      100%     { opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .kye-diagram-replay .rp-hand-hour { transform: rotate(-90deg); animation: none !important; }
      .kye-diagram-replay .rp-hand-min  { transform: rotate(-720deg); animation: none !important; }
      .kye-diagram-replay .rp-byte,
      .kye-diagram-replay .rp-check,
      .kye-diagram-replay .rp-caption {
        animation: none !important;
        opacity: 1 !important;
      }
    }
  </style>
</svg>`;

export function mount(container) {
  if (!container) return;
  container.innerHTML = SVG_HTML;
  container.classList.add("kye-diagram-host");
}
