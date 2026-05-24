/* Shared component factories for KYE Protocol™ public site.
 *
 * Background: every public/site/*.html page duplicates the top-bar
 * header, the universal footer (with the 16-mark trademark notice),
 * the scroll-top button, and the contact-modal markup inline. That
 * has caused real bugs — missing TMs, drifted nav links, the
 * legal.html page using the legacy `<header class="nav">` while
 * everything else uses `<header class="top-bar">`, etc.
 *
 * This module is the single source of truth for those chrome
 * components. Each factory takes an options object and returns the
 * canonical HTML string. mountKyeComponents() walks the DOM at
 * load time and rehydrates any element with a `data-kye-*` hook
 * with the canonical markup. Pages can ship the inline markup as
 * a "no-JS" fallback or just place an empty `<header data-kye-header>`
 * placeholder — both work.
 *
 * Usage in a page:
 *   <header data-kye-header data-active="developers"></header>
 *   <footer data-kye-footer></footer>
 *   <button data-kye-scroll-top></button>
 *   <!-- contact modal injected on first [data-contact-trigger] click -->
 */

// Top-bar nav: full surface organised into 6 visual groups via the
// `group` field. The kyeHeader render injects a thin divider between
// groups so the structure reads even on a single horizontal strip.
// Mobile (<1100px) collapses dividers; the strip horizontally scrolls.
//
// Group order: Protocol → Build → Compliance → Audience → Sector →
// Programme → Resources.

// Centralised statistics. Updated when the canonical contract grows.
// Pages reference these via <span data-kye-stat="schemas">115</span>;
// the inline number is the no-JS fallback, JS overwrites at load.
// Source-of-truth counts (audit-consistency.mjs cross-checks each):
//   schemas      → 254 main + 3 capability + 10 payments + 5 recovery = 272
//   fixtures     → walk private/specs/conformance/fixtures recursively
//   trademarks   → public/vocabulary/trademarks.json
//   profiles     → site canonical messaging: "10 canonical profiles
//                  + 23 rule packs + 17 sector packs + 17 dictionaries"
//   examples     → public/examples (canonical example payloads)
//   operations   → public OpenAPI operationId count
//   controls     → private/specs/compliance/control-mappings.md row count
// Bumped 2026-05-15 to reflect the post-migration architecture
// (Phase A audit-chain + Phase B handler shadow + 10 canonical agents).
const KYE_STATS = {
  schemas:    276,   // 254 main + 3 capability + 10 payments + 5 recovery + 4 §31 DGP
  examples:   286,   // public/examples canonical payloads (incl. 4 §31 DGP)
  profiles:    10,   // canonical profile count per site messaging
  fixtures:   133,   // conformance fixtures
  operations: 174,   // public OpenAPI operationIds
  controls:   289,   // control rows in control-mappings.md
};

