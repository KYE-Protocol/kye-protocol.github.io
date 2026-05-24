/* ============================================================
   KYE Protocol™ — universal subdomain chrome.
   ============================================================
   ONE source of truth for the top-bar + footer that every subdomain
   loads cross-origin from the apex. Self-contained: injects its own
   styles (scoped under .kye-sub-) so it composes with whatever local
   stylesheet the subdomain already ships.

   Each subdomain page includes:
     <script src="https://kyeprotocol.com/assets/subdomain-chrome.js" defer></script>

   The script wires:
     • <header class="kye-sub-topbar">  — brand · scope · 6 stakeholder
       hub links · theme toggle, sticky at top, mobile-collapsible.
     • <footer class="kye-sub-footer">  — universal cross-subdomain
       links (Apex · Status · OSS · Widgets · Developer Portal ·
       Cloud · Admin · Edge · Dash · Sandbox · Sales · Contact ·
       Legal · GitHub) + tiny trademark line.

   §0 — this file is the single owner of the subdomain chrome.
   Anything else injecting a topbar or footer is a §0 violation.

   Author: KYE Protocol™ · 2026-05-14.
   ============================================================ */

(function () {
  "use strict";
  if (window.__kyeSubChromeBooted) return;
  window.__kyeSubChromeBooted = true;

  // ---- Configuration --------------------------------------------------
  // Subdomain auto-detect: read the canonical link or the hostname.
  function detectScope() {
    var host = (location.host || "").toLowerCase();
    var map = {
      "widgets.kyeprotocol.com":  { id: "widgets",  label: "KYE Widgets™" },
      "oss.kyeprotocol.com":      { id: "oss",      label: "Open source" },
      "status.kyeprotocol.com":   { id: "status",   label: "Status" },
      "dev.kyeprotocol.com":      { id: "dev",      label: "Developer portal" },
      "sandbox.kyeprotocol.com":  { id: "sandbox",  label: "Sandbox" },
      "sales.kyeprotocol.com":    { id: "sales",    label: "Sales" },
      "dash.kyeprotocol.com":     { id: "dash",     label: "Consultant Dashboard™" },
      "app.kyeprotocol.com":      { id: "app",      label: "Customer Cloud" },
      "admin.kyeprotocol.com":    { id: "admin",    label: "Admin Console" },
      "edge.kyeprotocol.com":     { id: "edge",     label: "Edge Arbiter™" },
    };
    return map[host] || { id: "unknown", label: host || "subdomain" };
  }

  // 6 stakeholder hubs (mirrors apex TOP_BAR_HUB_IDS — stakeholder-first
  // reorg locked 2026-05-14). Each hub points at the canonical apex
  // landing page; the brand link goes home.
  var HUBS = [
    { href: "https://kyeprotocol.com/buyers.html",                label: "Buyer" },
    { href: "https://kyeprotocol.com/auditors.html",              label: "Auditor" },
    { href: "https://kyeprotocol.com/regulators.html",            label: "Regulator" },
    { href: "https://dev.kyeprotocol.com/",                       label: "Developer" },
    { href: "https://kyeprotocol.com/solutions/consultants.html", label: "Consultant" },
    { href: "https://kyeprotocol.com/partners.html",              label: "Partner" }
  ];

  // Footer inventory — MIRRORS the apex FOOTER_GROUPS (public/site/
  // assets/components.js) exactly. Universal = same pattern as the
  // main landing page. Hrefs are rewritten as absolute apex URLs so
  // every subdomain footer link resolves the same target as the apex
  // footer link with the same label.
  var APEX = "https://kyeprotocol.com/";
  function ax(p) { return APEX + (p.charAt(0) === "/" ? p.slice(1) : p); }
  var FOOTER = [
    { heading: "By role", items: [
      { href: ax("buyers.html"),                 label: "Buyer" },
      { href: ax("auditors.html"),               label: "Auditor" },
      { href: ax("regulators.html"),             label: "Regulator" },
      { href: "https://dev.kyeprotocol.com/",    label: "Developer ↗" },
      { href: ax("solutions/consultants.html"),  label: "Consultant" },
      { href: ax("partners.html"),               label: "Partner" }
    ]},
    { heading: "Pilot &amp; Operating Model", items: [
      { href: ax("pilot-apply.html"),      label: "Apply for pilot", cls: "footer-cta-primary" },
      { href: ax("operating-model.html"),  label: "Operating Model" },
      { href: ax("assurance-card.html"),   label: "Assurance Card" },
      { href: ax("readiness.html"),        label: "Readiness" },
      { href: ax("value.html"),            label: "Value" },
      { href: ax("concepts.html"),         label: "Concepts" }
    ]},
    { heading: "Engage", items: [
      { href: ax("expert-wall.html"),                  label: "Expert wall" },
      { href: ax("deck.html"),                         label: "Sales deck" },
      { href: ax("engage.html"),                       label: "Engagement programme" },
      { href: ax("partners.html"),                     label: "Partners" },
      { href: ax("training.html"),                     label: "Training" },
      { href: ax("certification.html"),                label: "Certification" },
      { href: ax("working-groups.html"),               label: "Working groups" },
      { href: ax("partner-rail.html"),                 label: "Partner Rail" },
      { href: ax("solutions/consultants.html"),        label: "Consultant Programme™" },
      { href: ax("marketplace/consultants.html"),      label: "Consultant Marketplace™" }
    ]},
    { heading: "Protocol", items: [
      { href: ax("protocol.html"),             label: "Protocol" },
      { href: ax("vocabulary.html"),           label: "Vocabulary" },
      { href: ax("taxonomies.html"),           label: "Taxonomies" },
      { href: ax("glossary.html"),             label: "Glossary" },
      { href: ax("action-admissibility.html"), label: "Action Admissibility" },
      { href: ax("meaning-continuity.html"),   label: "Meaning Continuity" },
      { href: ax("continuity.html"),           label: "Continuity" },
      { href: ax("whitepaper.html"),           label: "Whitepaper" }
    ]},
    { heading: "Runtime", items: [
      { href: ax("gateway.html"),                     label: "Gateway" },
      { href: ax("decision-engine.html"),               label: "Decision Engine" },
      { href: ax("formal-rules.html"),                label: "Formal Rules" },
      { href: ax("mcp.html"),                         label: "MCP" },
      { href: ax("agent-native.html"),                label: "Agent Tool Pack™" },
      { href: ax("agent-library.html"),               label: "Agent Library™" },
      { href: ax("interactive/sector-switcher.html"), label: "Sector Switcher" },
      { href: ax("agent-purchasing.html"),            label: "Agent Purchasing" },
      { href: "https://sandbox.kyeprotocol.com/",     label: "Sandbox ↗" }
    ]},
    { heading: "Evidence &amp; Replay", items: [
      { href: ax("evidence-pack.html"),                label: "Evidence Pack" },
      { href: ax("schemas.html"),                      label: "Schemas" },
      { href: ax("solutions/scenario-testing.html"),   label: "Scenario Testing™" },
      { href: ax("solutions/informed-approval.html"),  label: "Approval Briefs™" },
      { href: ax("solutions/reality-coupling.html"),   label: "Reality Coupling™" },
      { href: ax("trust-self-audit.html"),             label: "Self-audit" },
      { href: ax("trust.html#self-governance"),        label: "Self-governance" },
      { href: "https://status.kyeprotocol.com/",       label: "Status ↗" }
    ]},
    { heading: "Directory &amp; Assurance", items: [
      { href: ax("directory.html"),        label: "Directory" },
      { href: ax("discoverability.html"),  label: "Discoverability" },
      { href: ax("ontology.html"),         label: "Ontology" },
      { href: ax("compliance.html"),       label: "Compliance" },
      { href: ax("frameworks.html"),       label: "Frameworks" },
      { href: ax("oscal.html"),            label: "OSCAL" },
      { href: ax("compliance-card.html"),  label: "Compliance Card" },
      { href: ax("risk.html"),             label: "Risk" },
      { href: ax("open-banking.html"),     label: "Open Banking" },
      { href: ax("sovereign-ai.html"),     label: "Sovereign AI" }
    ]},
    { heading: "Ecosystem", items: [
      { href: ax("connectors.html"),                  label: "Connectors" },
      { href: ax("partners.html"),                    label: "Partners" },
      { href: ax("solutions/consultants.html"),       label: "Consultants" },
      { href: ax("marketplace/consultants.html"),     label: "Marketplace" },
      { href: "https://widgets.kyeprotocol.com/",     label: "Widgets ↗" },
      { href: "https://oss.kyeprotocol.com/",         label: "Open source ↗" },
      { href: "https://dev.kyeprotocol.com/",         label: "Developer portal ↗" }
    ]},
    { heading: "Company", items: [
      { href: ax("press.html"),                  label: "Press kit" },
      { href: ax("brandkit.html"),               label: "Brand kit" },
      { href: ax("legal.html"),                  label: "Trademark policy" },
      { href: ax("legal-faq.html"),              label: "Legal FAQ" },
      { href: "mailto:info@kyeprotocol.com",     label: "Contact us" }
    ]}
  ];

  var LEGAL = [
    { href: ax("legal/tos.html"),             label: "Terms of Service" },
    { href: ax("legal/privacy.html"),         label: "Privacy Policy" },
    { href: ax("legal/aup.html"),             label: "Acceptable Use Policy" },
    { href: ax("legal/dpa.html"),             label: "Data Processing Addendum" },
    { href: ax("legal/sub-processors.html"),  label: "Sub-processors" }
  ];

  var SOCIAL = [
    { href: "https://github.com/KYE-Protocol",                   label: "GitHub",        svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="18" height="18"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.27-1.69-1.27-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.69 1.25 3.34.96.1-.74.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18.91-.25 1.89-.38 2.86-.38.97 0 1.95.13 2.86.38 2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.79.56C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5z"/></svg>' },
    { href: "https://x.com/kyeprotocol",                         label: "X",             svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="16" height="16"><path d="M18.244 2H21.5l-7.5 8.57L23 22h-6.84l-5.36-7.01L4.6 22H1.34l8.02-9.16L1 2h7.01l4.84 6.4L18.244 2zm-1.2 18h1.81L7.05 4H5.13l11.91 16z"/></svg>' },
    { href: "https://www.linkedin.com/company/kye-protocol",     label: "LinkedIn",      svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="18" height="18"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.61 0 4.27 2.38 4.27 5.47v6.27zM5.34 7.43A2.06 2.06 0 113.28 5.37a2.06 2.06 0 012.06 2.06zm-1.78 13.02h3.56V9H3.56v11.45zM22.23 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.46c.98 0 1.77-.77 1.77-1.72V1.72C24 .77 23.21 0 22.23 0z"/></svg>' },
    { href: "https://huggingface.co/KYE-Protocol",               label: "Hugging Face",  svg: '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><text x="12" y="18" text-anchor="middle" font-size="18" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">🤗</text></svg>' }
  ];

  var TM_NOTICE =
    'KYE™, KYE Protocol™, Know Your Entity™, ' +
    'Authority Finality™, Decision Map™, ' +
    'Evidence Pack™, Replay Proof™, ' +
    'KYE Edge Governance™, KYE Gateway™, ' +
    'KYE Directory™, KYE Assurance™, ' +
    'KYE Partner Rail™ ' +
    'and the full KYE family of marks are trademarks of the KYE Protocol™ project.';

  // ---- Styles ---------------------------------------------------------
  // Inline so the chrome doesn't depend on a separate stylesheet. Uses
  // the canonical apex tokens via @import (cross-origin import works
  // when CSP style-src includes kyeprotocol.com).
  var CSS = [
    "@import url('https://kyeprotocol.com/assets/css/tokens.css');",
    ":root {",
    "  --kye-sub-text: var(--text, #0b0f1c);",
    "  --kye-sub-muted: var(--text-muted, #555a72);",
    "  --kye-sub-line: var(--line, rgba(15,23,42,0.10));",
    "  --kye-sub-surface: var(--surface, #ffffff);",
    "  --kye-sub-bg: var(--bg, #fbfbfd);",
    "  --kye-sub-accent: var(--accent, #4338ca);",
    "  --kye-sub-accent-soft: var(--accent-soft, rgba(99,102,241,0.10));",
    "  --kye-sub-radius: 10px;",
    "  --kye-sub-ui: var(--font-ui, 'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif);",
    "}",
    /* Topbar */
    ".kye-sub-topbar {",
    "  position: sticky; top: 0; z-index: 50;",
    "  display: flex; align-items: center; gap: 12px;",
    "  padding: 12px 22px;",
    "  background: var(--kye-sub-surface);",
    "  border-bottom: 1px solid var(--kye-sub-line);",
    "  font-family: var(--kye-sub-ui);",
    "  flex-wrap: nowrap;",
    "}",
    ".kye-sub-topbar a { text-decoration: none; }",
    ".kye-sub-topbar a:hover { text-decoration: none; }",
    ".kye-sub-brand {",
    "  font-weight: 700; font-size: 15px; letter-spacing: -0.01em;",
    "  color: var(--kye-sub-text); white-space: nowrap;",
    "}",
    /* No `.kye-sub-brand .tm` rule any more — the wordmark is a
       single text node and the ™ is a unicode glyph that inherits
       font from .kye-sub-brand. Kept this line as a marker so a
       future contributor doesn't reintroduce a per-glyph ™ rule. */
    "",
    ".kye-sub-scope { font-size: 13px; color: var(--kye-sub-muted); white-space: nowrap; }",
    ".kye-sub-hubs {",
    "  display: flex; gap: 4px; flex-wrap: wrap;",
    "  margin-left: 8px;",
    "}",
    ".kye-sub-hub {",
    "  padding: 6px 12px; border-radius: 8px;",
    "  font-size: 13px; color: var(--kye-sub-muted); font-weight: 500;",
    "}",
    ".kye-sub-hub:hover { background: var(--kye-sub-accent-soft); color: var(--kye-sub-accent); }",
    ".kye-sub-actions { margin-left: auto; display: flex; gap: 10px; align-items: center; flex-wrap: nowrap; }",
    ".kye-sub-actions a { font-size: 13px; color: var(--kye-sub-muted); white-space: nowrap; }",
    ".kye-sub-actions a:hover { color: var(--kye-sub-accent); }",
    ".kye-sub-theme {",
    "  font-family: inherit; font-size: 12px;",
    "  background: transparent; border: 1px solid var(--kye-sub-line); color: var(--kye-sub-muted);",
    "  border-radius: 999px; padding: 5px 12px; cursor: pointer;",
    "}",
    ".kye-sub-theme:hover { color: var(--kye-sub-accent); border-color: var(--kye-sub-accent); }",
    ".kye-sub-menu-btn {",
    "  display: none;",
    "  font-family: inherit; font-size: 18px; line-height: 1;",
    "  background: transparent; border: 0; padding: 6px 8px; cursor: pointer;",
    "  color: var(--kye-sub-muted);",
    "}",
    "@media (max-width: 920px) {",
    "  .kye-sub-hubs, .kye-sub-actions a { display: none; }",
    "  .kye-sub-menu-btn { display: inline-block; margin-left: auto; }",
    "  .kye-sub-actions { margin-left: 0; }",
    "  .kye-sub-actions { gap: 6px; }",
    "  .kye-sub-topbar { padding: 10px 14px; }",
    "}",
    /* Mobile drawer */
    ".kye-sub-drawer {",
    "  display: none;",
    "  position: fixed; inset: 56px 0 0 0; z-index: 49;",
    "  background: var(--kye-sub-surface);",
    "  padding: 18px 22px 60px; overflow-y: auto;",
    "  font-family: var(--kye-sub-ui);",
    "  border-top: 1px solid var(--kye-sub-line);",
    "}",
    ".kye-sub-drawer.is-open { display: block; }",
    ".kye-sub-drawer h4 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--kye-sub-muted); margin: 22px 0 10px; }",
    ".kye-sub-drawer h4:first-child { margin-top: 0; }",
    ".kye-sub-drawer a { display: block; padding: 8px 0; color: var(--kye-sub-text); font-size: 15px; text-decoration: none; }",
    ".kye-sub-drawer a:hover { color: var(--kye-sub-accent); }",
    /* Top-of-page button (floating, only when scrolled). */
    ".kye-sub-top-btn {",
    "  position: fixed; bottom: 24px; right: 24px; z-index: 48;",
    "  width: 44px; height: 44px; border-radius: 50%;",
    "  background: var(--kye-sub-accent); color: #fff; border: 0;",
    "  font-size: 20px; cursor: pointer; display: none;",
    "  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.18);",
    "  font-family: var(--kye-sub-ui);",
    "}",
    ".kye-sub-top-btn:hover { filter: brightness(0.95); }",
    ".kye-sub-top-btn.is-visible { display: block; }",
    /* Footer — EXACT mirror of the apex pattern (public/site/styles.css
       .footer-grid / .footer-col / .footer-legal / .footer-bar /
       .footer-tm). Class names match apex so future style edits can
       be made in one place. Key alignment / spacing rules carry
       !important to defeat any host-page <footer> CSS that leaks. */
    ".kye-sub-footer, .kye-sub-footer * { box-sizing: border-box; }",
    ".kye-sub-footer { margin-top: 0 !important; background: var(--kye-sub-surface) !important; color: var(--kye-sub-muted) !important; font-family: var(--kye-sub-ui) !important; font-size: 14px !important; border-top: 1px solid var(--kye-sub-line) !important; padding: 0 !important; text-align: left !important; }",
    ".kye-sub-footer .footer-inner { display: block !important; max-width: 1180px !important; margin: 0 auto !important; padding: 0 22px !important; text-align: left !important; }",
    ".kye-sub-footer .footer-intro { display: flex !important; flex-wrap: wrap; gap: 8px 16px; align-items: baseline; padding: 28px 0 6px !important; text-align: left !important; }",
    ".kye-sub-footer .footer-intro-eyebrow { font-size: 11px !important; text-transform: uppercase; letter-spacing: 0.08em; color: var(--kye-sub-text) !important; font-weight: 700 !important; }",
    ".kye-sub-footer .footer-intro-aside { font-size: 12.5px !important; color: var(--kye-sub-muted) !important; }",
    ".kye-sub-footer .footer-grid { display: grid !important; grid-template-columns: repeat(5, 1fr) !important; gap: 32px !important; padding: 24px 0 28px !important; align-items: start !important; text-align: left !important; }",
    "@media (max-width:1024px){ .kye-sub-footer .footer-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 28px !important; } }",
    "@media (max-width: 600px){ .kye-sub-footer .footer-grid { grid-template-columns: repeat(2, 1fr) !important; gap: 22px !important; padding: 20px 0 16px !important; } }",
    "@media (max-width: 380px){ .kye-sub-footer .footer-grid { grid-template-columns: 1fr !important; } }",
    ".kye-sub-footer .footer-col { display: block !important; text-align: left !important; }",
    ".kye-sub-footer .footer-col summary { list-style: none !important; cursor: default; }",
    ".kye-sub-footer .footer-col summary::-webkit-details-marker { display: none; }",
    ".kye-sub-footer .footer-col h4 { font-size: 11px !important; text-transform: uppercase; letter-spacing: 0.06em; color: var(--kye-sub-text) !important; font-weight: 700 !important; margin: 0 0 12px !important; line-height: 1.4 !important; }",
    ".kye-sub-footer .footer-col ul { list-style: none !important; margin: 0 !important; padding: 0 !important; display: flex !important; flex-direction: column !important; gap: 8px !important; text-align: left !important; }",
    ".kye-sub-footer .footer-col li { margin: 0 !important; padding: 0 !important; text-align: left !important; }",
    ".kye-sub-footer .footer-col a { color: var(--kye-sub-muted) !important; text-decoration: none !important; font-size: 13px !important; line-height: 1.5 !important; }",
    ".kye-sub-footer .footer-col a:hover { color: var(--kye-sub-accent) !important; }",
    ".kye-sub-footer .footer-cta-primary { color: var(--kye-sub-accent) !important; font-weight: 600 !important; }",
    ".kye-sub-footer .footer-legal { display: flex !important; flex-wrap: wrap; gap: 12px; padding: 14px 0 !important; border-top: 1px solid var(--kye-sub-line) !important; font-size: 12.5px !important; text-align: left !important; }",
    ".kye-sub-footer .footer-legal a { color: var(--kye-sub-muted) !important; text-decoration: none !important; }",
    ".kye-sub-footer .footer-legal a:hover { color: var(--kye-sub-accent) !important; text-decoration: underline !important; }",
    ".kye-sub-footer .footer-sep { color: var(--kye-sub-muted) !important; opacity: 0.55; }",
    ".kye-sub-footer .footer-bar { display: flex !important; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between !important; padding: 16px 0 !important; border-top: 1px solid var(--kye-sub-line) !important; text-align: left !important; }",
    ".kye-sub-footer .footer-copy { color: var(--kye-sub-muted) !important; font-size: 12px !important; text-align: left !important; }",
    ".kye-sub-footer .footer-copy a { color: var(--kye-sub-accent) !important; text-decoration: none !important; }",
    ".kye-sub-footer .footer-copy a:hover { text-decoration: underline !important; }",
    ".kye-sub-footer .footer-social { display: inline-flex !important; align-items: center; gap: 6px; }",
    ".kye-sub-footer .footer-soc { display: inline-flex !important; align-items: center; justify-content: center; width: 36px; height: 36px; border: 1px solid var(--kye-sub-line) !important; border-radius: 50% !important; color: var(--kye-sub-muted) !important; text-decoration: none !important; transition: color .15s, border-color .15s, background .15s, transform .15s; }",
    ".kye-sub-footer .footer-soc:hover { color: var(--kye-sub-accent) !important; border-color: var(--kye-sub-accent) !important; background: var(--kye-sub-accent-soft) !important; transform: translateY(-1px); }",
    ".kye-sub-footer .footer-tm { padding: 14px 0 22px !important; font-size: 11px !important; line-height: 1.7 !important; color: var(--kye-sub-muted) !important; opacity: 0.85; border-top: 1px dashed var(--kye-sub-line) !important; text-align: left !important; }",
    ".kye-sub-footer .footer-tm .tm { color: var(--kye-sub-accent) !important; }",
    "@media (max-width: 600px) { .kye-sub-footer .footer-bar { flex-direction: column; align-items: flex-start; } }",
  ].join("\n");

  // ---- Render ---------------------------------------------------------
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (k === "html") { e.innerHTML = attrs[k]; }
        else if (k === "text") { e.textContent = attrs[k]; }
        else if (k === "onclick") { e.addEventListener("click", attrs[k]); }
        else { e.setAttribute(k, attrs[k]); }
      }
    }
    (children || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  function injectStyles() {
    if (document.getElementById("kye-sub-chrome-styles")) return;
    var s = document.createElement("style");
    s.id = "kye-sub-chrome-styles";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function buildTopbar(scope) {
    // Canonical single-block wordmark (2026-05-15): "KYE Protocol™"
    // is one text node directly inside the <a>. No inner ™ span, no
    // margin negotiation. The ™ is the unicode glyph and inherits
    // font from .kye-sub-brand. Matches the apex shape from
    // components.js. §0 — Zero Competing Systems.
    var brand = el("a", { href: "https://kyeprotocol.com/", "class": "kye-sub-brand",
      text: "KYE Protocol™" });
    var sep = el("span", { "class": "kye-sub-scope", "aria-hidden": "true", text: "·" });
    var scopeEl = el("span", { "class": "kye-sub-scope", text: scope.label });
    var hubs = el("nav", { "class": "kye-sub-hubs", "aria-label": "Primary" },
      HUBS.map(function (h) { return el("a", { "class": "kye-sub-hub", href: h.href, text: h.label }); })
    );
    var actions = el("div", { "class": "kye-sub-actions" }, [
      el("a", { href: "https://kyeprotocol.com/", text: "Apex" }),
      el("a", { href: "https://status.kyeprotocol.com/", text: "Status" }),
      el("a", { href: "https://github.com/KYE-Protocol", target: "_blank", rel: "noopener", text: "GitHub ↗" }),
      el("button", { "class": "kye-sub-theme", type: "button", "aria-label": "Toggle dark/light theme",
        text: "Theme",
        onclick: function () {
          var html = document.documentElement;
          var next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
          html.setAttribute("data-theme", next);
          try {
            localStorage.setItem("kye-theme", next);
            localStorage.setItem("kye-theme-user-chose", "true");
          } catch (_) {}
        }
      })
    ]);
    var menuBtn = el("button", { "class": "kye-sub-menu-btn", type: "button", "aria-label": "Open menu",
      text: "☰",
      onclick: function () {
        var d = document.getElementById("kye-sub-drawer");
        if (d) d.classList.toggle("is-open");
      }
    });
    return el("header", { "class": "kye-sub-topbar", role: "banner" }, [brand, sep, scopeEl, hubs, actions, menuBtn]);
  }

  function buildDrawer() {
    var sections = [];
    FOOTER.forEach(function (g) {
      sections.push(el("h4", { text: g.heading }));
      g.items.forEach(function (it) {
        sections.push(el("a", { href: it.href, text: it.label, target: it.href.startsWith("http") && !it.href.startsWith(location.origin) ? "_self" : null }));
      });
    });
    return el("nav", { id: "kye-sub-drawer", "class": "kye-sub-drawer", "aria-label": "Site menu" }, sections);
  }

  function buildFooter() {
    // Mirror apex public/site/assets/components.js kyeFooter() output
    // exactly. Same HTML structure, same class names (footer-inner,
    // footer-intro, footer-grid, footer-col, footer-legal, footer-bar,
    // footer-copy, footer-social, footer-soc, footer-tm) so every
    // subdomain footer reads identical to the apex.
    var inner = el("div", { "class": "footer-inner" });

    // .footer-intro
    var intro = el("div", { "class": "footer-intro", role: "note" }, [
      el("span", { "class": "footer-intro-eyebrow", text: "Browse by topic" }),
      el("span", { "class": "footer-intro-aside",
        html: 'Looking for a product? The top bar has the 6 stakeholder hubs &mdash; Buyer, Auditor, Regulator, Developer, Consultant and Partner.' })
    ]);
    inner.appendChild(intro);

    // .footer-grid > <details class="footer-col" open> per group
    var grid = el("div", { "class": "footer-grid" }, FOOTER.map(function (g) {
      var lis = g.items.map(function (it) {
        var clsAttr = it.cls ? { "class": it.cls } : null;
        var ext = (it.href || "").indexOf("http") === 0 ? { target: "_blank", rel: "noopener" } : null;
        var aAttrs = Object.assign({ href: it.href }, clsAttr || {}, ext || {});
        return el("li", null, [el("a", Object.assign(aAttrs, { html: it.label }))]);
      });
      var col = document.createElement("details");
      col.className = "footer-col";
      col.setAttribute("open", "");
      var sum = document.createElement("summary");
      var h4 = document.createElement("h4");
      h4.innerHTML = g.heading;
      sum.appendChild(h4);
      var ul = document.createElement("ul");
      lis.forEach(function (li) { ul.appendChild(li); });
      col.appendChild(sum);
      col.appendChild(ul);
      return col;
    }));
    inner.appendChild(grid);

    // .footer-legal
    var legalKids = [];
    LEGAL.forEach(function (l, i) {
      legalKids.push(el("a", { href: l.href, text: l.label }));
      if (i < LEGAL.length - 1) legalKids.push(el("span", { "class": "footer-sep", "aria-hidden": "true", html: "&middot;" }));
    });
    inner.appendChild(el("div", { "class": "footer-legal", "aria-label": "Legal documents" }, legalKids));

    // .footer-bar with copy + social
    var copy = el("div", { "class": "footer-copy",
      html: '&copy; ' + new Date().getUTCFullYear() + ' KYE Protocol™. <a href="' + ax("legal.html") + '">Trademark policy &amp; legal FAQ &rarr;</a>'
    });
    var socials = el("div", { "class": "footer-social" }, SOCIAL.map(function (s) {
      return el("a", {
        "class": "footer-soc",
        href: s.href,
        target: "_blank",
        rel: "noopener",
        "aria-label": "KYE Protocol on " + s.label,
        title: s.label,
        html: s.svg
      });
    }));
    inner.appendChild(el("div", { "class": "footer-bar" }, [copy, socials]));

    // .footer-tm trademark notice
    inner.appendChild(el("div", { "class": "footer-tm", html: TM_NOTICE }));

    return el("footer", { "class": "kye-sub-footer", role: "contentinfo" }, [inner]);
  }

  function buildTopButton() {
    var btn = el("button", { "class": "kye-sub-top-btn", id: "kye-sub-top-btn", type: "button", "aria-label": "Back to top",
      text: "↑",
      onclick: function () { window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
    window.addEventListener("scroll", function () {
      if (window.scrollY > 320) btn.classList.add("is-visible");
      else btn.classList.remove("is-visible");
    }, { passive: true });
    return btn;
  }

  // §0 — the universal chrome is the SINGLE OWNER of the topbar +
  // footer on every subdomain. Any pre-existing local topbar / footer
  // is removed and replaced. The only opt-out is `<header
  // data-kye-keep-local-chrome>` (used by apps that need a custom
  // app-shell — currently none).
  function removeLocalChrome() {
    var sels = [
      "header.topbar:not(.kye-sub-topbar)",
      "header[role='banner']:not(.kye-sub-topbar):not([data-kye-keep-local-chrome])",
      "footer:not(.kye-sub-footer):not([data-kye-keep-local-chrome])"
    ];
    sels.forEach(function (sel) {
      var nodes = document.querySelectorAll(sel);
      nodes.forEach(function (n) {
        if (n.hasAttribute("data-kye-keep-local-chrome")) return;
        // Don't yank chrome inside iframes or dialog/modal wrappers.
        if (n.closest("dialog, [role='dialog'], iframe")) return;
        n.parentNode.removeChild(n);
      });
    });
  }

  function boot() {
    injectStyles();
    var scope = detectScope();
    var body = document.body;
    if (!body) return;
    removeLocalChrome();
    // Always inject universal topbar + drawer + footer + back-to-top.
    if (!document.querySelector(".kye-sub-topbar")) {
      body.insertBefore(buildTopbar(scope), body.firstChild);
    }
    if (!document.getElementById("kye-sub-drawer")) body.appendChild(buildDrawer());
    if (!document.querySelector(".kye-sub-footer")) body.appendChild(buildFooter());
    if (!document.getElementById("kye-sub-top-btn")) body.appendChild(buildTopButton());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
