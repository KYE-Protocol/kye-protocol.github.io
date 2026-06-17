/* KYE Protocol™ — Authority Chain™ animated diagram.
 *
 * A chain forms link by link: human → CEO → CFO → procurement-agent.
 * Each node fades in, then a connecting link draws between consecutive
 * nodes. The whole sequence completes in <2s and pauses for 2s before
 * looping (~4s cycle, matching evidence-pack + replay-proof for visual
 * rhythm consistency).
 *
 * §0 single canonical: every "authority chain" or "delegation chain"
 * diagram on the marketing site uses THIS module.
 */

const NODE = (cx, cy, label, idx) => `
  <g class="ac-node ac-node-${idx}" transform="translate(${cx} ${cy})">
    <circle r="22" fill="var(--accent, #6366f1)" opacity="0.08"/>
    <circle r="18" fill="var(--accent, #6366f1)" stroke="white" stroke-width="2"/>
    <text y="4" text-anchor="middle"
          font-family="system-ui, -apple-system, Segoe UI, sans-serif"
          font-size="14" font-weight="700"
          fill="white">${label}</text>
  </g>`;

const SVG_HTML = `
<svg viewBox="0 0 320 200" role="img" aria-labelledby="ac-svg-title ac-svg-desc"
     xmlns="http://www.w3.org/2000/svg" class="kye-diagram kye-diagram-authority">
  <title id="ac-svg-title">Authority Chain™ — link-by-link assembly</title>
  <desc id="ac-svg-desc">A delegation chain forms: human, then CEO, then CFO, then procurement agent — each link drawing as the next node lands.</desc>

  <!-- Connection lines (draw before nodes so the nodes overlap them) -->
  <g class="ac-links" stroke="var(--accent, #6366f1)" stroke-width="2" fill="none" stroke-linecap="round">
    <line class="ac-link ac-link-1" x1="42"  y1="100" x2="120" y2="100" stroke-dasharray="80" stroke-dashoffset="80"/>
    <line class="ac-link ac-link-2" x1="120" y1="100" x2="200" y2="100" stroke-dasharray="80" stroke-dashoffset="80"/>
    <line class="ac-link ac-link-3" x1="200" y1="100" x2="278" y2="100" stroke-dasharray="80" stroke-dashoffset="80"/>
  </g>

  <!-- Nodes -->
  ${NODE(42,  100, "H",  1)}
  ${NODE(120, 100, "C",  2)}
  ${NODE(200, 100, "F",  3)}
  ${NODE(278, 100, "A",  4)}

  <!-- Labels under nodes -->
  <g font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="9.5" fill="var(--text-muted, #6b7280)" text-anchor="middle">
    <text class="ac-label ac-label-1" x="42"  y="140">Human</text>
    <text class="ac-label ac-label-2" x="120" y="140">CEO</text>
    <text class="ac-label ac-label-3" x="200" y="140">CFO</text>
    <text class="ac-label ac-label-4" x="278" y="140">Agent</text>
  </g>

  <!-- Signature flourish under the chain -->
  <text class="ac-flourish" x="160" y="172" text-anchor="middle"
        font-family="ui-monospace, SFMono-Regular, Menlo, monospace"
        font-size="9" fill="var(--accent, #6366f1)" opacity="0">signed · scope-bound · revocable</text>

  <style>
    .kye-diagram-authority .ac-node {
      opacity: 0;
      transform-origin: center;
      animation: ac-node-pop 4000ms ease-in-out infinite;
    }
    .kye-diagram-authority .ac-node-1 { animation-delay: 0ms; }
    .kye-diagram-authority .ac-node-2 { animation-delay: 280ms; }
    .kye-diagram-authority .ac-node-3 { animation-delay: 560ms; }
    .kye-diagram-authority .ac-node-4 { animation-delay: 840ms; }
    @keyframes ac-node-pop {
      0%   { opacity: 0; }
      4%   { opacity: 0; }
      8%   { opacity: 1; }
      100% { opacity: 1; }
    }
    .kye-diagram-authority .ac-label {
      opacity: 0;
      animation: ac-node-pop 4000ms ease-in-out infinite;
    }
    .kye-diagram-authority .ac-label-1 { animation-delay: 40ms; }
    .kye-diagram-authority .ac-label-2 { animation-delay: 320ms; }
    .kye-diagram-authority .ac-label-3 { animation-delay: 600ms; }
    .kye-diagram-authority .ac-label-4 { animation-delay: 880ms; }
    .kye-diagram-authority .ac-link {
      animation: ac-link-draw 4000ms ease-in-out infinite;
    }
    .kye-diagram-authority .ac-link-1 { animation-delay: 140ms; }
    .kye-diagram-authority .ac-link-2 { animation-delay: 420ms; }
    .kye-diagram-authority .ac-link-3 { animation-delay: 700ms; }
    @keyframes ac-link-draw {
      0%   { stroke-dashoffset: 80; }
      4%   { stroke-dashoffset: 80; }
      11%  { stroke-dashoffset: 0; }
      100% { stroke-dashoffset: 0; }
    }
    .kye-diagram-authority .ac-flourish {
      animation: ac-fade-in 4000ms ease-in-out infinite;
    }
    @keyframes ac-fade-in {
      0%, 28%  { opacity: 0; }
      32%      { opacity: 1; }
      100%     { opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      .kye-diagram-authority .ac-node,
      .kye-diagram-authority .ac-label,
      .kye-diagram-authority .ac-flourish {
        animation: none !important;
        opacity: 1 !important;
      }
      .kye-diagram-authority .ac-link {
        animation: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>
</svg>`;

export function mount(container) {
  if (!container) return;
  container.innerHTML = SVG_HTML;
  container.classList.add("kye-diagram-host");
}