const NAV_ITEMS = [
  // Surface hubs (7 public, NAMING.md §7) — these appear in the top-bar.
  // Each is the canonical entry point for one of the 7 public surfaces.
  // Admin Console is the 8th surface but EXCLUDED from public nav.
  { id: 'home',                href: './',                       label: 'Home',                                              icon: 'home',                    color: 'var(--color-brand-500)', group: 'surface' },
  { id: 'protocol',            href: 'protocol.html',            label: 'Protocol',                                          icon: 'architecture',            color: 'var(--color-brand-500)', group: 'protocol' },
  { id: 'gateway',             href: 'gateway.html',             label: 'Gateway',                                           icon: 'security',                color: '#6366f1', group: 'runtime' },
  { id: 'audit-pilot',         href: 'ai-agent-auditability.html', label: 'Audit Pilot',                                     icon: 'verified_user',           color: 'var(--color-brand-500)', group: 'surface' },
  // 'cloud' removed from public nav 2026-05-13 — KYE Cloud™ is reached
  // ONLY via the chrome Sign-in button. Per user directive: it must not
  // appear in either the top-bar or the drawer.
  { id: 'directory',           href: 'directory.html',           label: 'Directory',                                         icon: 'manage_search',           color: '#6366f1', group: 'directory' },
  { id: 'partner-rail',        href: 'partner-rail.html',        label: 'Partner Rail',                                      icon: 'group_work',              color: '#B47200', group: 'adopt' },
  // (KYE Admin Console™ at admin.kyeprotocol.com — owners-only, never in public nav)

  // Audit Pilot surface — depth-2 pages (Delegated Auditability rail; constitution doc 21)
  { id: 'ai-agent-auditability', href: 'ai-agent-auditability.html', label: 'AI-agent auditability',                          icon: 'verified_user',           color: 'var(--color-brand-500)', group: 'evidence' },
  { id: 'shadow-mode',         href: 'shadow-mode.html',         label: 'Shadow mode',                                       icon: 'visibility',              color: 'var(--color-brand-500)', group: 'evidence' },
  { id: 'financial-services',  href: 'financial-services.html',  label: 'Financial services',                                icon: 'account_balance',         color: 'var(--color-brand-500)', group: 'industries' },
  { id: 'pilot-apply',         href: 'pilot-apply.html',         label: 'Apply for a pilot',                                 icon: 'rocket_launch',           color: 'var(--color-brand-500)', group: 'adopt' },
  { id: 'evidence-pack-demo',  href: 'evidence-pack-demo.html',  label: 'Evidence Pack demo',                                icon: 'inventory_2',             color: 'var(--color-brand-500)', group: 'evidence' },

  // Protocol surface — depth-2 pages (NOT in top-bar; live in drawer).
  // Locked to PROTOCOL PRIMITIVES only after the 2026-05-14 consolidation:
  //   - "Action Admissibility" renamed (matches /action-admissibility.html
  //     + the KYE Action Admissibility™ trademark on the page body).
  //   - "Assurance Card" moved to audit-pilot group (it's an Assurance
  //     surface artefact, not a protocol primitive).
  //   - "Value" moved to audience group (role-targeted value-prop page).
  //   - "Whitepaper" moved to resources group (it's a resource).
  //   - "Agent Tool Pack™" + "Sector Switcher" added (first-class
  //     protocol artefacts that previously had no nav home).
  { id: 'concepts',            href: 'concepts.html',            label: 'Concepts',                                          icon: 'category',                color: '#00ACC1', group: 'protocol' },
  { id: 'continuity',          href: 'continuity.html',          label: 'Continuity',                                        icon: 'timeline',                color: 'var(--color-brand-500)', group: 'protocol' },
  { id: 'meaning-continuity',  href: 'meaning-continuity.html',  label: 'Meaning Continuity',                                icon: 'psychology',              color: '#6366f1', group: 'protocol' },
  { id: 'discoverability',     href: 'discoverability.html',     label: 'Discoverability',                                   icon: 'search',                  color: '#00ACC1', group: 'directory' },
  { id: 'ontology',            href: 'ontology.html',            label: 'Ontology',                                          icon: 'hub',                     color: 'var(--color-brand-500)', group: 'protocol' },
  { id: 'action-admissibility',href: 'action-admissibility.html',label: 'Action Admissibility',                              icon: 'fact_check',              color: '#B47200', group: 'protocol' },
  { id: 'formal-rules',        href: 'formal-rules.html',        label: 'Formal Rules',                                      icon: 'policy',                  color: '#B47200', group: 'protocol' },
  { id: 'operating-model',     href: 'operating-model.html',     label: 'Operating Model',                                   icon: 'route',                   color: '#00838F', group: 'protocol' },
  { id: 'agent-native',        href: 'agent-native.html',        label: 'Agent Tool Pack',                                   icon: 'extension',               color: '#6366f1', group: 'runtime' },
  { id: 'sector-switcher',     href: 'interactive/sector-switcher.html', label: 'Sector Switcher',                           icon: 'compare_arrows',          color: 'var(--color-brand-500)', group: 'runtime' },
  // §29 Profiles-Lite canonical surfaces — apex pages declared canonical
  // by the rule-pack-canonical / canonical-first CI gates. Each was
  // shipped previously but never reached the drawer; added 2026-05-15.
  { id: 'profiles',            href: 'profiles.html',            label: 'Profiles',                                          icon: 'category',                color: '#00838F', group: 'protocol' },
  { id: 'rule-packs',          href: 'rule-packs.html',          label: 'Rule packs',                                        icon: 'rule_folder',             color: '#B47200', group: 'protocol' },
  { id: 'dictionaries',        href: 'dictionaries.html',        label: 'Dictionaries',                                      icon: 'menu_book',               color: '#00ACC1', group: 'protocol' },
  { id: 'manifests',           href: 'manifests.html',           label: 'Manifests',                                         icon: 'inventory_2',             color: 'var(--color-brand-500)', group: 'protocol' },
  { id: 'event-driven',        href: 'event-driven.html',        label: 'Event-driven',                                      icon: 'bolt',                    color: 'var(--color-brand-500)', group: 'protocol' },
  { id: 'quiz',                href: 'quiz.html',                label: 'Quiz',                                              icon: 'quiz',                    color: 'var(--color-brand-500)', group: 'adopt' },
  { id: 'poc',                 href: 'poc.html',                 label: 'Apply for a PoC',                                   icon: 'rocket_launch',           color: 'var(--color-brand-500)', group: 'adopt' },
  // §29 KYE Rules Gateway™ runtime surface (deterministic profile + rule-
  // pack evaluator). Lives under build group — it's a runtime/build
  // surface, not a spec primitive.
  { id: 'rules-gateway',       href: 'rules-gateway.html',       label: 'Rules Gateway™',                                    icon: 'security',                color: '#6366f1', group: 'runtime' },
  // KYE Scenario & Approval Layer™ — pre-execution simulation + informed approval.
  { id: 'solutions-scenario-testing', href: 'solutions/scenario-testing.html', label: 'Scenario Testing™',                 icon: 'science',                 color: 'var(--color-brand-500)', group: 'evidence' },
  { id: 'solutions-informed-approval', href: 'solutions/informed-approval.html', label: 'Approval Briefs™',                  icon: 'verified_user',           color: 'var(--color-brand-500)', group: 'evidence' },
  { id: 'solutions-reality-coupling', href: 'solutions/reality-coupling.html', label: 'Reality Coupling™',                 icon: 'compass_calibration',     color: 'var(--color-brand-500)', group: 'evidence' },
  // 'solutions-consultants' REMOVED 2026-05-19 — duplicated `role-consultant`
  // (audience group, top-bar persona hub). §0 zero-competing-systems.
  // 'Consultants' surface is reachable via `role-consultant` (drawer →
  // By role + top-bar hub) and via the Consultant Marketplace below
  // (distinct page).
  { id: 'marketplace-consultants',   href: 'marketplace/consultants.html',   label: 'Consultant Marketplace™',              icon: 'storefront',              color: 'var(--color-brand-500)', group: 'ecosystem' },
  // Edge Governance — new protocol-level capability for offline /
  // degraded / disconnected deployment environments (drones, robots,
  // industrial, field, defence, branch systems). Lives under the
  // protocol group as a deployment mode alongside State Library + Reality
  // Coupling.
  { id: 'edge-governance',           href: 'https://edge.kyeprotocol.com/',   label: 'Edge Governance',                      icon: 'sensors',                 color: 'var(--color-brand-500)', group: 'protocol' },
  // §36 KYE GovernedUI™ — ONE entry per surface (user audit 2026-05-
  // 19: zero duplication, grouping logic must hold). Modules + pricing
  // are reachable from the landing page, not separate drawer entries.
  { id: 'governed-ui',         href: 'governed-ui.html',                 label: 'GovernedUI™',                                       icon: 'tune',                    color: 'var(--color-brand-500)', group: 'runtime' },
  // The KYE Thesis — the canonical "from KYC/KYB/KYA to KYE" story
  // (categories verify → protocols govern). Discoverable from the
  // home page CTA + the drawer + the breadcrumbs of every protocol-
  // group page.
  { id: 'thesis',              href: 'thesis.html',              label: 'The KYE Thesis',                                    icon: 'menu_book',               color: 'var(--color-brand-500)', group: 'protocol' },
  // §0.3 — "the protocol governs itself". The page renders the live
  // signed transparency log + the patent-safe envelope verifier + the
  // coverage map. Distinct from /trust.html (procurement-grade trust
  // center) and /trust-self-audit.html (fixture verifier) — this is
  // the canonical "self-governance" claim surface.
  { id: 'self-governance',     href: 'self-governance.html',     label: 'Self-Governance',                                   icon: 'verified',                color: 'var(--color-brand-500)', group: 'evidence' },
  // Trademarks lives in the footer (FOOTER_GROUPS · Company) — it does
  // not need a drawer entry. The previous {id:'trademarks', group:'company'}
  // node was the sole 'company'-group entry in the drawer and rendered
  // a 1-item column ("waste of space" — user audit 2026-05-23); removed
  // along with the now-empty 'company' GROUP_LABELS row below.
  // Cross-cutting — kept here as bridge entries to other surfaces.
  { id: 'assurance-card',      href: 'assurance-card.html',      label: 'Assurance Card',                                    icon: 'badge',                   color: 'var(--color-brand-500)', group: 'evidence' },
  { id: 'value',               href: 'value.html',               label: 'Value',                                             icon: 'auto_graph',              color: 'var(--color-brand-500)', group: 'audience' },
  { id: 'whitepaper',          href: 'whitepaper.html',          label: 'Whitepaper',                                        icon: 'menu_book',               color: '#00838F', group: 'protocol' },

  // Build — technical entry points for implementing against the protocol
  { id: 'build',               href: 'build.html',               label: 'Build',                                             icon: 'construction',            color: 'var(--color-brand-500)', group: 'runtime' },
  // Developer portal is its own subdomain — dev.kyeprotocol.com.
  { id: 'sandbox',             href: 'https://sandbox.kyeprotocol.com/', label: 'Sandbox',                                 icon: 'science',                 color: 'var(--color-brand-500)', group: 'runtime' },

  // Ecosystem — what's already built and available on top of the protocol
  { id: 'ecosystem',           href: 'ecosystem.html',           label: 'Ecosystem',                                         icon: 'hub',                     color: 'var(--color-brand-500)', group: 'ecosystem' },
  { id: 'wallet',              href: 'apps.html#wallet',         label: 'Wallet',                                            icon: 'account_balance_wallet',  color: 'var(--color-brand-500)', group: 'ecosystem' },
  { id: 'mcp',                 href: 'mcp.html',                 label: 'MCP',                                               icon: 'smart_toy',               color: '#8E24AA', group: 'runtime' },
  { id: 'connectors',          href: 'connectors.html',          label: 'Connectors',                                        icon: 'extension',               color: '#FF6D00', group: 'directory' },
  { id: 'connector-profiles',  href: 'connector-profiles.html',  label: 'Connector Profiles',                                icon: 'grid_view',               color: '#00ACC1', group: 'directory' },
  // Apps, plugins, widgets repointed to their dedicated subdomains
  // (constitution §0 — one canonical surface per concern). Apex
  // mirrors for /widgets.html + /edge-governance.html were DELETED
  // 2026-05-14; _redirects at the apex root sends any stale link to
  // the canonical subdomain.
  { id: 'widgets',             href: 'https://widgets.kyeprotocol.com/', label: 'Widgets',                                  icon: 'widgets',                 color: 'var(--color-brand-500)', group: 'ecosystem' },
  { id: 'oss',                 href: 'https://oss.kyeprotocol.com/',     label: 'Open source',                              icon: 'code_blocks',             color: 'var(--color-brand-500)', group: 'ecosystem' },
  // Rule Pack Marketplace™ — Phase 9 surface (shipped 2026-05-15).
  // marketplace/consultants is already wired above; these two complete
  // the marketplace trio (landing + rule-pack catalogue).
  { id: 'marketplace',         href: 'marketplace/index.html',           label: 'Rule Pack Marketplace™',                   icon: 'storefront',              color: 'var(--color-brand-500)', group: 'ecosystem' },
  { id: 'marketplace-rule-packs', href: 'marketplace/rule-packs.html',   label: 'Marketplace rule packs',                   icon: 'inventory',               color: 'var(--color-brand-500)', group: 'ecosystem' },
  // §28 CKAN Open Data Portal Rail — apex solutions page + connector
  // page + consultant package. Shipped previously but never reached
  // the drawer; added 2026-05-15.
  { id: 'open-data-portals',   href: 'solutions/open-data-portals.html', label: 'Open Data Portals',                        icon: 'public',                  color: '#00838F', group: 'ecosystem' },
  { id: 'connector-ckan',      href: 'connectors/ckan.html',             label: 'CKAN connector',                           icon: 'cable',                   color: '#FF6D00', group: 'directory' },
  { id: 'consultant-ckan',     href: 'consultants/ckan.html',            label: 'CKAN consultant package',                  icon: 'support_agent',           color: '#34A853', group: 'adopt' },

  // Compliance
  { id: 'trust',               href: 'trust.html',               label: 'Self-audit',                                        icon: 'gpp_good',                color: 'var(--color-brand-500)', group: 'evidence' },
  { id: 'compliance',          href: 'compliance.html',          label: 'Compliance',                                        icon: 'rule',                    color: '#6366f1', group: 'compliance' },
  { id: 'frameworks',          href: 'frameworks.html',          label: 'Frameworks',                                        icon: 'fact_check',              color: '#6366f1', group: 'compliance' },
  { id: 'regulatory-coverage', href: 'regulatory-coverage.html', label: 'Regulatory coverage',                               icon: 'verified',                color: '#6366f1', group: 'compliance' },
  { id: 'oscal',               href: 'oscal.html',               label: 'OSCAL',                                             icon: 'integration_instructions',color: '#6366f1', group: 'compliance' },
  { id: 'compliance-card',     href: 'compliance-card.html',     label: 'Compliance card',                                   icon: 'badge',                   color: '#009688', group: 'compliance' },
  { id: 'risk',                href: 'risk.html',                label: 'Risk',                                              icon: 'shield',                  color: '#C5221F', group: 'compliance' },
  { id: 'readiness',           href: 'readiness.html',           label: 'Readiness',                                         icon: 'checklist',               color: 'var(--color-brand-500)', group: 'compliance' },

  // By role — stakeholder-first top-bar grouping (locked 2026-05-14
  // per user direction). One distinct entry per stakeholder so the
  // top bar reads as 6 personas instead of one "By role" pivot. Each
  // entry maps to the canonical landing page for that persona.
  { id: 'role-buyer',          href: 'buyers.html',                              label: 'Buyer',          icon: 'shopping_cart',        color: '#B47200', group: 'audience' },
  { id: 'role-auditor',        href: 'auditors.html',                            label: 'Auditor',        icon: 'fact_check',           color: '#1A73E8', group: 'audience' },
  { id: 'role-regulator',      href: 'regulators.html',                          label: 'Regulator',      icon: 'gavel',                color: '#5F6368', group: 'audience' },
  { id: 'role-developer',      href: 'https://dev.kyeprotocol.com/',             label: 'Developer',      icon: 'terminal',             color: '#6366f1', group: 'audience' },
  { id: 'role-consultant',     href: 'solutions/consultants.html',               label: 'Consultant',     icon: 'support_agent',        color: '#34A853', group: 'audience' },
  { id: 'role-partner',        href: 'partners.html',                            label: 'Partner',        icon: 'group_work',           color: '#F4B400', group: 'audience' },
  // Legacy 'buyers' compatibility shim removed 2026-05-15 — was
  // creating a duplicate "Buyer" entry in the BY ROLE drawer
  // (§0 violation). The one page that still used data-active="buyers"
  // (public/site/buyers.html) has been migrated to data-active="role-buyer".

  // By industry — coherent set: each entry is a named industry / regulated
  // market / consequential use case (not an umbrella). Index pages
  // `sectors.html` + `usecases.html` moved to `resources` (they ARE
  // directory indexes, not industry entries). User audit 2026-05-19:
  // "sovereign ai is under sectors, this doesnt make sense" — the
  // previous group mixed indexes with instances which created visual
  // mishmash. Now: indexes live in Resources, instances live in By
  // industry.
  { id: 'sovereign-ai',        href: 'sovereign-ai.html',        label: 'Sovereign AI',                                      icon: 'public',                  color: '#6366f1', group: 'industries' },
  { id: 'open-banking',        href: 'open-banking.html',        label: 'Open Banking',                                      icon: 'payments',                color: '#FF6D00', group: 'industries' },
  { id: 'clinical-ai',         href: 'clinical-ai.html',         label: 'Clinical AI',                                       icon: 'clinical_notes',          color: '#0F9D58', group: 'industries' },
  { id: 'agent-purchasing',    href: 'agent-purchasing.html',    label: 'Agent Purchasing',                                  icon: 'credit_card',             color: '#F4B400', group: 'industries' },
  // Index pages (directory of all industries / all use cases) live in
  // Resources alongside Sales deck / Glossary / Demos.
  { id: 'sectors',             href: 'sectors.html',             label: 'All industries',                                    icon: 'apartment',               color: '#5F6368', group: 'industries' },
  { id: 'usecases',            href: 'usecases.html',            label: 'All use cases',                                     icon: 'lightbulb',               color: '#F4B400', group: 'industries' },

  // Programme
  { id: 'engage',              href: 'engage.html',              label: 'Engage',                                            icon: 'handshake',               color: 'var(--color-brand-500)', group: 'adopt' },
  { id: 'expert-wall',         href: 'expert-wall.html',         label: 'Expert wall',                                       icon: 'forum',                   color: '#6366f1', group: 'adopt' },
  { id: 'partners',            href: 'partners.html',            label: 'Partners',                                          icon: 'group_work',              color: 'var(--color-brand-500)', group: 'adopt' },
  { id: 'certification',       href: 'certification.html',       label: 'Certification',                                     icon: 'workspace_premium',       color: '#B47200', group: 'adopt' },
  { id: 'training',            href: 'training.html',            label: 'Training',                                          icon: 'school',                  color: '#6366f1', group: 'adopt' },
  { id: 'working-groups',      href: 'working-groups.html',      label: 'Working groups',                                    icon: 'groups',                  color: '#00ACC1', group: 'adopt' },

  // Resources
  { id: 'demos',               href: 'demos.html',               label: 'Demos',                                             icon: 'play_circle',             color: '#EA4335', group: 'adopt' },
  { id: 'glossary',            href: 'glossary.html',            label: 'Glossary',                                          icon: 'book_2',                  color: '#5F6368', group: 'protocol' },
  { id: 'deck',                href: 'deck.html',                label: 'Sales deck',                                        icon: 'slideshow',               color: 'var(--color-brand-500)', group: 'adopt' },
];

