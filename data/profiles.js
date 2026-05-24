/* KYE Protocol™ profile inventory — 10 canonical profiles, locked by constitution §29.
 *
 * Profiles define the conformance contract an implementation MUST support.
 * Behavioural logic lives in rule packs (21); vocabulary lives in
 * dictionaries (12); installable units live in manifests (5); sector
 * specialisation lives in sector packs (17). The 10 here NEVER shift.
 */
export const PROFILES = [
  {
    id: "core", name: "Core", status: "Normative v1.0",
    description: "The base contract every conformant implementation MUST implement: entity registration, delegation, scope, capability, attestation, audit chain, signal bus."
  },
  {
    id: "connector", name: "Connector", status: "Normative v1.0",
    description: "Profile for upstream system connectors — CKAN, Purview, Snowflake, Salesforce. Defines how external metadata flows into the KYE entity / action / evidence model."
  },
  {
    id: "manifest", name: "Manifest", status: "Normative v1.0",
    description: "Profile for the 5 canonical KYE manifests (purpose, scope, state, delegation, data-use). Defines the installable / verifiable / sellable surface."
  },
  {
    id: "conformance", name: "Conformance", status: "Normative v1.0",
    description: "Test-suite contract. Every conformant runtime passes the canonical fixtures published in the KYE Conformance Pack™."
  },
  {
    id: "pdp", name: "PDP — Policy Decision Point", status: "Normative v1.0",
    description: "The synchronous decision engine: actor → principal → delegation → capability → authority → scope → state → policy → decision. Emits Evidence Pack™ on every call."
  },
  {
    id: "epdp", name: "ePDP — Edge PDP", status: "Normative v1.0",
    description: "Edge-deployable PDP for latency-bound surfaces. Subset of PDP profile with compiled authority bundle + offline evidence log support."
  },
  {
    id: "spdp", name: "sPDP — Shadow PDP", status: "Normative v1.0",
    description: "Shadow-mode PDP for non-blocking observation. Same contract as PDP but never returns a deny; records what the answer would have been."
  },
  {
    id: "pep", name: "PEP — Policy Enforcement Point", status: "Normative v1.0",
    description: "Wire-side enforcer at the boundary. Calls PDP, applies the decision, emits the §0.3 governance event family."
  },
  {
    id: "runtime-authority", name: "Runtime Authority", status: "Normative v1.0",
    description: "Profile for surfaces that issue authority at runtime (workspaces, tenants, principal registries). Defines admit / revoke / cascade contracts."
  },
  {
    id: "evidence-replay", name: "Evidence + Replay", status: "Normative v1.0",
    description: "Profile for evidence sealing + replay-proof minting. Includes DSAR evidence assembly per constitution §31. Every Evidence Pack™ is hash-chained + signed."
  }
];
