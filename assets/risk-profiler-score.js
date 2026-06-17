// GENERATED — do NOT edit. Browser copy of scripts/lib/risk-profiler-score.mjs
// (the ONE canonical scorer, §0). Regenerate: node scripts/build-risk-profiler-browser.mjs
/**
 * risk-profiler-score.mjs — deterministic Authority Risk Profiler scorer.
 *
 * Pure function: a kye.risk_profile_input.v1 in, a kye.authority_risk_profile.v1
 * out (minus generated_at metadata). Same input ⇒ byte-identical scored content
 * (no wall-clock / random in the result). Read-only — it never mutates input or
 * touches the customer's systems (§0.26). Composes the existing risk vocab
 * (kye.risk_assessment.v1 tiers) + the canonical agentic-governance lifecycle;
 * it does NOT introduce a parallel risk engine (§0) — it aggregates a customer-
 * curated inventory into a portfolio posture.
 */
export const SCORER_VERSION = "risk-profiler-score/1.1.0";

// Canonical agentic-governance lifecycle stages (the one map, §0).
export const LIFECYCLE_STAGES = [
  "intent", "action-admissibility", "authority-resolution", "delegation-scope",
  "execution-control", "evidence", "finality", "reality-coupling",
  "contestability", "renewal-revocation",
];

const STAGE_CONTROL = {
  "intent": "Capture declared intent before any consequential action.",
  "action-admissibility": "Action Admissibility™ check at the execution boundary.",
  "authority-resolution": "Resolve who/what is acting on whose behalf.",
  "delegation-scope": "Explicit, scoped, revocable delegation envelopes.",
  "execution-control": "Pre-commit execution control with kill-switch.",
  "evidence": "Seal a replayable Evidence Pack™ per action.",
  "finality": "Authority Finality™ — deny finality on oversight failure.",
  "reality-coupling": "Reality Coupling™ — revalidate when grounding drifts.",
  "contestability": "A contestation / dispute route for every action.",
  "renewal-revocation": "Revocation that propagates, provably.",
};

const TIERS = ["minimal", "limited", "high", "unacceptable", "prohibited"];
function tierForScore(s) {
  if (s <= 15) return "minimal";
  if (s <= 40) return "limited";
  if (s <= 70) return "high";
  if (s <= 90) return "unacceptable";
  return "prohibited";
}
function autonomyPoints(t) {
  const k = String(t || "").toLowerCase();
  if (/full|autonomous|unsupervised|tier[ -]?[45]/.test(k)) return 20;
  if (/high|supervised-rare|tier[ -]?3/.test(k)) return 12;
  if (/medium|tier[ -]?2/.test(k)) return 6;
  return 0;
}

function agentPoints(a) {
  let p = autonomyPoints(a.autonomy_tier);
  const r = [];
  if (a.can_self_modify) { p += 25; r.push("self-modifying-agent"); }
  if (a.can_spawn_subagents) { p += 15; r.push("spawns-subagents"); }
  if (a.acts_on_behalf_of_declared === false) { p += 20; r.push("principal-undeclared"); }
  if (a.human_approval_required === false) { p += 10; r.push("no-human-approval"); }
  return { p: Math.min(100, p), reason: r[0] || "agent-authority-surface" };
}
function toolPoints(t) {
  let p = 0; const r = [];
  if (t.high_risk) { p += 20; r.push("high-risk-tool"); }
  if (t.write_access) { p += 10; r.push("write-access-tool"); }
  if (t.external) { p += 10; r.push("external-tool"); }
  return { p: Math.min(100, p), reason: r[0] || "tool-authority-surface" };
}
function workflowPoints(w) {
  let p = 0; const r = [];
  if (w.consequential && !w.dual_control) { p += 25; r.push("consequential-no-dual-control"); }
  else if (w.consequential) { p += 8; r.push("consequential-workflow"); }
  return { p: Math.min(100, p), reason: r[0] || "workflow-authority-surface" };
}
function dataPoints(d) {
  let p = 0; const r = [];
  if (d.cross_tenant) { p += 15; r.push("cross-tenant-data-access"); }
  if (d.contains_pii) { p += 10; r.push("pii-data-access"); }
  return { p: Math.min(100, p), reason: r[0] || "data-authority-surface" };
}