// The full trademark list moved to /trademarks.html — rendered dynamically
// from public/vocabulary/trademarks.json (the SSOT). The footer now carries
// a single-line short notice + link. The full 56-mark blob lived here
// until 2026-05-14 (user audit: "all long list of trademarks below footer
// still showing must be fixed").
const TM_NOTICE_SHORT =
  'KYE™, KYE Protocol™, Know Your Entity™ and the full KYE family of marks ' +
  'are trademarks of the KYE Protocol™ project. ' +
  '<a href="trademarks.html" style="text-decoration:underline">See the full list &rarr;</a>';

const TM_NOTICE_FULL =
  'KYE™, ' +
  'KYE Protocol™, ' +
  'Know Your Entity™, ' +
  'Authority Finality™, ' +
  'KYE Chain of Authority™, ' +
  'Authority Graph™, ' +
  'Decision Map™, ' +
  'Evidence Pack™, ' +
  'Evidence Graph™, ' +
  'Blast Radius Map™, ' +
  'Compliance Map™, ' +
  'KYE Compliance Mapping Rail™, ' +
  'KYE Cloud Gateway™, ' +
  'KYE Reference Gateway™, ' +
  'KYE Runtime Gateway™, ' +
  'KYE Conformant™, ' +
  'KYE Certified™, ' +
  'KYE Self-Tested™, ' +
  'KYE Self-Attested™, ' +
  'KYE Sovereign AI Profile™, ' +
  'KYE Public Sector Profile™, ' +
  'KYE Cross-Agency Delegation Profile™, ' +
  'KYE Government API Authority Profile™, ' +
  'KYE Authority Wallet™, ' +
  'KYE Connector Hub™, ' +
  'KYE Connector Profiles™, ' +
  'KYE App Store™, ' +
  'KYE Plugin Marketplace™, ' +
  'KYE™ MCP Server, ' +
  'KYE Signal Bus™, ' +
  'KYE Continuity Profile™, ' +
  'KYE Meaning Continuity™, ' +
  'KYE Meaning Continuity Engine™, ' +
  'KYE Meaning Drift Monitor™, ' +
  'KYE Handoff Trace Viewer™, ' +
  'KYE Meaning Evidence Pack™, ' +
  'KYE Reconfirmation Flow™, ' +
  'Authority Continuity™, ' +
  'Agency Continuity™, ' +
  'Continuity Decision Map™, ' +
  'Continuity Evidence Pack™, ' +
  'Delegated Agency Graph™, ' +
  'KYE Continuity Gateway™, ' +
  'KYE Intent Trace App™, ' +
  'KYE Agency Drift Monitor™, ' +
  'KYE Discoverability Profile™, ' +
  'KYE Authority Directory™, ' +
  'KYE Discovery Console™, ' +
  'KYE Authority Path Finder™, ' +
  'KYE Evidence Finder™, ' +
  'KYE Connector Discovery Hub™, ' +
  'KYE Consultant Programme™, ' +
  'KYE Consultant Toolkit™, ' +
  'KYE Consultant Marketplace™, and ' +
  'KYE Marketplace™ ' +
  'are trademarks of the KYE Protocol™ project.';

export function kyeBrand() {
  // Brand wordmark — unified text block "KYE Protocol™" in a single
  // font and size so the wordmark reads as one mark, not as
  // image+text+symbol. The earlier PNG-asset rendering of "KYE"
  // Canonical single-block wordmark (2026-05-15): "KYE Protocol™" is
  // ONE text node inside ONE span. No inner ™ element, no per-glyph
  // styling, no margin manipulation. The ™ is the unicode glyph
  // (U+2122) and inherits font from .brand-wordmark. Every surface
  // (chrome, oss, widgets, etc.) uses this same canonical shape.
  // §0 — Zero Competing Systems applied to the brand mark.
  return `
    <a href="https://kyeprotocol.com/" class="brand" aria-label="KYE Protocol™ home">
      <span class="brand-wordmark">KYE Protocol™</span>
    </a>`;
}

// GROUP_LABELS — the canonical node taxonomy (redesigned 2026-05-21 per
// user direction: "menu/footer 100x — logical, canonical, nodes").
//
// ONE node graph, three projections. Every NAV_ITEM carries exactly one
// `group`. The footer renders the 8 product RAILS; the drawer renders
// the 8 rails + the 2 cross-cut VIEWS; the top bar renders the role view.
//
// The 8 product rails (single classification axis — "which capability
// does this page document?"), locked by INFORMATION-ARCHITECTURE.md §2:
//   protocol   = the kernel / spec primitives
//   runtime    = the surfaces that EXECUTE the protocol
//   evidence   = Evidence & Replay — auditability + proof
//   directory  = discovery — find entities, connectors, listings
//   ecosystem  = what is BUILT ON TOP (marketplace, widgets, oss)
//   adopt      = how you ENGAGE — pilot, programme, training, partners
//   compliance = regulatory frameworks + posture
//   company    = brand + legal
// The 2 cross-cut views (NOT footer columns — top bar + drawer only):
//   audience   = WHO you are (persona)
//   industries = WHICH industry / market
// JS preserves object insertion order — this list IS the drawer order.
const GROUP_LABELS = {
  protocol:    'Protocol',
  runtime:     'Runtime',
  evidence:    'Evidence & Replay',
  directory:   'Directory',
  ecosystem:   'Ecosystem',
  adopt:       'Adopt',
  compliance:  'Compliance',
  // 'company' removed 2026-05-23 — its sole entry (Trademarks) lives in
  // the footer's Company column; a 1-item drawer column wasted space.
  audience:    'By role',
  industries:  'By industry',
};


