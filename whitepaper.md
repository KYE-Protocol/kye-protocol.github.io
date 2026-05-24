# KYE Protocol™ — Whitepaper v1.0

> Cryptographic provenance for every action humans, businesses, AI
> agents, services, models and workflows take. One identity URN. One
> delegation chain. One decision vocabulary. One cascading audit bus.
> Open contracts that unify KYC, KYB and KYA — without locking
> adopters into a vendor.

Version 1.0 · April 2026 · <https://github.com/KYE-Protocol>

## Abstract

The agentic stack — AI agents, models, tools, workflows acting
autonomously on behalf of humans and businesses — is reaching
production at a velocity that has outrun the identity, authorisation
and audit infrastructure beneath it. KYC verifies humans. KYB verifies
businesses. KYA (just emerging in 2026 from Visa, Skyfire, Persona,
Sumsub, Trulioo) verifies agents. Each layer is siloed; each verifies
once, at registration; none answers *"is the answer still true 200 ms
from now when the next call arrives?"*

**KYE Protocol™** — *Know Your Entity™* — is the open contract that
unifies these layers. Every entity (human, business, agent, service,
model, tool, workflow) shares one URN format — the **KYEID™**. Every
action is bound to a delegation chain with attenuable scope, gated by
the **Authority Gate™** and admitted by a **Purpose Permission™**.
Every decision is recorded with a standardised reason code and emitted
as a signed **Decision Map™**. Every revocation cascades through the
trust graph in milliseconds, driving the **Resilience Loop™**
(*detect → revoke → re-grant → replay → improve*). Every audit event
is durably ordered and publicly committed. Every decision can be
exported as a signed **Evidence Pack™** a regulator can verify with
public keys alone, and replayed against an **Execution Context Seal™**
to produce a **Replay Proof™**.

## 1. The kernel (9 elements)

Every KYE™ feature, schema, engine, and surface reduces to one of
these nine kernel concepts, in order:

```
Entity → Purpose → Authority → Scope → State → Rules → Decision → Evidence → Replay
```

Commercial restatement: **Define → Govern → Decide → Prove → Revoke →
Replay → Improve.** The nine-element kernel is the *contract*; data
structures, schemas and engines are how that contract lands on the
wire.

## 2. The seven rails

| # | Rail | Owning kernel concept | Sub-modules · canonical sub-engines |
|---|---|---|---|
| 1 | **Operating Model Rail** | Define | Operating Model™ · Authority Model™ · Behaviour Model™ · Control Compiler™ · Review Model · Evidence Requirements · Revocation Plan |
| 2 | **Authority Rail** | Authority | Entity Registry · Agent Entity · Principal · Delegation Chain · Authority Grant · Authority Graph™ · Authority Gate™ · Revocation |
| 3 | **Purpose & Scope Rail** | Purpose / Scope | Purpose Permission™ · Action Purpose Request · Admissibility · Scope · Restrictions · Reconfirmation · Jurisdiction · Data Classes · Time Windows |
| 4 | **Runtime Decision Rail** | Decide | Decision Engine · Rules & Obligations · State · Continuity Module · Commit Boundary™ · Tool Guard · MCP Guard · SDK/API Enforcement |
| 5 | **Evidence & Replay Rail** | Evidence / Replay | Decision Record · Decision Map™ · Evidence Pack™ · Audit Chain · Execution Context Seal™ · Replay Proof™ · AI Call Ledger™ |
| 6 | **Directory & Assurance Rail** | Govern / Prove | KYE Directory™ · KYE Authority Search™ · KYE Evidence Finder™ · Risk Search · Blast Radius · Conformance · Certification · Badges · Assurance Records · Regulatory Artifact Maps |
| 7 | **Ecosystem Rail** | Improve | KYE Partner Engine™ · KYE Partner Governance Rail™ · Connector Hub · App Store · KYE Widgets™ · KYE Partner App™ · Training · Marketplace · KYEID™ |

## 3. The eight surfaces

