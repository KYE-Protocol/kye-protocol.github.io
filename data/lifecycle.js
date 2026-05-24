/* Lifecycle simulator data — DEMO SUBSET ONLY.
 *
 * The full per-entity-class transition graph (which states exist,
 * which transitions are allowed between them, which require evidence,
 * which trigger cascade revocations) is part of the patent track and
 * is not disclosed in this repository.
 *
 * The map below is a deliberately small illustrative subset used by
 * the in-browser simulator (assets/lifecycle-sim.js). It lets a
 * visitor click through a handful of representative transitions so
 * the marketing surface can demonstrate the concept without enumerating
 * the production state machine. Conformant runtimes consume the
 * canonical transition graph via the private state-engine contract.
 */
export const LIFECYCLE_TRANSITIONS = {
  active: ["suspended", "revoked"],
  suspended: ["active", "revoked"],
  revoked: [],
};