// Top-bar hubs: one canonical entry per group + Home. The full 47-item
// list lives in the off-canvas drawer (opened by the "All sections"
// button). 47 items don't fit in a desktop top bar, and rendering them
// behind a hidden horizontal scrollbar makes the rest invisible — the
// previous behaviour. Hub-only on the strip; full-list in the drawer.
// Top-bar hubs (7 PUBLIC) — locked by NAMING.md §7. One per surface.
// Admin Console is the 8th surface but is DELIBERATELY EXCLUDED — owners
// visit admin.<apex> directly. NEVER in any public nav (NAMING.md §3 #8).
// Sandbox is part of Developer Tools (NAMING.md §3 footnote).
// "Buyers" / "By role" / sector pages live only in the drawer.
// 7 PUBLIC HUBS — locked by NAMING.md §7 (amended 2026-05-12).
// Swap: 'cloud' OUT, 'audit-pilot' IN. KYE Cloud™ remains the §3 surface #3,
// reached from the chrome `Sign in →` button, the drawer, and the footer.
// The top-bar leads with `audit-pilot` because KYE Delegated Auditability™
// is the documented entry-point (see constitution doc 21).
// Top-bar hubs — stakeholder-first (locked 2026-05-14 per user direction).
// One Home + 6 stakeholders. Every other surface (Protocol, Gateway, MCP,
// Audit Pilot, Directory, Partner Rail, Developer Tools, Compliance, etc.)
// is still reachable via the off-canvas drawer ("All sections") + footer.
const TOP_BAR_HUB_IDS = new Set([
  'home',             // → /
  'role-buyer',       // → buyers.html
  'role-auditor',     // → auditors.html
  'role-regulator',   // → regulators.html
  'role-developer',   // → dev.kyeprotocol.com
  'role-consultant',  // → solutions/consultants.html
  'role-partner',     // → partners.html
]);

export function kyeHeader({ active = '' } = {}) {
  // Group-aware highlight: pages set data-active to specific page ids
  // (e.g. "concepts", "developers", "apps") that aren't in the trimmed
  // 8-hub top bar. Resolve the active page's GROUP and light up that
  // group's hub. Without this, ~50 pages render with no top-bar highlight.
  const activeGroup = NAV_ITEMS.find(n => n.id === active)?.group;
  const parts = [];
  for (const n of NAV_ITEMS) {
    if (!TOP_BAR_HUB_IDS.has(n.id)) continue;
    const isActive = n.id === active || (activeGroup && n.group === activeGroup);
    const cls = isActive ? 'tb-link is-active' : 'tb-link';
    const href = rootRel(n.href);
    parts.push(`<a href="${href}" class="${cls}" data-tb="${n.id}" data-group="${n.group || ''}"><span class="ms">${n.icon}</span><span class="lbl">${n.label}</span></a>`);
  }
  const links = parts.join('\n      ');
  return `
  <div class="container top-bar-inner">
    ${kyeBrand()}
    <nav class="top-bar-nav" aria-label="Primary">
      ${links}
    </nav>
    <div class="top-bar-actions">
      <a class="tb-cta" href="https://github.com/KYE-Protocol" target="_blank" rel="noopener" aria-label="GitHub repository">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="16" height="16"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg><span>GitHub</span>
      </a>
      <a class="signin-btn" href="https://app.kyeprotocol.com/" rel="noopener" aria-label="Sign in to KYE Cloud">
        <span class="ms" aria-hidden="true">key</span><span>Sign in</span>
      </a>
      <button class="theme-toggle" type="button" aria-label="Toggle dark / light theme" data-theme-toggle>
        <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="22" height="22"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>
        <svg class="icon-sun"  viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="22" height="22"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
      </button>
      <button class="drawer-toggle" type="button" aria-label="Open all sections" data-drawer-toggle aria-expanded="false" aria-controls="kye-nav-drawer">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="22" height="22"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        <span class="drawer-toggle-label">Menu</span>
      </button>
    </div>
  </div>`;
}

// Off-canvas drawer with the full grouped 47-item nav. Always rendered
// (on desktop AND mobile) so every section is one tap away.
// Drawer renders each NAV_ITEMS group as a collapsible <details>
// section so the mobile drawer is short by default — one tap to expand
// the group you care about. The `surface` group (top-bar hubs) stays
// pinned at the top, always expanded. The active page's group also
// auto-expands.
export function kyeDrawer({ active = '' } = {}) {
  const activeGroup = NAV_ITEMS.find(n => n.id === active)?.group;
  const byGroup = new Map();
  for (const n of NAV_ITEMS) {
    if (!byGroup.has(n.group)) byGroup.set(n.group, []);
    byGroup.get(n.group).push(n);
  }
  const renderLink = (n) => {
    const cls = n.id === active ? 'tb-link is-active' : 'tb-link';
    const href = rootRel(n.href);
    return `<a href="${href}" class="${cls}" data-tb="${n.id}" data-group="${n.group || ''}"><span class="ms">${n.icon}</span><span class="lbl">${n.label}</span></a>`;
  };
  const sections = [];
  // Surface hubs first, always visible (no <details>)
  const surfaces = byGroup.get('surface') || [];
  if (surfaces.length) {
    sections.push(`<div class="tb-drawer-section tb-drawer-surfaces">${surfaces.map(renderLink).join('')}</div>`);
  }
  // Every other group as a collapsible <details>
  for (const [group, items] of byGroup) {
    if (group === 'surface') continue;
    const label = GROUP_LABELS[group];
    if (!label) continue;
    const open = group === activeGroup ? ' open' : '';
    sections.push(`
      <details class="tb-drawer-section tb-drawer-group"${open}>
        <summary><span class="tb-group-label">${label}</span><span class="ms tb-group-chev" aria-hidden="true">expand_more</span></summary>
        <div class="tb-drawer-group-body">${items.map(renderLink).join('')}</div>
      </details>`);
  }
  return `
  <aside id="kye-nav-drawer" class="top-bar-drawer" role="navigation" aria-label="Menu" aria-hidden="true">
    <div class="top-bar-drawer-header">
      <span class="top-bar-drawer-title">Menu</span>
      <button class="drawer-close" type="button" aria-label="Close navigation drawer" data-drawer-close>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="22" height="22"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <div class="top-bar-drawer-body">
      ${sections.join('\n      ')}
    </div>
  </aside>
  <div class="top-bar-drawer-backdrop" data-drawer-backdrop aria-hidden="true"></div>`;
}