| # | Surface | What it is |
|---|---|---|
| 1 | **KYE Protocol™** | Open contract — vocabulary, schemas, KYEID format, profiles, examples. Apache-2.0. |
| 2 | **KYE Gateway™** | The runtime — Authority Gate™, Purpose Permission™ admit, rules, tool guard, MCP guard, evidence triggers, webhooks. |
| 3 | **KYE Cloud™** | Customer dashboard at `app.kyeprotocol.com`. |
| 4 | **KYE Directory™** | Search & discovery — authority, evidence, risk, blast radius, connectors, certification. |
| 5 | **KYE Assurance™** | Evidence, replay & compliance — assurance records, conformance, regulatory mapping. |
| 6 | **KYE Partner Rail™** | Ecosystem governance — partner registry, authority, widgets, app, certifications, deals. |
| 7 | **KYE Developer Tools™** | SDKs · API · MCP server · OpenAPI · schemas · webhooks · sandbox. At `dev.kyeprotocol.com`. |
| 8 | **KYE Admin Console™** | Owner-only operator console (`admin.kyeprotocol.com`). **Never appears in public navigation.** |

## 4. The ten engines

| # | Engine | Owning rail |
|---|---|---|
| 1 | **Entity Engine** | Authority Rail |
| 2 | **Authority Engine** | Authority Rail |
| 3 | **Purpose & Scope Engine** | Purpose & Scope Rail |
| 4 | **State Engine** | Runtime Decision Rail |
| 5 | **Rules Engine** | Runtime Decision Rail |
| 6 | **Decision Engine** | Runtime Decision Rail |
| 7 | **Evidence Engine** | Evidence & Replay Rail |
| 8 | **Replay Engine** | Evidence & Replay Rail |
| 9 | **Directory Engine** | Directory & Assurance Rail |
| 10 | **Ecosystem Engine** | Ecosystem Rail |

Engines **decide deterministically**. Agents — Temporal-style
workflows such as the revocation cascade orchestrator and the
evidence-pack assembly orchestrator — **orchestrate** calls to
engines but never emit engine outputs themselves. The Decision Engine
runs synchronously; async orchestration around it is owned by a
workflow agent, never confused with the engine itself.

## 5. The eight public profiles

| # | Profile | What it normalises |
|---|---|---|
| 1 | **KYE Core Profile™** | Entity model, lifecycle, delegation, scope, decision, audit, proof |
| 2 | **KYE Agent Entity Profile™** | AI-agent / model / capability identity + attestation |
| 3 | **KYE Operating Model Profile™** | Pre-runtime authority design + behaviour model |
| 4 | **KYE Authority Profile™** | Delegation chains, grants, graphs, revocation |
| 5 | **KYE Purpose & Scope Profile™** | Purpose Permission™, admissibility, scope, restrictions |
| 6 | **KYE Runtime Decision Profile™** | PDP shape, rules, obligations, continuity, commit boundary |
| 7 | **KYE Evidence & Replay Profile™** | Decision record, Decision Map™, Evidence Pack™, audit chain, Replay Proof™ |
| 8 | **KYE Assurance Profile™** | Directory, conformance, certification, regulatory mappings |

The catalogue is **8 public profiles + sector extensions**. Sector
profiles (Healthcare, Payments, Open Banking, Sovereign AI, Agent
Purchasing, Custody, Treasury, Capital Markets, Insurance) are
extensions of the eight above — they get their own spec doc; they do
not get top-level placement.

## 6. The seventeen schema namespaces

Every JSON schema, regardless of which profile authored it, MUST live
under exactly one of these top-level families:

```
kye.entity.*           kye.operating_model.*   kye.authority.*
kye.purpose.*          kye.scope.*             kye.state.*
kye.rules.*            kye.decision.*          kye.evidence.*
kye.replay.*           kye.directory.*         kye.assurance.*
kye.partner.*          kye.connector.*         kye.developer.*
kye.billing.*          kye.admin.*
```

## 7. Problem

### 7.1 Fragmented identity

One agent typically holds three or four identities at once: a SPIFFE
SVID for workload attestation, an OAuth `client_id` for the API
gateway, a vendor-specific KYA passport for payment rails, and a
model card for inference governance. Each format is reconcilable only
by hand; auditors stitch traces by timestamp.

### 7.2 Static authorisation

OAuth scopes and KYC files describe state at issuance. Neither
propagates a revocation. When a delegated agent is compromised, the
human delegator may not learn about it until the next compliance
review.

### 7.3 Unprovable history

Audit logs are vendor-specific. The decision, the inputs, the
obligations and the cascade are not portable. Audit events are
durably ordered and publicly committed; the construction is part of
the patent track and is not disclosed here.

## 8. Conceptual model

KYE Protocol™ surfaces the 9-element kernel through eight first-class
on-the-wire records:

