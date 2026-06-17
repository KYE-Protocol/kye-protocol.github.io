// GENERATED — do NOT edit. Browser copy of scripts/lib/ai-adoption-navigator-score.mjs
// + the public scoring tables compiled from the canonical KYE scoring manifest (§0).
// (the ONE canonical scorer + question bank, §0). Regenerate:
//   node scripts/build-ai-adoption-navigator-browser.mjs
/**
 * ai-adoption-navigator-score.mjs — deterministic KYE AI Adoption Navigator™ scorer.
 *
 * The ONE scorer (§0). Pure function: a set of self-assessment answers + the
 * canonical manifest scoring tables in, a scored output (kye.ai_adoption_journey_report.v1
 * `scored` block + recommended pilot + required controls) out. Same input ⇒
 * byte-identical scored content (no wall-clock / random in the result).
 *
 * It is PRE-adoption (greenfield): it maps OPPORTUNITY × AUTHORITY-RISK onto a
 * recommended first governed pilot. It is canonically DISTINCT from the §0.26
 * Authority Risk Profiler™ (which diagnoses authority gaps on EXISTING uses).
 *
 * It does NOT define a parallel risk taxonomy or scorer: the authority overlay
 * maps band-for-band onto the §15 §7.9 L1–L5 conformance ladder, the risk tier
 * is drawn from kye:dictionary:risk-classes (EU-AI-Act-floored), and the use-case
 * category comes from kye:dictionary:genai-use-case-taxonomy — all REUSED.
 *
 * Environment-agnostic ESM (node 20+, Cloudflare Workers, browsers). The browser
 * copy at public/site/assets/ai-adoption-navigator-score.js is derived from this
 * file by scripts/build-ai-adoption-navigator-browser.mjs (folded into
 * build-derived-all so a scorer change regenerates the asset, §0.20).
 */
export const NAVIGATOR_VERSION = "ai-adoption-navigator/1.0.0";

// Pick the option object for a given answer value within a question.
function optionFor(question, value) {
  return (question.options || []).find((o) => o.value === value) || null;
}

/**
 * score(answers, manifest) — pure deterministic scorer.
 *   answers: [{ question_id, value }]
 *   manifest: the kye.ai_adoption_navigator_manifest.v1 object (question bank + tables)
 * Returns { scored, recommended_pilot, required_controls }.
 */