// Footer column structure: 9 clean groups
//   Protocol · Profiles · Build · Ecosystem · Compliance · By role ·
//   Programme · Resources · Site
// Naming convention (zero inconsistency):
//   - Trademarked names keep their canonical form with ™
//     (e.g., "KYE Continuity Profile™", "AI System Compliance Card™").
//   - Acronyms remain ALL-CAPS ("OSCAL", "FAQ", "AI", "MCP", "CIO").
//   - Recognized-standard / proper-noun product names keep Title Case
//     ("Open Banking", "Sovereign AI", "Agent Purchasing").
//   - Every other label is sentence case (first word capitalised only).
// Footer groups — LOCKED to the seven NAMING.md rails (INFORMATION-
// ARCHITECTURE.md §2 "7 + 7 rule"). Each column = one rail. No more
// surface or intent labels here — those live in the top-bar.
// (Previous 9-column intent-mix retired 2026-05-12.)
// Labels are short, navigational, sentence-case. No explanations,
// no parentheticals, no counts, no "overview" / "spec" suffixes,
// no leading "KYE " or trailing "™" — trademarks are claimed once on
// first prominent use elsewhere on the page; the footer is a nav index,
// not first use.
const FOOTER_GROUPS = [
  // Footer = the 8 product RAILS, in canonical order (INFORMATION-
  // ARCHITECTURE.md §2, amended 2026-05-21 to lock 8 columns: the 7
  // rails + Company). Each column carries up to 7 of its rail's nodes;
  // the full rail is one click away in the drawer. The two cross-cut
  // views (By role, By industry) are NOT footer columns — they live in
  // the top bar + drawer. Redesigned 2026-05-21 per user direction:
  // every column is now the SAME classification axis (a product rail).
  {
    heading: 'Protocol',
    items: [
      { href: 'protocol.html',             label: 'Protocol' },
      { href: 'concepts.html',             label: 'Concepts' },
      { href: 'profiles.html',             label: 'Profiles' },
      { href: 'rule-packs.html',           label: 'Rule packs' },
      { href: 'operating-model.html',      label: 'Operating Model' },
      { href: 'action-admissibility.html', label: 'Action Admissibility' },
      { href: 'whitepaper.html',           label: 'Whitepaper' },
    ],
  },
  {
    heading: 'Runtime',
    items: [
      { href: 'gateway.html',       label: 'Gateway' },
      { href: 'governed-ui.html',   label: 'GovernedUI&trade;' },
      { href: 'rules-gateway.html', label: 'Rules Gateway&trade;' },
      { href: 'agent-native.html',  label: 'Agent Tool Pack' },
      { href: 'mcp.html',           label: 'MCP' },
      { href: 'https://sandbox.kyeprotocol.com/', label: 'Sandbox &#8599;' },
      { href: 'build.html',         label: 'Build' },
    ],
  },
  {
    heading: 'Evidence &amp; Replay',
    items: [
      { href: 'ai-agent-auditability.html',       label: 'AI-agent auditability' },
      { href: 'evidence-pack-demo.html',          label: 'Evidence Pack demo' },
      { href: 'solutions/scenario-testing.html',  label: 'Scenario Testing&trade;' },
      { href: 'solutions/informed-approval.html', label: 'Approval Briefs&trade;' },
      { href: 'solutions/reality-coupling.html',  label: 'Reality Coupling&trade;' },
      { href: 'assurance-card.html',              label: 'Assurance Card' },
      { href: 'trust.html',                       label: 'Self-audit' },
    ],
  },
  {
    heading: 'Directory',
    items: [
      { href: 'directory.html',           label: 'Directory' },
      { href: 'discoverability.html',     label: 'Discoverability' },
      { href: 'connectors.html',          label: 'Connectors' },
      { href: 'connector-profiles.html',  label: 'Connector Profiles' },
      { href: 'connectors/ckan.html',     label: 'CKAN connector' },
    ],
  },
  {
    heading: 'Ecosystem',
    items: [
      { href: 'ecosystem.html',                  label: 'Ecosystem' },
      { href: 'marketplace/index.html',          label: 'Rule Pack Marketplace&trade;' },
      { href: 'marketplace/consultants.html',    label: 'Consultant Marketplace&trade;' },
      { href: 'solutions/open-data-portals.html',label: 'Open Data Portals' },
      { href: 'https://widgets.kyeprotocol.com/',label: 'Widgets &#8599;' },
      { href: 'https://oss.kyeprotocol.com/',    label: 'Open source &#8599;' },
      { href: 'https://dev.kyeprotocol.com/',    label: 'Developer portal &#8599;' },
    ],
  },
  {
    heading: 'Adopt',
    items: [
      { href: 'pilot-apply.html',   label: 'Apply for a pilot', cls: 'footer-cta-primary' },
      { href: 'poc.html',           label: 'Apply for a PoC' },
      { href: 'engage.html',        label: 'Engagement programme' },
      { href: 'expert-wall.html',   label: 'Expert wall' },
      { href: 'training.html',      label: 'Training' },
      { href: 'certification.html', label: 'Certification' },
      { href: 'partner-rail.html',  label: 'Partner Rail' },
    ],
  },
  {
    heading: 'Compliance',
    items: [
      { href: 'compliance.html',      label: 'Compliance' },
      { href: 'frameworks.html',      label: 'Frameworks' },
      { href: 'oscal.html',           label: 'OSCAL' },
      { href: 'compliance-card.html', label: 'Compliance Card' },
      { href: 'risk.html',            label: 'Risk' },
      { href: 'readiness.html',       label: 'Readiness' },
    ],
  },
  {
    // 8th column — Company. Brand + legal index. Locked into §2 by the
    // 2026-05-21 amendment (7 rails + Company = 8).
    heading: 'Company',
    items: [
      { href: 'press.html',                  label: 'Press kit' },
      { href: 'brandkit.html',               label: 'Brand kit' },
      { href: 'trademarks.html',             label: 'Trademarks' },
      { href: 'legal/tos.html',              label: 'Terms of Service' },
      { href: 'legal/privacy.html',          label: 'Privacy Policy' },
      { href: 'legal-faq.html',              label: 'Legal FAQ' },
      { href: 'mailto:info@kyeprotocol.com', label: 'Contact us' },
    ],
  },
];

// Root-relative href normaliser. User audit 2026-05-19:
// "/governed-ui/governed-ui.html 404" — a relative href like
// `governed-ui.html` resolves against the current path so it 404s
// from any depth-2 page. Prefixing every internal href with `/`
// makes resolution path-independent. Pass-through for external
// (http://, https://) and anchor (#) links.
export function rootRel(href) {
  if (!href) return href;
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  if (href.startsWith('mailto:') || href.startsWith('tel:')) return href;
  if (href.startsWith('#')) return href;
  if (href.startsWith('/')) return href;
  if (href.startsWith('./')) return '/' + href.slice(2);
  return '/' + href;
}

export function kyeFooter({ groups = null } = {}) {
  const all = groups || FOOTER_GROUPS;
  // Each group renders as a <details> on mobile (collapsible) and as
  // a normal section on desktop (CSS unwraps the disclosure widget).
  // Default open on the first group so the footer doesn't read "empty"
  // at first paint.
  const groupsHtml = all.map((g, idx) => {
    const lis = g.items.map(l => {
      const attrs = l.attrs ? ` ${l.attrs}` : '';
      const ext   = (l.href || '').startsWith('http') ? ' target="_blank" rel="noopener"' : '';
      const cls   = l.cls ? ` class="${l.cls}"` : '';
      const href  = rootRel(l.href);
      return `<li><a href="${href}"${cls}${ext}${attrs}>${l.label}</a></li>`;
    }).join('');
    // Defaults: all open on desktop (familiar full-grid first paint),
    // only the first open on mobile (saves ~5 screens of scroll). The
    // <details> elements remain collapsible at every breakpoint for
    // a11y, controlled by the user post-paint. Footer-init script in
    // main.js closes groups 2-7 on initial load when matchMedia hits
    // mobile so the markup default stays declarative.
    const open = ' open';
    return `
      <details class="footer-col"${open}>
        <summary><h4>${g.heading}</h4></summary>
        <ul>${lis}</ul>
      </details>`;
  }).join('');
  // Footer renders only the 7 rail columns + the legal bar. The
  // former "secondary links" row was retired — secondary surfaces
  // (engage / expert wall / sectors / by-role / docs / etc.) live
  // in the rail columns or the "All sections" drawer; duplicating
  // them in a thin pill row below the columns created link-soup and
  // violated the spirit of U6 (≤3 related links).
  return `
  <div class="container footer-inner">
    <div class="footer-intro" role="note">
      <span class="footer-intro-eyebrow">Browse by topic</span>
      <span class="footer-intro-aside">Looking for a product? The top bar has the 7 surfaces &mdash; Home, Protocol, Gateway, Audit Pilot, Directory, Partner Rail and Dev Tools.</span>
    </div>
    <div class="footer-grid">${groupsHtml}</div>
    <div class="footer-legal" aria-label="Legal documents">
      <a href="legal/tos.html">Terms of Service</a>
      <span class="footer-sep" aria-hidden="true">&middot;</span>
      <a href="legal/privacy.html">Privacy Policy</a>
      <span class="footer-sep" aria-hidden="true">&middot;</span>
      <a href="legal/aup.html">Acceptable Use Policy</a>
      <span class="footer-sep" aria-hidden="true">&middot;</span>
      <a href="legal/dpa.html">Data Processing Addendum</a>
      <span class="footer-sep" aria-hidden="true">&middot;</span>
      <a href="legal/sub-processors.html">Sub-processors</a>
    </div>
    <div class="footer-bar">
      <div class="footer-copy">&copy; <span data-kye-year></span> KYE Protocol™. <a href="legal.html">Trademark policy &amp; legal FAQ &rarr;</a></div>
      <div class="footer-social">
        <a href="https://github.com/KYE-Protocol" target="_blank" rel="noopener" class="footer-soc" aria-label="KYE Protocol on GitHub" title="GitHub">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="18" height="18"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.27-1.69-1.27-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.69 1.25 3.34.96.1-.74.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18.91-.25 1.89-.38 2.86-.38.97 0 1.95.13 2.86.38 2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.79.56C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5z"/></svg>
        </a>
        <a href="https://x.com/kyeprotocol" target="_blank" rel="noopener" class="footer-soc" aria-label="KYE Protocol on X" title="X (Twitter)">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="16" height="16"><path d="M18.244 2H21.5l-7.5 8.57L23 22h-6.84l-5.36-7.01L4.6 22H1.34l8.02-9.16L1 2h7.01l4.84 6.4L18.244 2zm-1.2 18h1.81L7.05 4H5.13l11.91 16z"/></svg>
        </a>
        <a href="https://www.linkedin.com/company/kye-protocol" target="_blank" rel="noopener" class="footer-soc" aria-label="KYE Protocol on LinkedIn" title="LinkedIn">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" width="18" height="18"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.61 0 4.27 2.38 4.27 5.47v6.27zM5.34 7.43A2.06 2.06 0 113.28 5.37a2.06 2.06 0 012.06 2.06zm-1.78 13.02h3.56V9H3.56v11.45zM22.23 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.46c.98 0 1.77-.77 1.77-1.72V1.72C24 .77 23.21 0 22.23 0z"/></svg>
        </a>
        <a href="https://huggingface.co/KYE-Protocol" target="_blank" rel="noopener" class="footer-soc" aria-label="KYE Protocol on Hugging Face" title="Hugging Face">
          <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><text x="12" y="18" text-anchor="middle" font-size="18" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">🤗</text></svg>
        </a>
      </div>
    </div>
    <div class="footer-tm">${TM_NOTICE_SHORT}</div>
  </div>`;
}

export function kyeScrollTop() {
  return `<svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
    <circle class="ring-bg" cx="26" cy="26" r="22" />
    <circle class="ring-progress" id="scroll-top-progress" cx="26" cy="26" r="22"
            stroke-dasharray="138.23" stroke-dashoffset="138.23" />
    <path class="arrow" d="M19 28 L26 21 L33 28 M26 22 L26 33" />
  </svg>`;
}

