/* Decision flow scenarios for the live walkthrough.
 *
 * Illustrative scenarios only. The production decision-engine
 * pipeline (per-stage check ordering, cacheability rules, deferral
 * rules, cascade propagation) is part of the patent track and is not
 * disclosed in this repository. The steps below describe outcomes
 * only — not the internal sequence by which they are produced.
 */
export const FLOW_SCENARIOS = {
  allow: {
    decision: "allow_with_constraints",
    reasons: ["allow_default"],
    obligations: ["audit.emit"],
    heroSteps: [1, 2],
    steps: [
      "Calling app calls <code>POST /v1/runtime/authorize</code> with the proposed action.",
      "KYE<span class=\"tm\">&trade;</span> returns <code>allow_with_constraints</code> + a signed Decision Map<span class=\"tm\">&trade;</span>.",
      "App proceeds; the audit chain is appended in the background.",
    ],
  },
  approval: {
    decision: "require_approval",
    reasons: ["approval_required"],
    obligations: ["approval.required", "audit.emit"],
    heroSteps: [1, 2],
    steps: [
      "Calling app calls <code>/v1/runtime/authorize</code> for a high-risk action.",
      "KYE<span class=\"tm\">&trade;</span> returns <code>require_approval</code>.",
      "An <code>Approval</code> record is created; the app holds the request until <code>POST /v1/approvals/{id}/approve</code> arrives.",
    ],
  },
  "deny-stop": {
    decision: "deny",
    reasons: ["actor_unavailable"],
    obligations: [],
    heroSteps: [1, 2],
    steps: [
      "Earlier: a stop signal targeted the actor.",
      "Calling app calls <code>/v1/runtime/authorize</code>; KYE<span class=\"tm\">&trade;</span> returns <code>deny</code>.",
    ],
  },
  "deny-revoke": {
    decision: "deny",
    reasons: ["delegation_unavailable"],
    obligations: [],
    heroSteps: [1, 2],
    steps: [
      "Delegation was revoked via <code>POST /v1/delegations/{id}/revoke</code>.",
      "Subsequent <code>/v1/runtime/authorize</code> calls return <code>deny</code>.",
    ],
  },
};