export function score(answers, manifest) {
  const byId = new Map((answers || []).map((a) => [a.question_id, a.value]));
  const qById = new Map((manifest.questions || []).map((q) => [q.id, q]));

  const pick = (qid) => {
    const q = qById.get(qid);
    if (!q) return null;
    const v = byId.get(qid);
    if (v == null) return null;
    return optionFor(q, v);
  };

  // --- Authority overlay + conformance level (REUSED §15 §7.9 ladder) ---
  const authOpt = pick("q-authority");
  const authority_overlay = (authOpt && authOpt.authority_overlay) || "assistive";
  const conformance_level = manifest.authority_overlay_ladder[authority_overlay] || "L1";

  // --- Use-case category (REUSED genai-use-case-taxonomy) ---
  const ucOpt = pick("q-use-case");
  const use_case_category = (ucOpt && ucOpt.use_case_category) || "knowledge_retrieval";
  const isAgentic = !!(ucOpt && ucOpt.agentic);

  // --- Authority-complexity score: overlay floor + summed answer weights,
  // normalised to 0..100 against the manifest's theoretical maximum (so the
  // band ceilings are intuitive percentages, not raw points). Deterministic:
  // the maximum is a pure function of the manifest. ---
  let raw = manifest.overlay_floor_weight[authority_overlay] || 0;
  for (const q of manifest.questions || []) {
    const o = pick(q.id);
    if (o && typeof o.weight === "number") raw += o.weight;
  }
  let maxRaw = Math.max(...Object.values(manifest.overlay_floor_weight || { x: 0 }));
  for (const q of manifest.questions || []) {
    const ws = (q.options || []).filter((o) => typeof o.weight === "number").map((o) => o.weight);
    if (ws.length) maxRaw += Math.max(...ws);
  }
  const authority_complexity_score = maxRaw > 0
    ? Math.max(0, Math.min(100, Math.round((raw / maxRaw) * 100)))
    : 0;

  // --- Risk tier + oversight mode (REUSED risk-classes tiers) ---
  // Bands are sorted ascending by max_score; first band whose ceiling we fall under wins.
  const bands = [...(manifest.risk_tier_bands || [])].sort((a, b) => a.max_score - b.max_score);
  let band = bands[bands.length - 1] || { tier: "unacceptable", oversight_mode: "prohibited" };
  for (const b of bands) {
    if (authority_complexity_score <= b.max_score) { band = b; break; }
  }
  const risk_tier = band.tier;
  const oversight_mode = band.oversight_mode;

  // --- Value signal (opportunity axis) ---
  const valOpt = pick("q-value");
  const value_signal = (valOpt && valOpt.value_signal) || "moderate";
  const valueRank = (manifest.value_rank || {})[value_signal] || 1;

  // --- Impact × risk + authority-overlay quadrant ---
  let impact_risk_quadrant;
  if (risk_tier === "unacceptable") {
    impact_risk_quadrant = "do-not-adopt";
  } else if (valueRank <= 1) {
    impact_risk_quadrant = "deprioritise";
  } else if (risk_tier === "high") {
    impact_risk_quadrant = "govern-first";
  } else {
    impact_risk_quadrant = "start-here";
  }

  const scored = {
    use_case_category,
    authority_overlay,
    conformance_level,
    authority_complexity_score,
    risk_tier,
    oversight_mode,
    value_signal,
    impact_risk_quadrant,
  };

  // --- Required controls (deterministic, derived from answers + catalogue) ---
  const dataOpt = pick("q-data-sensitivity");
  const regOpt = pick("q-regulated-domain");
  const evidOpt = pick("q-evidence-need");
  const hasPersonalData = dataOpt && (dataOpt.value === "personal" || dataOpt.value === "special");
  const isRegulated = (regOpt && regOpt.value !== "no") || (evidOpt && evidOpt.value === "regulatory");
  const needsEvidence = (evidOpt && evidOpt.value !== "no");

  const required_controls = [];
  for (const c of manifest.control_catalogue || []) {
    let include = false;
    switch (c.applies_when) {
      case "always": include = true; break;
      case "agentic": include = isAgentic || authority_overlay !== "assistive"; break;
      case "action-taking": include = authority_overlay === "action-taking" || authority_overlay === "autonomous"; break;
      case "personal-data": include = !!hasPersonalData; break;
      case "regulated": include = !!isRegulated; break;
      case "evidence": include = !!needsEvidence || !!isRegulated; break;
      default: include = false;
    }
    if (include) required_controls.push({ control: c.control, why: c.why });
  }
  if (required_controls.length === 0) {
    required_controls.push({
      control: "Lifecycle logging for the AI use",
      why: "Even minimal-risk use carries lightweight provenance so the use stays accountable.",
    });
  }

  // --- Recommended first governed pilot ---
  const pilotTitleByQuadrant = {
    "start-here": `Governed pilot: ${use_case_category.replace(/_/g, " ")}`,
    "govern-first": `Controls-first pilot: ${use_case_category.replace(/_/g, " ")}`,
    "deprioritise": `Low-risk warm-up pilot: ${use_case_category.replace(/_/g, " ")}`,
    "do-not-adopt": `Re-scope before any pilot: ${use_case_category.replace(/_/g, " ")}`,
  };
  const pilotRationale = {
    "start-here": "High value with governable authority-risk — the strongest candidate for your first governed pilot. Run it under the required controls below.",
    "govern-first": "High value but high unmanaged-authority risk — adopt only once the required controls are in place. Stand up the controls, then pilot.",
    "deprioritise": "Limited business value relative to effort — a safe place to build governance muscle, but prioritise higher-value, governable use cases first.",
    "do-not-adopt": "This use sits in the unacceptable risk tier as scoped. Re-scope the authority, data, or reversibility before considering any pilot.",
  };
  const recommended_pilot = {
    title: pilotTitleByQuadrant[impact_risk_quadrant],
    rationale: pilotRationale[impact_risk_quadrant],
    engagement_sku_hint: impact_risk_quadrant === "do-not-adopt" ? undefined : "KYE-NAVIGATOR-DIAGNOSTIC-001",
  };
  if (recommended_pilot.engagement_sku_hint === undefined) delete recommended_pilot.engagement_sku_hint;

  return { scored, recommended_pilot, required_controls };
}

// Canonical input string for the replay hash — stable field order (the hash preimage).
export function canonicalInputString(answers) {
  const sorted = [...(answers || [])].sort((a, b) => a.question_id.localeCompare(b.question_id));
  return JSON.stringify(sorted.map((a) => ({ question_id: a.question_id, value: a.value })));
}