// =================================================================
// Universal Apply-for-pilot CTA block. Mounted before the footer on
// every public marketing page that does not already carry a
// /pilot-apply.html link. Source-of-truth copy below; tone matches
// the CTA architecture (CTA-ARCHITECTURE-v1.md §3.2).
// =================================================================
export function kyePilotCta() {
  return `
    <div class="container">
      <h2>Ready to see your AI agents flagged?</h2>
      <p>Start in shadow mode. We'll deliver your first Evidence Pack™ in 4&ndash;8 weeks.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="pilot-apply.html"><span class="ms">rocket_launch</span> Apply for pilot &rarr;</a>
        <a class="btn btn-secondary" href="/sandbox/" target="_blank" rel="noopener"><span class="ms">science</span> Try the sandbox &rarr;</a>
      </div>
    </div>`;
}

// =================================================================
// Adoption ladder (Observe → Evidence → Alert → Guard → Enforce →
// Expand) — the six rungs from constitution doc 21 §2. Pages opt in
// via <div data-kye-adoption-ladder="<spec>"></div> where <spec> is
// either:
//
//   - the literal string "all"   → all six rungs highlighted
//   - the literal string "none"  → no rung highlighted (developer-facing)
//   - a comma-separated list of stage keys, e.g. "guard,enforce"
//
// The companion `data-kye-adoption-ladder-lede` attribute carries the
// per-surface explanatory paragraph.
// =================================================================
const KYE_ADOPTION_STAGES = [
  { key: 'observe',  num: 1, label: 'Observe',  icon: 'visibility' },
  { key: 'evidence', num: 2, label: 'Evidence', icon: 'inventory_2' },
  { key: 'alert',    num: 3, label: 'Alert',    icon: 'notifications_active' },
  { key: 'guard',    num: 4, label: 'Guard',    icon: 'policy' },
  { key: 'enforce',  num: 5, label: 'Enforce',  icon: 'block' },
  { key: 'expand',   num: 6, label: 'Expand',   icon: 'expand_more' },
];

export function kyeAdoptionLadder({ spec = '', lede = '' } = {}) {
  const normalised = String(spec || '').trim().toLowerCase();
  const isAll  = normalised === 'all' || normalised === '';
  const isNone = normalised === 'none';
  const activeSet = new Set(
    isAll || isNone ? [] :
    normalised.split(',').map(s => s.trim()).filter(Boolean)
  );
  const steps = KYE_ADOPTION_STAGES.map(s => {
    const active = activeSet.has(s.key);
    return `
      <div class="kye-adoption-ladder-step${active ? ' is-active' : ''}">
        <span class="step-num">${String(s.num).padStart(2, '0')}</span>
        <span class="ms" aria-hidden="true">${s.icon}</span>
        <span class="step-label">${s.label}</span>
      </div>`;
  }).join('');
  const ladderClass = isAll ? 'kye-adoption-ladder all-stages' : 'kye-adoption-ladder';
  const ledeHtml = lede ? `<p class="kye-adoption-ladder-lede">${lede}</p>` : '';
  return `
    <section class="${ladderClass}" aria-label="KYE adoption ladder">
      <span class="kye-adoption-ladder-eyebrow">Where this fits in the KYE™ adoption ladder</span>
      <h2 class="kye-adoption-ladder-title">Observe &rarr; Evidence &rarr; Alert &rarr; Guard &rarr; Enforce &rarr; Expand</h2>
      ${ledeHtml}
      <div class="kye-adoption-ladder-bar" role="list">
        ${steps}
      </div>
      <div class="cta-row">
        <a class="btn btn-primary" href="pilot-apply.html"><span class="ms">rocket_launch</span> Apply for pilot &rarr;</a>
        <a class="btn btn-secondary" href="/sandbox/" target="_blank" rel="noopener"><span class="ms">science</span> Try the sandbox &rarr;</a>
      </div>
    </section>`;
}

// Delegated Auditability anchor callout — concept pages opt in by
// dropping <div data-kye-callout-da="<topic>"></div> at the top of
// <main> (or wherever the page's first content node is). The "topic"
// is the human-readable name of the deeper layer being described.
export function kyeCalloutDelegatedAuditability({ topic = 'this concept' } = {}) {
  return `
    <aside class="kye-callout-da" aria-label="How this page relates to KYE adoption">
      <strong>Delegated Auditability™ is the entry point.</strong>
      This page describes <strong>${topic}</strong> &mdash; a deeper protocol layer that becomes relevant once shadow-mode observation is feeding KYE™ your AI-agent traffic. Start with the pilot: <a href="pilot-apply.html">Apply for pilot &rarr;</a> or <a href="/sandbox/" target="_blank" rel="noopener">Try the sandbox &rarr;</a>
    </aside>`;
}


// =================================================================
// KYE Stack Stepper — canonical 8-step "you-are-here" indicator.
// One source of truth: every page that maps to a stack step renders
// the same stepper, with its step highlighted. Numbers, labels,
// hrefs and icons come from this constant — never inlined per page.
// =================================================================
const KYE_STACK = [
  { n: 1, key: 'vocabulary',      href: 'vocabulary.html',      label: 'Dictionaries',                    icon: 'menu_book',     blurb: 'Allowed terms. Stable names KYE™ recognises.' },
  { n: 2, key: 'taxonomies',      href: 'taxonomies.html',      label: 'Taxonomies',                      icon: 'account_tree',  blurb: 'Parent / child classification of those names.' },
  { n: 3, key: 'ontology',        href: 'ontology.html',        label: 'KYE Ontology Profile™',           icon: 'hub',           blurb: 'Semantic relationships — what they mean, what they require, what they are not.' },
  { n: 4, key: 'schemas',         href: 'schemas.html',         label: 'Schemas (JSON Schema)',           icon: 'schema',        blurb: 'Runtime validation. Bytes on the wire.' },
  { n: 5, key: 'knowledge-graph', href: 'knowledge-graph.html', label: 'Knowledge graph',                 icon: 'device_hub',    blurb: 'Live instances of entities, authorities, decisions.' },
  { n: 6, key: 'decision-engine',   href: 'decision-engine.html',   label: 'Decision Engine',                 icon: 'gavel',         blurb: 'Decisions over meaning + state.' },
  { n: 7, key: 'gateway',         href: 'gateway.html',         label: 'Runtime gateway',                 icon: 'bolt',          blurb: 'Enforcement at the decision point.' },
  { n: 8, key: 'evidence-pack',   href: 'evidence-pack.html',   label: 'Evidence Pack™',                  icon: 'verified',      blurb: 'Signed semantic artefact a regulator can replay offline.' },
];

export function kyeStackStepper(active = 0) {
  const steps = KYE_STACK.map(s => {
    const isActive = s.n === Number(active);
    const ariaCurrent = isActive ? ' aria-current="step"' : '';
    return `
      <a href="${s.href}" class="kye-step${isActive ? ' kye-step--active' : ''}" data-step="${s.n}"${ariaCurrent}>
        <span class="kye-step-num">${String(s.n).padStart(2, '0')}</span>
        <span class="ms kye-step-icon" aria-hidden="true">${s.icon}</span>
        <span class="kye-step-label">${s.label}</span>
      </a>`;
  }).join('');
  return `
  <nav class="kye-stepper" aria-label="KYE stack — 8 step navigation">
    <p class="kye-stepper-title">The KYE™ stack &middot; 8 steps</p>
    <div class="kye-stepper-track" role="list">${steps}</div>
  </nav>`;
}