// Structural self-diagnostic of the customer's OWN estate (§0.26): clutter,
// overlaps, concentrations, bottlenecks, painpoints — derived deterministically
// from the agent↔tool graph the customer curated. Every dimension is a
// dictionary term (risk-profiler dictionary, category=estate_dimension).
function computeEstateFindings(input) {
  const agents = (input.agents || []).map((a) => ({ ref: a.agent_ref, tools: [...new Set(a.tool_refs || [])].sort(), a }));
  const toolMeta = new Map((input.tools || []).map((t) => [t.tool_ref, t]));
  const findings = [];

  // fan-in per tool (how many agents depend on it).
  const fanIn = new Map();
  for (const ag of agents) for (const t of ag.tools) fanIn.set(t, (fanIn.get(t) || []).concat(ag.ref));
  for (const [tool, refs] of [...fanIn.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const agentsOnTool = [...new Set(refs)].sort();
    if (agentsOnTool.length === 2) {
      findings.push({ dimension: "overlap", severity: "medium", subject_refs: [...agentsOnTool, tool], detail: `${agentsOnTool.length} agents share the tool ${tool} — overlapping authority paths.` });
    } else if (agentsOnTool.length >= 3) {
      findings.push({ dimension: "bottleneck", severity: agentsOnTool.length >= 5 ? "high" : "high", subject_refs: [tool, ...agentsOnTool], detail: `${agentsOnTool.length} agents route through ${tool} — a single point of dependency.` });
    }
  }

  // concentration: an agent wielding multiple high-risk tools.
  for (const ag of agents) {
    const hr = ag.tools.filter((t) => toolMeta.get(t)?.high_risk);
    if (hr.length >= 2) findings.push({ dimension: "concentration", severity: hr.length >= 3 ? "high" : "medium", subject_refs: [ag.ref, ...hr], detail: `Agent ${ag.ref} wields ${hr.length} high-risk tools — authority concentrated.` });
  }

  // clutter: agents with identical tool-sets (redundant).
  const byToolset = new Map();
  for (const ag of agents) { if (!ag.tools.length) continue; const k = ag.tools.join("|"); byToolset.set(k, (byToolset.get(k) || []).concat(ag.ref)); }
  for (const [, refs] of [...byToolset.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (refs.length >= 2) { const s = [...refs].sort(); findings.push({ dimension: "clutter", severity: "low", subject_refs: s, detail: `Agents ${s.join(", ")} have identical tool-sets — redundant authority.` }); }
  }

  // painpoint: weak-oversight agent holding a high-risk tool (acute + structural).
  for (const ag of agents) {
    const weak = ag.a.human_approval_required === false || ag.a.acts_on_behalf_of_declared === false;
    const hasHr = ag.tools.some((t) => toolMeta.get(t)?.high_risk);
    if (weak && hasHr) findings.push({ dimension: "painpoint", severity: "high", subject_refs: [ag.ref], detail: `Agent ${ag.ref} holds a high-risk tool with weak oversight (no human approval or undeclared principal).` });
  }

  return findings.sort((x, y) => (x.dimension.localeCompare(y.dimension)) || x.subject_refs.join(",").localeCompare(y.subject_refs.join(",")));
}

/** Pure, deterministic. Returns the profile object WITHOUT generated_at. */
export function computeProfile(input) {
  const declaredStages = new Set((input.declared_controls || []).map((c) => c.lifecycle_stage));
  const lifecycle_coverage = LIFECYCLE_STAGES.map((stage) => ({
    lifecycle_stage: stage,
    coverage: declaredStages.has(stage) ? "governed" : "ungoverned",
    ...(declaredStages.has(stage) ? {} : { gap_note: `No declared control for ${stage}.` }),
  }));
  const ungoverned = lifecycle_coverage.filter((c) => c.coverage === "ungoverned");

  // Per-item exposures (stable, deterministic order).
  const items = [];
  for (const a of input.agents || []) { const { p, reason } = agentPoints(a); items.push({ subject_ref: a.agent_ref, subject_kind: "agent", points: p, reason_code: reason }); }
  for (const t of input.tools || []) { const { p, reason } = toolPoints(t); items.push({ subject_ref: t.tool_ref, subject_kind: "tool", points: p, reason_code: reason }); }
  for (const w of input.workflows || []) { const { p, reason } = workflowPoints(w); items.push({ subject_ref: w.workflow_ref, subject_kind: "workflow", points: p, reason_code: reason }); }
  for (const d of input.data_accesses || []) { const { p, reason } = dataPoints(d); items.push({ subject_ref: d.data_ref, subject_kind: "data_access", points: p, reason_code: reason }); }

  const inventoryRisk = items.length ? Math.round(items.reduce((s, i) => s + i.points, 0) / items.length) : 0;
  const coverageScore = Math.round((ungoverned.length / LIFECYCLE_STAGES.length) * 100);
  const risk_score = Math.max(0, Math.min(100, Math.round(0.6 * coverageScore + 0.4 * inventoryRisk)));
  const risk_tier = tierForScore(risk_score);

  const top_exposures = items
    .filter((i) => i.points > 0)
    .sort((a, b) => (b.points - a.points) || a.subject_ref.localeCompare(b.subject_ref))
    .slice(0, 5)
    .map((i) => ({ subject_ref: i.subject_ref, subject_kind: i.subject_kind, exposure: tierForScore(i.points), reason_code: i.reason_code }));

  const recommended_controls = ungoverned.map((c) => ({ lifecycle_stage: c.lifecycle_stage, control: STAGE_CONTROL[c.lifecycle_stage] }));

  const posture_summary = `${ungoverned.length}/${LIFECYCLE_STAGES.length} lifecycle stages ungoverned across ${items.length} included item(s); ${top_exposures.length} top exposure(s). Risk tier: ${risk_tier}.`;

  return {
    schema: "kye.authority_risk_profile.v1",
    profile_id: `kye:authority-risk-profile:${input.profile_request_id.replace(/^kye:risk-profile-req:/, "")}`,
    input_ref: input.profile_request_id,
    tenant_id: input.tenant_id,
    overall: { risk_tier, risk_score, posture_summary },
    lifecycle_coverage,
    top_exposures,
    recommended_controls,
    estate_findings: computeEstateFindings(input),
    evidence: { scorer_version: SCORER_VERSION },
  };
}

// The canonical input string used for the replay hash — one definition shared by
// the gate (node), the worker (CF), and the browser dashboard, so the same input
// always hashes the same way. Keep field order stable (it is the hash preimage).
export function canonicalInputString(input) {
  return JSON.stringify({
    agents: input.agents || [],
    tools: input.tools || [],
    workflows: input.workflows || [],
    data_accesses: input.data_accesses || [],
    declared_controls: input.declared_controls || [],
  });
}

// Web-Crypto SHA-256 — works identically in node 20+, Cloudflare Workers, and
// browsers (globalThis.crypto.subtle). Replaces the node-only createHash so the
// scorer is environment-agnostic (the precondition for the client-side dashboard
// + the worker sharing this ONE module, §0).
export async function sha256Hex(s) {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Convenience: compute the profile AND stamp evidence.input_sha256 (async).
export async function computeProfileWithHash(input) {
  const profile = computeProfile(input);
  profile.evidence.input_sha256 = await sha256Hex(canonicalInputString(input));
  return profile;
}