- `Entity` — any actor or resource. Lifecycle, classification,
  assurance. Identified by a **KYEID™**.
- `Delegation` — actor may act for subject, granted by delegator,
  within scope, for allowed actions.
- `Scope` — bundle of constraints + obligations; attenuable through
  `parent_scope_id`.
- `PurposePermission` — the scoped grant binding *which entity*, for
  *which purpose*, against *which data classes*, under *which
  restrictions*, for *which time window*. Admitted by the
  Admissibility check upstream of the Authority Gate™.
- `Credential` — signed assertion about an entity.
- `Attestation` — workload-identity binding.
- `Signal` — reactive event on the bus (stop / quarantine / revoke /
  cascade); the drift class that drives the **Resilience Loop™**.
- `PolicyDecision` — record of an authorise call, projected as a
  signed **Decision Map™**.
- `AuditEvent` — append-only entry written to the **AI Call Ledger™**.

### 8.1 Six-dimension state

Every entity has six independent state dimensions, each transitioning
on its own:

| dimension | values |
|---|---|
| `entity_state` | provisional, active, suspended, quarantined, stopped, tombstoned |
| `authority_state` | none, scoped, elevated, break_glass, frozen |
| `delegation_state` | active, parent_revoked, self_revoked, expired, scope_violated |
| `credential_state` | none, valid, expired, revoked, signature_invalid |
| `recovery_state` | healthy, recovery_requested, recovery_decided, compromised, rotated |
| `risk_state` | nominal, elevated, watch, denylisted |

A composition matrix in `private/specs/state/state-composition-matrix.md`
publishes the legal/illegal composed states and break-glass entry
conditions.

### 8.2 Cascade revocation

When an entity is stopped, quarantined, revoked or marked compromised,
downstream authorities are no longer usable. The propagation mechanism
is part of the patent track and is not disclosed here. The
**Resilience Loop™** is what closes the feedback path:
*detect drift → revoke → re-grant → replay → improve* — without that
loop, the system is not conformant.

## 9. Contract surface

v1.0 publishes:

- 112 OpenAPI operations across 87+ runtime endpoints
- 272 JSON Schemas (JSON Schema 2020-12, absolute `$id`)
- 31 validated example payloads
- 37 black-box conformance fixtures

Resource families: Entities, Delegations, Scopes, Purpose Permissions,
Access Rights, Credentials, Attestations, Capabilities, Capability
Grants, Runtime (authorize / invoke), Signals, Webhooks, Audit,
Evidence Packs, Transparency, Federation, Recoveries, Break-Glass
Grants, Compromise Reports, Keys, Conformance, plus Payments families.

## 10. Profiles (8 public profiles + sector extensions)

Public catalogue is the eight listed in §5. Sector extensions ship
alongside Core, Gateway, Federation, Credentials, Attestation,
Signals, Transparency, Conformance, Treasury, Custody, Healthcare,
Telemetry, **Capability** (skills / tools / MCP / connectors /
playbooks / model_profiles), **Recovery** (recovery requests,
decisions, signed proofs, break-glass grants, compromise reports),
Payments — plus 3 payment overlays (EU, Card, High-Assurance).

## 11. Sectors

Retail & commercial banking; payments & cards; healthcare & life
sciences; capital markets & treasury; custody & digital-asset
operators; insurance & underwriting; AI labs & agent platforms;
public sector & defence; marketplaces & platforms.

## 12. Compliance

`private/specs/compliance/control-mappings.md` ships **289 control
mappings** across SOC 2, ISO 27001:2022, PCI DSS 4.0, PSD2/PSD3,
DORA, NIS2, EU AI Act, NIST 800-207, HIPAA. Each row points to the
specific KYE™ artefact (endpoint, schema, profile section, fixture).

## 13. Conformance & certification

37 black-box fixtures speak only HTTP; any conformant implementation
can be tested with the same pack. The conformance reporter emits
machine-readable evidence (`schemas/conformance-report.json`) and
ships as the **KYE Conformance Pack™**.

Quantitative SLA tiers (Tier-1 Bank / Tier-2 Mid-market / Tier-3
Reference) with p50, p99, throughput, cascade-latency targets are
published in the SLA conformance tier spec.

## 14. Developer surface

- **KYE™ MCP Server** — exposes Gateway calls as MCP tools; the only
  sanctioned channel for a model-side agent to call the kernel.