// Breadcrumb sections — IA §0 hard rule: every page has exactly ONE parent.
// Key = current page id (data-page on <body>). Value = ordered ancestors
// from root to current. Home is always implicit.
// Anything not listed defaults to [Home → <self>] using NAV_ITEMS metadata.
const BREADCRUMB_SECTIONS = {
  // Surface roots (depth 1, parent = home)
  'protocol':            ['home', 'protocol'],
  'gateway':             ['home', 'gateway'],
  'audit-pilot':         ['home', 'audit-pilot'],
  'directory':           ['home', 'directory'],
  'partner-rail':        ['home', 'partner-rail'],

  // Audit Pilot depth-2 (Delegated Auditability rail — see constitution doc 21)
  'ai-agent-auditability': ['home', 'audit-pilot'],
  'shadow-mode':           ['home', 'audit-pilot', 'shadow-mode'],
  'financial-services':    ['home', 'audit-pilot', 'financial-services'],
  'pilot-apply':           ['home', 'audit-pilot', 'pilot-apply'],
  'evidence-pack-demo':    ['home', 'audit-pilot', 'evidence-pack-demo'],

  // Legal pages
  'legal-tos':           ['home', 'legal-tos'],
  'legal-privacy':       ['home', 'legal-privacy'],
  'legal-aup':           ['home', 'legal-aup'],
  'legal-dpa':           ['home', 'legal-dpa'],
  'legal-sub-processors':['home', 'legal-sub-processors'],

  // Protocol depth-2
  'concepts':            ['home', 'protocol', 'concepts'],
  'continuity':          ['home', 'protocol', 'continuity'],
  'meaning-continuity':  ['home', 'protocol', 'meaning-continuity'],
  'discoverability':     ['home', 'protocol', 'discoverability'],
  'ontology':            ['home', 'protocol', 'ontology'],
  'action-admissibility':['home', 'protocol', 'action-admissibility'],
  'formal-rules':        ['home', 'protocol', 'formal-rules'],
  'operating-model':     ['home', 'protocol', 'operating-model'],
  'assurance-card':      ['home', 'protocol', 'assurance-card'],
  'value':               ['home', 'protocol', 'value'],
  'whitepaper':          ['home', 'protocol', 'whitepaper'],

  // Partner Rail depth-2
  'ecosystem':           ['home', 'partner-rail', 'ecosystem'],
  'connectors':          ['home', 'partner-rail', 'connectors'],
  'connector-profiles':  ['home', 'partner-rail', 'connector-profiles'],
  'apps':                ['home', 'partner-rail', 'apps'],
  'plugins':             ['home', 'partner-rail', 'plugins'],
  'widgets':             ['home', 'partner-rail', 'widgets'],
  'mcp':                 ['home', 'partner-rail', 'mcp'],
  'wallet':              ['home', 'partner-rail', 'wallet'],
  'partners':            ['home', 'partner-rail', 'partners'],

  // Directory depth-2
  'trust':               ['home', 'directory', 'trust'],
  'compliance':          ['home', 'directory', 'compliance'],
  'frameworks':          ['home', 'directory', 'frameworks'],
  'regulatory-coverage': ['home', 'directory', 'regulatory-coverage'],
  'oscal':               ['home', 'directory', 'oscal'],
  'compliance-card':     ['home', 'directory', 'compliance-card'],
  'risk':                ['home', 'directory', 'risk'],
  'readiness':           ['home', 'directory', 'readiness'],

  // Dev Tools depth-2
  'developers':          ['home', 'role-developer'],
  'build':               ['home', 'role-developer', 'build'],
  'sandbox':             ['home', 'role-developer', 'sandbox'],

  // Audience / sector / programme / resources hang off home (depth-1)
  'buyers':              ['home', 'buyers'],
  'sectors':             ['home', 'sectors'],
  'usecases':            ['home', 'sectors', 'usecases'],
  'sovereign-ai':        ['home', 'sectors', 'sovereign-ai'],
  'open-banking':        ['home', 'sectors', 'open-banking'],
  'clinical-ai':         ['home', 'sectors', 'clinical-ai'],
  'agent-purchasing':    ['home', 'sectors', 'agent-purchasing'],
  'engage':              ['home', 'engage'],
  'expert-wall':         ['home', 'engage', 'expert-wall'],
  'certification':       ['home', 'engage', 'certification'],
  'training':            ['home', 'engage', 'training'],
  'working-groups':      ['home', 'engage', 'working-groups'],
  'demos':               ['home', 'demos'],
  'glossary':            ['home', 'glossary'],
};

// Curated "related pages" map — IA §0 rule: max 3 siblings per page.
// Prevents the "everything links to everything" pile-up. Only co-curated
// peers appear; anything else stays in the drawer.
const RELATED_PAGES = {
  'protocol':            ['concepts', 'operating-model', 'value'],
  'concepts':            ['ontology', 'operating-model', 'formal-rules'],
  'continuity':          ['meaning-continuity', 'discoverability', 'operating-model'],
  'meaning-continuity':  ['continuity', 'discoverability', 'concepts'],
  'discoverability':     ['continuity', 'meaning-continuity', 'directory'],
  'ontology':            ['concepts', 'formal-rules', 'operating-model'],
  'action-admissibility':['formal-rules', 'operating-model', 'assurance-card'],
  'formal-rules':        ['ontology', 'action-admissibility', 'concepts'],
  'operating-model':     ['concepts', 'assurance-card', 'value'],
  'assurance-card':      ['operating-model', 'trust', 'compliance-card'],
  'value':               ['operating-model', 'sectors', 'buyers'],
  'whitepaper':          ['concepts', 'operating-model', 'value'],

  'gateway':             ['build', 'developers', 'sandbox'],
  'cloud':               ['gateway', 'developers', 'apps'],

  // Audit Pilot rail
  'audit-pilot':         ['shadow-mode', 'financial-services', 'pilot-apply'],
  'ai-agent-auditability': ['shadow-mode', 'financial-services', 'evidence-pack-demo'],
  'shadow-mode':         ['ai-agent-auditability', 'financial-services', 'evidence-pack-demo'],
  'financial-services':  ['ai-agent-auditability', 'shadow-mode', 'pilot-apply'],
  'pilot-apply':         ['ai-agent-auditability', 'shadow-mode', 'financial-services'],
  'evidence-pack-demo':  ['ai-agent-auditability', 'shadow-mode', 'pilot-apply'],

  'directory':           ['trust', 'compliance', 'frameworks'],
  'trust':               ['compliance', 'risk', 'readiness'],
  'compliance':          ['frameworks', 'oscal', 'compliance-card'],
  'frameworks':          ['compliance', 'oscal', 'compliance-card'],
  'regulatory-coverage': ['frameworks', 'compliance', 'oscal'],
  'oscal':               ['frameworks', 'compliance', 'compliance-card'],
  'compliance-card':     ['compliance', 'frameworks', 'oscal'],
  'risk':                ['trust', 'readiness', 'compliance'],
  'readiness':           ['trust', 'risk', 'compliance'],

  'partner-rail':        ['ecosystem', 'connectors', 'apps'],
  'ecosystem':           ['connectors', 'apps', 'plugins'],
  'connectors':          ['connector-profiles', 'apps', 'mcp'],
  'connector-profiles':  ['connectors', 'apps', 'plugins'],
  'apps':                ['plugins', 'widgets', 'wallet'],
  'plugins':             ['apps', 'widgets', 'connectors'],
  'widgets':             ['apps', 'plugins', 'mcp'],
  'mcp':                 ['connectors', 'apps', 'wallet'],
  'wallet':              ['apps', 'mcp', 'connectors'],
  'partners':            ['partner-rail', 'ecosystem', 'certification'],

  'developers':          ['build', 'sandbox', 'gateway'],
  'build':               ['developers', 'sandbox', 'gateway'],
  'sandbox':             ['build', 'developers', 'gateway'],

  'buyers':              ['sectors', 'usecases', 'value'],
  'sectors':             ['usecases', 'sovereign-ai', 'open-banking'],
  'usecases':            ['sectors', 'sovereign-ai', 'agent-purchasing'],
  'sovereign-ai':        ['sectors', 'open-banking', 'usecases'],
  'open-banking':        ['sectors', 'agent-purchasing', 'usecases'],
  'clinical-ai':         ['financial-services', 'evidence-pack', 'sectors'],
  'agent-purchasing':    ['open-banking', 'usecases', 'wallet'],

  'engage':              ['expert-wall', 'partners', 'training'],
  'expert-wall':         ['engage', 'training', 'working-groups'],
  'certification':       ['training', 'partners', 'engage'],
  'training':            ['certification', 'engage', 'expert-wall'],
  'working-groups':      ['engage', 'expert-wall', 'partners'],

  'demos':               ['build', 'sandbox', 'developers'],
  'glossary':            ['concepts', 'ontology', 'protocol'],
};

function navLookup(id) {
  return NAV_ITEMS.find(n => n.id === id);
}

// Renders a breadcrumb trail for the current page based on
// BREADCRUMB_SECTIONS. Final crumb (the current page) is non-clickable.
export function kyeBreadcrumbs({ active = '' } = {}) {
  if (!active) return '';
  // Nielsen-audit 2026-05-19: never render breadcrumbs on the homepage —
  // "Home > Home" was the bug. Homepage is depth-0; breadcrumb is
  // depth-≥1 navigation.
  if (active === 'home') return '';
  const trail = BREADCRUMB_SECTIONS[active] || ['home', active];
  if (trail.length < 2) return '';
  // Defensive: collapse any consecutive duplicate ids (e.g. ['home', 'home']
  // fallthroughs from new pages that haven't been added to
  // BREADCRUMB_SECTIONS yet).
  const dedup = trail.filter((id, i) => i === 0 || id !== trail[i - 1]);
  if (dedup.length < 2) return '';
  const items = dedup.map((id, i) => {
    const item = navLookup(id) || { label: id, href: `${id}.html` };
    const isLast = i === dedup.length - 1;
    const label = item.label || id;
    if (isLast) {
      return `<li class="crumb is-current" aria-current="page">${label}</li>`;
    }
    return `<li class="crumb"><a href="${item.href}">${label}</a></li>`;
  }).join('<li class="crumb-sep" aria-hidden="true">&rsaquo;</li>');
  return `
  <nav class="kye-breadcrumbs" aria-label="Breadcrumb">
    <ol class="crumb-trail">${items}</ol>
  </nav>`;
}

// Renders up to 3 curated related pages for the current page.
// IA §0 rule #3: ≤3 sibling links — prevents pile-up.
export function kyeRelatedPages({ active = '' } = {}) {
  if (!active) return '';
  const ids = (RELATED_PAGES[active] || []).slice(0, 3);
  if (!ids.length) return '';
  const cards = ids.map(id => {
    const item = navLookup(id);
    if (!item) return '';
    const icon = item.icon || 'arrow_forward';
    const color = item.color || 'var(--color-brand-500)';
    return `
      <a class="kye-related-card" href="${item.href}" data-related="${id}">
        <span class="kye-related-icon ms" aria-hidden="true" style="color:${color}">${icon}</span>
        <span class="kye-related-label">${item.label}</span>
        <span class="ms kye-related-arrow" aria-hidden="true">arrow_forward</span>
      </a>`;
  }).join('');
  return `
  <aside class="kye-related" aria-label="Related pages">
    <p class="kye-related-title">Related</p>
    <div class="kye-related-grid">${cards}</div>
  </aside>`;
}

