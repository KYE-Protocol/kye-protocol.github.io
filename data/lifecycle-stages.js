/**
 * KYE Agentic Governance Lifecycle™ — stage data for the Journey Board.
 *
 * This is a PROJECTION (§0.9/§0.10) of the canonical registry at:
 *   internal
 *
 * The Journey Board reads this file and never redefines the lifecycle.
 * If a stage is added to the canonical registry, update this file.
 * Do NOT add a parallel lifecycle definition elsewhere — §0 violation.
 *
 * LIFECYCLE_EXITS carries the downgrade/revocation paths rendered as
 * dashed exit arrows ("snakes") on the journey board. These are the
 * authority-chain rollback transitions, not mechanism internals.
 */

export const LIFECYCLE_STAGES = [
  {
    id:            "kye:agentic-governance-lifecycle:stage:intent",
    ordinal:       1,
    name:          "Intent",
    boundary_verb: "DECIDES",
    summary:       "Principal declares purpose-scoped intent; KYE binds it to a Purpose Permission grant.",
    canonical_page: "public/site/action-admissibility.html",
    trademark:     false,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:action-admissibility",
    ordinal:       2,
    name:          "Action Admissibility",
    boundary_verb: "DECIDES",
    summary:       "Before any authority check, KYE decides whether the action is admissible into the pipeline.",
    canonical_page: "public/site/action-admissibility.html",
    trademark:     true,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:authority-resolution",
    ordinal:       3,
    name:          "Authority Resolution",
    boundary_verb: "OWNS",
    summary:       "KYE resolves the authority chain to a single authoritative answer at the point of action.",
    canonical_page: "public/site/execution-architecture.html",
    trademark:     true,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:delegation-scope",
    ordinal:       4,
    name:          "Delegation & Scope",
    boundary_verb: "OWNS",
    summary:       "KYE attenuates authority down the delegation chain and pins the scope each hop may spend.",
    canonical_page: "public/site/glossary.html#delegation",
    trademark:     false,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:execution-control",
    ordinal:       5,
    name:          "Execution Control",
    boundary_verb: "DECIDES",
    summary:       "At the gateway, KYE issues the admit/deny verdict and records the Decision Map.",
    canonical_page: "public/site/execution-architecture.html",
    trademark:     false,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:evidence-pack",
    ordinal:       6,
    name:          "Evidence Pack",
    boundary_verb: "EMITS",
    summary:       "KYE seals the signed, replayable Evidence Pack verifiable offline from public keys alone.",
    canonical_page: "public/site/evidence-pack.html",
    trademark:     true,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:authority-finality",
    ordinal:       7,
    name:          "Authority Finality",
    boundary_verb: "OWNS",
    summary:       "KYE resolves the act to a sealed, non-repudiable end state. Every authority has finality.",
    canonical_page: "public/site/authority-lifecycle.html",
    trademark:     true,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:reality-coupling",
    ordinal:       8,
    name:          "Reality Coupling",
    boundary_verb: "DECIDES",
    summary:       "KYE detects stable drift — when a valid authority has decoupled from the reality it was granted against.",
    canonical_page: "public/site/solutions/reality-coupling.html",
    trademark:     true,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:contestability",
    ordinal:       9,
    name:          "Contestability",
    boundary_verb: "ENABLES",
    summary:       "KYE enables contestability by providing the Evidence Pack and Replay Proof substrate. Not a dispute adjudicator.",
    canonical_page: "public/site/agentic-governance-lifecycle.html#contestability",
    trademark:     false,
  },
  {
    id:            "kye:agentic-governance-lifecycle:stage:renewal-revocation",
    ordinal:       10,
    name:          "Renewal / Revocation",
    boundary_verb: "EMITS",
    summary:       "KYE decides and emits the revocation; revocations propagate down delegation chains.",
    canonical_page: "public/site/authority-lifecycle.html#lifecycle",
    trademark:     false,
  },
];

/**
 * Exit / downgrade paths rendered as dashed arrows ("snakes") on the board.
 * These are contract-level rollback paths; mechanism details are on the patent track.
 */
export const LIFECYCLE_EXITS = [
  {
    from:  "kye:agentic-governance-lifecycle:stage:action-admissibility",
    to:    "kye:agentic-governance-lifecycle:stage:intent",
    label: "Inadmissible → re-scope intent",
  },
  {
    from:  "kye:agentic-governance-lifecycle:stage:execution-control",
    to:    "kye:agentic-governance-lifecycle:stage:action-admissibility",
    label: "Denied → re-check admissibility",
  },
  {
    from:  "kye:agentic-governance-lifecycle:stage:reality-coupling",
    to:    "kye:agentic-governance-lifecycle:stage:authority-resolution",
    label: "Drift detected → re-resolve authority",
  },
  {
    from:  "kye:agentic-governance-lifecycle:stage:renewal-revocation",
    to:    "kye:agentic-governance-lifecycle:stage:intent",
    label: "Revoked → new intent required",
  },
];