- **KYE™ MCP Gateway** — edge-deployed front door; Authority Gate™
  fire, Purpose Permission™ admit, audit fan-out to the AI Call
  Ledger™.
- **KYE SDK™** — first-party TypeScript / Python / Go bindings.
- **KYE Conformance Pack™** — the shippable fixtures + harness +
  signed report a third-party runtime delivers to claim compliance.

## 15. Directory & assurance

- **KYE Directory™** — the lookup surface across eleven indices
  (entity, engines, rails, surfaces, profiles, schemas, vocabulary,
  registry, templates, evidence headers, audit headers).
- **KYE Authority Search™** — query language + UI for Authority Graph™
  traversal.
- **KYE Evidence Finder™** — search across Evidence Packs and
  Decision Maps™.
- **KYE Investigation Console™** — auditor/regulator workbench:
  assemble incident packs, run blast-radius queries, sign exports.

## 16. Operating Model — readiness to runtime

The **Operating Model™** is the pre-runtime artefact declaring *who
acts, on whose authority, for what purpose, under which rules, with
what evidence, revoked by whom*. The **Authority Model™** is the
subset describing the delegation graph and grant types. The
**Behaviour Model™** is the subset describing allowed actions,
obligations, stop-conditions and escalation paths. The **Control
Compiler™** turns all three into runnable rule bundles, evidence
triggers and webhook contracts. No runtime decision fires without a
signed, compiled Operating Model upstream.

## 17. Partner Rail

The public Partner surface is **two engines sharing one kernel**:

- **KYE Partner Engine™** — operator-side. Runs the partner
  programme: registration, certification, scope, deal registration,
  widget licensing, revenue share.
- **KYE Partner Governance Rail™** — customer-side. Governs partners
  acting on the customer's behalf.

Plus **KYE Partner App™** (Android-first mobile workspace) and **KYE
KYE Widgets™** (embeddable catalogue partners place in their own
product to carry KYE™ authority into their UI).

## 18. Normative addenda (gap-closure register)

15 / 15 protocol-design gaps closed at the spec contract level.
Algorithms remain in the patent track.

**Blockers (5):** state-composition transition matrix; wire version
negotiation; cascade contract (algorithm not published in this
repository); RFC 7807 problem+json error envelope; MCP capability
subset.

**Important (5):** recovery m-of-n approval; conformance-report
schema (promoted to v1.0); payments post-execution lifecycle;
telemetry MUST + OTLP/CloudEvents; quantitative SLA tiers.

**Polish (5):** selective disclosure + GDPR right-to-erasure;
cryptographic agility; capability dependency + supply-chain
attestation; multi-region geo-replication; vocabulary completeness.

## 19. Security & threat model

The reference implementation defends against:

- Replay attacks
- Tampered audit events — audit events are bound to their
  predecessors; the exact binding is part of the patent track and is
  not disclosed here
- Stale revocations — the propagation mechanism is part of the patent
  track and is not disclosed here
- Forged credentials — audit and credential records carry
  cryptographic signatures verifiable by a public key set
  (the signature suite is part of the patent track and is not disclosed here)
- Approval timeout abuse
- Compromised actor (cascade revoke + recovery + key rotation)
- Lost or rotated keys
- Forensic back-dating (point-in-time replay backed by the Execution
  Context Seal™ and Replay Proof™)

## 20. Governance

Vocabulary, schemas, OpenAPI specs and reference Gateway behaviour are
published openly under Apache License 2.0. Specific mechanism designs
(decision algorithms, signal propagation, scope attenuation,
signing-suite construction) sit in a separate patent track and are
not disclosed in the public repositories pre-filing.

Trademark policy: KYE™, KYE Protocol™ and Know Your Entity™ refer to
the protocol as published. Forks, modifications and unrelated projects
must not use the marks to identify themselves.

## 21. Roadmap

- **v1.1:** sector overlays for healthcare (clinical / payer / research,
  42 CFR Part 2); extended signal-bus durability options.
- **v1.2:** certification programme + independent test-vector runners;
  vendor self-attestation portal.
- **v2.0:** Federation v2 with multi-hop attenuation; patent-track
  algorithms move to royalty-free open standard.

## License

Apache License 2.0. KYE™, KYE Protocol™ and Know Your Entity™ are
trademarks of the KYE Protocol™ project.

— KYE Protocol™ Project, 2026.