export function mountKyeComponents() {
  // Auto-detect active nav from <body data-page="X"> or document.body.dataset
  const active = document.body?.dataset?.page || '';

  // Header
  for (const el of document.querySelectorAll('[data-kye-header]')) {
    const a = el.dataset.active || active;
    if (!el.classList.contains('top-bar')) el.classList.add('top-bar');
    if (!el.getAttribute('role')) el.setAttribute('role', 'banner');
    el.innerHTML = kyeHeader({ active: a });
    // Mount drawer immediately after the header so the off-canvas
    // panel and backdrop layer above page content. Only one drawer
    // per page, even if the header element is duplicated for testing.
    if (!document.getElementById('kye-nav-drawer')) {
      el.insertAdjacentHTML('afterend', kyeDrawer({ active: a }));
    }
  }
  wireDrawer();

  // Footer
  for (const el of document.querySelectorAll('[data-kye-footer]')) {
    if (!el.classList.contains('footer')) el.classList.add('footer');
    if (!el.getAttribute('role')) el.setAttribute('role', 'contentinfo');
    el.innerHTML = kyeFooter();
  }

  // Breadcrumbs — IA §0 rule. Pages opt in via <nav data-kye-breadcrumbs></nav>.
  // Active page resolved from <body data-page="…">; renderer is a no-op if
  // no entry exists in BREADCRUMB_SECTIONS for that id.
  for (const el of document.querySelectorAll('[data-kye-breadcrumbs]')) {
    const a = el.dataset.active || active;
    const html = kyeBreadcrumbs({ active: a });
    if (!html) { el.remove(); continue; }
    el.outerHTML = html;
  }

  // Related pages — IA §0 rule #3. Pages opt in via <aside data-kye-related>.
  for (const el of document.querySelectorAll('[data-kye-related]')) {
    const a = el.dataset.active || active;
    const html = kyeRelatedPages({ active: a });
    if (!html) { el.remove(); continue; }
    el.outerHTML = html;
  }

  // KYE Stack Stepper — canonical 8-step "you-are-here" indicator.
  // Pages opt in via <div data-kye-stepper="N"></div> where N is 1..8.
  for (const el of document.querySelectorAll('[data-kye-stepper]')) {
    const n = Number(el.dataset.kyeStepper) || 0;
    if (!el.classList.contains('kye-stepper-host')) el.classList.add('kye-stepper-host');
    el.innerHTML = kyeStackStepper(n);
  }

  // Adoption ladder — surface hub pages opt in via
  //   <div data-kye-adoption-ladder="<spec>" data-lede="<paragraph>"></div>
  // <spec> is "all", "none", or a comma-separated list of stage keys.
  for (const el of document.querySelectorAll('[data-kye-adoption-ladder]')) {
    const spec = el.dataset.kyeAdoptionLadder || 'all';
    const lede = el.dataset.lede || '';
    el.outerHTML = kyeAdoptionLadder({ spec, lede });
  }

  // Delegated Auditability anchor callout — concept pages opt in via
  //   <div data-kye-callout-da data-topic="<topic>"></div>
  for (const el of document.querySelectorAll('[data-kye-callout-da]')) {
    const topic = el.dataset.topic || el.getAttribute('data-kye-callout-da') || 'this concept';
    el.outerHTML = kyeCalloutDelegatedAuditability({ topic });
  }

  // Universal pilot CTA — auto-injected before the footer on every
  // marketing page that does NOT already carry a /pilot-apply.html
  // link AND does NOT carry an explicit <section class="cta-block">.
  // Pages that already have their own pilot CTA (e.g. pilot-apply.html
  // itself, ai-agent-auditability.html) are left untouched.
  injectPilotCtaIfMissing();

  // Scroll-to-top
  for (const el of document.querySelectorAll('[data-kye-scroll-top]')) {
    if (el.tagName !== 'BUTTON') continue;
    if (!el.id) el.id = 'scroll-top';
    if (!el.classList.contains('scroll-top')) el.classList.add('scroll-top');
    if (!el.type) el.type = 'button';
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Scroll to top');
    el.innerHTML = kyeScrollTop();
  }

  // Year token
  const y = new Date().getFullYear();
  for (const el of document.querySelectorAll('[data-kye-year]')) {
    el.textContent = y;
  }

  // Centralised stat tokens. Replaces hand-typed counts in body copy
  // so future schema additions only need a one-line bump here.
  // Usage: <span data-kye-stat="schemas">115</span> — JS overwrites
  // the text on load; the inline number is the no-JS fallback.
  for (const el of document.querySelectorAll('[data-kye-stat]')) {
    const k = el.dataset.kyeStat;
    if (KYE_STATS[k] != null) el.textContent = KYE_STATS[k];
  }

  // Glue ™/® to the preceding word so narrow viewports never wrap
  // "KYE" + "™" onto separate lines. CSS-only
  // fixes (margin-left, ::before word-joiner, white-space:nowrap on
  // the .tm itself) don't work because the line-break opportunity sits
  // BETWEEN the text node and the span — outside the span's reach.
  // The reliable fix: at load time, wrap each .tm + the trailing
  // chars of its preceding text node up to the last word boundary in
  // a single .tm-glue span with white-space:nowrap.
  glueTrademarkSpans();
}

function injectPilotCtaIfMissing() {
  // Skip if the page already has a pilot-apply link anywhere in <main>.
  const mainEl = document.querySelector('main');
  if (!mainEl) return;
  // The pilot-apply.html page itself, and 404, get no auto-injected CTA.
  const page = document.body?.dataset?.page || '';
  if (page === 'pilot-apply' || page === '404') return;
  const hasPilotLink = !!mainEl.querySelector('a[href*="pilot-apply"]');
  if (hasPilotLink) return;
  // Skip pages that already declare a .cta-block (means a per-page
  // canonical CTA exists).
  if (mainEl.querySelector('.cta-block')) return;
  const section = document.createElement('section');
  section.className = 'cta-block';
  section.setAttribute('aria-label', 'Pilot call to action');
  section.innerHTML = kyePilotCta();
  // Append at the end of <main> so the in-flow related-pages aside
  // (which lives outside <main>) renders after.
  mainEl.appendChild(section);
}

function wireDrawer() {
  const drawer = document.getElementById('kye-nav-drawer');
  if (!drawer) return;
  // Document-level event delegation — survives DOM mutations and any
  // race between the kyeHeader innerHTML mount and wireDrawer call,
  // so the toggle button is always responsive even if components.js
  // races the chrome rerender on mobile. (Earlier cached-node-list
  // wiring stranded buttons that were re-rendered after wire-time —
  // user-reported 2026-05-14 mobile audit, drawer wouldn't open.)
  if (window.__kyeDrawerWired) return;
  window.__kyeDrawerWired = true;

  const findBackdrop = () => document.querySelector('[data-drawer-backdrop]');
  const findToggles  = () => document.querySelectorAll('[data-drawer-toggle]');

  const open = () => {
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    const backdrop = findBackdrop();
    if (backdrop) {
      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
    }
    findToggles().forEach(t => t.setAttribute('aria-expanded', 'true'));
    document.body.classList.add('drawer-open');
  };
  const close = () => {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    const backdrop = findBackdrop();
    if (backdrop) {
      backdrop.classList.remove('is-open');
      backdrop.setAttribute('aria-hidden', 'true');
    }
    findToggles().forEach(t => t.setAttribute('aria-expanded', 'false'));
    document.body.classList.remove('drawer-open');
  };

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-drawer-toggle]')) {
      e.preventDefault();
      drawer.classList.contains('is-open') ? close() : open();
      return;
    }
    if (t.closest('[data-drawer-close]') || t.closest('[data-drawer-backdrop]')) {
      e.preventDefault();
      close();
      return;
    }
    // Close drawer when an in-drawer link is followed (mobile UX).
    const linkInDrawer = t.closest('#kye-nav-drawer a[href]');
    if (linkInDrawer) setTimeout(close, 50);
  }, { passive: false });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) close();
  });
  // Close on bfcache restore so the drawer never reappears on
  // browser back/forward navigation.
  window.addEventListener('pageshow', (e) => { if (e.persisted) close(); });
  // Initial state: closed.
  close();
}

function glueTrademarkSpans() {
  for (const tm of document.querySelectorAll('.tm, .reg')) {
    // Already wrapped in a glue span?
    const parent = tm.parentNode;
    if (!parent || parent.classList?.contains('tm-glue')) continue;
    const prev = tm.previousSibling;
    if (!prev || prev.nodeType !== 3) continue; // need a preceding text node
    const text = prev.nodeValue;
    if (!text) continue;
    // Find the last word-boundary in the preceding text. Glue from
    // there to the .tm element. Word-boundary = last whitespace, or
    // start-of-text.
    const m = text.match(/\S+\s*$/);
    if (!m) continue;
    const splitAt = m.index;
    // Split the text node so we keep everything before the last word
    // intact, and only re-parent the last word + the .tm.
    const tail = prev.splitText(splitAt);
    const glue = document.createElement('span');
    glue.className = 'tm-glue';
    parent.insertBefore(glue, tail);
    glue.appendChild(tail);
    glue.appendChild(tm);
  }
}