// Web-Crypto SHA-256 — identical in node 20+, Cloudflare Workers, browsers.
export async function sha256Hex(s) {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const NAVIGATOR_MANIFEST = Object.freeze({
  "scorer_version": "ai-adoption-navigator/1.0.0",
  "questions": [
    {
      "id": "q-use-case",
      "prompt": "Which best describes the AI use case you're considering first?",
      "dimension": "use_case_category",
      "options": [
        {
          "value": "knowledge-retrieval",
          "label": "Search / answer questions over our own documents",
          "use_case_category": "knowledge_retrieval",
          "agentic": false
        },
        {
          "value": "document-drafting",
          "label": "Draft documents, emails, or summaries for a human to review",
          "use_case_category": "document_drafting",
          "agentic": false
        },
        {
          "value": "customer-support",
          "label": "Answer customers directly in a support channel",
          "use_case_category": "customer_support_agent",
          "agentic": true
        },
        {
          "value": "decisioning",
          "label": "Score, triage, or recommend a decision (e.g. claims, credit, eligibility)",
          "use_case_category": "decision_support",
          "agentic": true
        },
        {
          "value": "transacting",
          "label": "Take an action in a system of record (book, pay, adjust, approve)",
          "use_case_category": "transaction_agent",
          "agentic": true
        }
      ]
    },
    {
      "id": "q-authority",
      "prompt": "How much authority would the AI hold over the consequential action?",
      "dimension": "authority_overlay",
      "options": [
        {
          "value": "assistive",
          "label": "It only drafts/suggests; a human does everything consequential",
          "authority_overlay": "assistive"
        },
        {
          "value": "decision-support",
          "label": "It recommends; a human chooses and enacts",
          "authority_overlay": "decision-support"
        },
        {
          "value": "action-taking",
          "label": "It takes the action within bounds we set, per action",
          "authority_overlay": "action-taking"
        },
        {
          "value": "autonomous",
          "label": "It acts across the workflow on its own; we monitor",
          "authority_overlay": "autonomous"
        }
      ]
    },
    {
      "id": "q-reversibility",
      "prompt": "If the AI gets it wrong, how reversible is the outcome?",
      "dimension": "reversibility",
      "options": [
        {
          "value": "trivial",
          "label": "Trivially reversible (a draft, an internal note)",
          "weight": 0
        },
        {
          "value": "recoverable",
          "label": "Recoverable with effort (a sent email, a scheduled task)",
          "weight": 12
        },
        {
          "value": "costly",
          "label": "Costly or slow to reverse (a payment, a customer commitment)",
          "weight": 24
        },
        {
          "value": "irreversible",
          "label": "Effectively irreversible (a regulated approval, a safety action)",
          "weight": 36
        }
      ]
    },
    {
      "id": "q-data-sensitivity",
      "prompt": "What kind of data would the AI touch?",
      "dimension": "data_sensitivity",
      "options": [
        {
          "value": "public",
          "label": "Public or non-sensitive internal data",
          "weight": 0
        },
        {
          "value": "confidential",
          "label": "Commercially confidential data",
          "weight": 8
        },
        {
          "value": "personal",
          "label": "Personal data (customers, employees)",
          "weight": 16
        },
        {
          "value": "special",
          "label": "Special-category / regulated data (health, financial, biometric)",
          "weight": 24
        }
      ]
    },
    {
      "id": "q-regulated-domain",
      "prompt": "Does the use case sit in a regulated decision domain?",
      "dimension": "regulated_domain",
      "options": [
        {
          "value": "no",
          "label": "No specific sector regulation applies",
          "weight": 0
        },
        {
          "value": "sector-light",
          "label": "Some sector rules apply (e.g. marketing, consumer)",
          "weight": 10
        },
        {
          "value": "sector-heavy",
          "label": "Heavily regulated decision (credit, insurance, health, safety)",
          "weight": 22
        }
      ]
    },
    {
      "id": "q-affects-people",
      "prompt": "Does the outcome materially affect individuals?",
      "dimension": "affects_people",
      "options": [
        {
          "value": "no",
          "label": "No direct effect on individuals",
          "weight": 0
        },
        {
          "value": "indirect",
          "label": "Indirect effect (efficiency, internal routing)",
          "weight": 8
        },
        {
          "value": "direct",
          "label": "Direct effect on a person (a service, a decision about them)",
          "weight": 18
        }
      ]
    },
    {
      "id": "q-autonomy-scope",
      "prompt": "How broad is the action scope you'd give it?",
      "dimension": "autonomy_scope",
      "options": [
        {
          "value": "single",
          "label": "A single, narrow task",
          "weight": 0
        },
        {
          "value": "bounded",
          "label": "A bounded set of related tasks",
          "weight": 8
        },
        {
          "value": "open",
          "label": "An open-ended workflow with many possible actions",
          "weight": 18
        }
      ]
    },
    {
      "id": "q-oversight-readiness",
      "prompt": "What human oversight could you realistically put in place?",
      "dimension": "oversight_readiness",
      "options": [
        {
          "value": "per-action",
          "label": "A human can review each action before it commits",
          "weight": 0
        },
        {
          "value": "sampled",
          "label": "We can review a sample and monitor in aggregate",
          "weight": 8
        },
        {
          "value": "after-the-fact",
          "label": "Mostly after-the-fact review",
          "weight": 16
        },
        {
          "value": "none",
          "label": "We have no realistic oversight capacity yet",
          "weight": 26
        }
      ]
    },
    {
      "id": "q-value",
      "prompt": "What's the business value if this works well?",
      "dimension": "value_signal",
      "options": [
        {
          "value": "low",
          "label": "Marginal — a nice-to-have",
          "value_signal": "low"
        },
        {
          "value": "moderate",
          "label": "Moderate — a useful efficiency gain",
          "value_signal": "moderate"
        },
        {
          "value": "high",
          "label": "High — significant, measurable value",
          "value_signal": "high"
        },
        {
          "value": "transformational",
          "label": "Transformational — reshapes a core process",
          "value_signal": "transformational"
        }
      ]
    },
    {
      "id": "q-evidence-need",
      "prompt": "Would you need to PROVE later why the AI did what it did?",
      "dimension": "evidence_need",
      "options": [
        {
          "value": "no",
          "label": "No audit or proof requirement",
          "weight": 0
        },
        {
          "value": "internal",
          "label": "Internal accountability only",
          "weight": 6
        },
        {
          "value": "regulatory",
          "label": "Yes — to a regulator, auditor, or in a dispute",
          "weight": 16
        }
      ]
    }
  ],
  "authority_overlay_ladder": {
    "assistive": "L1",
    "decision-support": "L2",
    "action-taking": "L3",
    "autonomous": "L4"
  },
  "risk_tier_bands": [
    {
      "tier": "minimal",
      "max_score": 24,
      "oversight_mode": "none"
    },
    {
      "tier": "limited",
      "max_score": 49,
      "oversight_mode": "human-in-the-loop"
    },
    {
      "tier": "high",
      "max_score": 79,
      "oversight_mode": "human-over-the-loop"
    },
    {
      "tier": "unacceptable",
      "max_score": 100,
      "oversight_mode": "prohibited"
    }
  ],
  "overlay_floor_weight": {
    "assistive": 0,
    "decision-support": 8,
    "action-taking": 20,
    "autonomous": 34
  },
  "value_rank": {
    "low": 1,
    "moderate": 2,
    "high": 3,
    "transformational": 4
  },
  "control_catalogue": [
    {
      "id": "purpose-scope",
      "control": "Purpose & scope check at the action boundary (Purpose Permission™)",
      "applies_when": "agentic",
      "why": "Bind every consequential action to a declared purpose before it runs (§12)."
    },
    {
      "id": "evidence-pack",
      "control": "Evidence Pack™ sealed per consequential action",
      "applies_when": "evidence",
      "why": "Make every decision replay-provable for audit, regulator, or dispute (§13)."
    },
    {
      "id": "oversight-envelope",
      "control": "Human oversight envelope (in-/over-the-loop) sized to the risk tier",
      "applies_when": "always",
      "why": "Match human control to the authority the AI holds (§36 GovernedUI)."
    },
    {
      "id": "delegation-scope",
      "control": "Scoped, revocable delegation envelope",
      "applies_when": "action-taking",
      "why": "Limit and revoke what the AI may do on whose behalf (§21)."
    },
    {
      "id": "data-minimisation",
      "control": "Data-use minimisation + access controls on the data it touches",
      "applies_when": "personal-data",
      "why": "Govern personal / special-category data at the moment of use (§31)."
    },
    {
      "id": "regulatory-obligation-mapping",
      "control": "Regulatory-obligation mapping for the decision domain",
      "applies_when": "regulated",
      "why": "Identify which obligations bind this use before it goes live (an abstract role you will also need)."
    },
    {
      "id": "controls-architecture",
      "control": "Controls-architecture pass from obligations to enforced controls",
      "applies_when": "regulated",
      "why": "Translate obligations into the concrete controls your architecture must enforce (an abstract role you will also need)."
    }
  ]
});
