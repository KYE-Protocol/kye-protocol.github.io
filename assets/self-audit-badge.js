/**
 * self-audit-badge.js — Constitution §0.3 (the protocol governs itself).
 *
 * Live, verifiable proof on the homepage that KYE Protocol™ holds ITSELF
 * to the same bar it holds a customer's AI action to. Mounts on the
 * element carrying [data-self-audit-badge] (the above-the-fold
 * self-governance band on index.html).
 *
 * It does NOT invent a data source. It re-reads the SAME published,
 * signed self-audit artefacts the canonical /trust-self-audit.html page
 * and the live transparency log read:
 *
 *   trust/self-audit/self-audit-run.json   — the latest run record
 *   trust/self-audit/engine-health.json    — point-in-time engine health
 *
 * Both are EdDSA-signed over RFC-8785-canonical JSON; their public
 * verification key is published at trust/self-audit-jwks.json. The band's
 * HTML already carries the latest snapshot's values baked in as a
 * no-JavaScript fallback (kept honest — they are the real committed
 * values, never placeholders). This hydrator refreshes the status chip,
 * the test/engine tallies, the signing-key id, and the relative
 * timestamp from the live artefacts, and degrades silently to the baked
 * fallback if the fetch fails or JS is off.
 *
 * Honest framing (§0.25 / §70): the band says "evidenced · governed ·
 * replay-verifiable", never "trust us". The differentiator is that a
 * visitor can verify the signature themselves, offline, against the
 * published JWKS — no portal log-in, no vendor cooperation.
 */

const RUN_URL    = "trust/self-audit/self-audit-run.json";
const HEALTH_URL = "trust/self-audit/engine-health.json";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/* Resolve an artefact URL relative to this module so the hydrator works
   from every public/site/ subpath without baking an absolute origin. */
function artefactURL(rel) {
  try {
    const here = import.meta && import.meta.url;
    if (here) return new URL("../" + rel, here).toString();
  } catch (_) { /* fall through */ }
  return "/" + rel;
}

function relativeTime(iso) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return null;
  const secs = Math.round((Date.now() - then) / 1000);
  if (secs < 0) return "just now";
  const units = [
    ["year", 31536000], ["month", 2592000], ["day", 86400],
    ["hour", 3600], ["minute", 60],
  ];
  for (const [name, span] of units) {
    const n = Math.floor(secs / span);
    if (n >= 1) return `${n} ${name}${n === 1 ? "" : "s"} ago`;
  }
  return "just under a minute ago";
}

function setText(host, sel, value) {
  if (value == null) return;
  const el = host.querySelector(sel);
  if (el && el.textContent !== String(value)) el.textContent = String(value);
}

function applyRun(host, run) {
  const p = run && run.payload;
  if (!p) return;
  const passed = p.result === "passed";
  const chip = host.querySelector("[data-sab-chip]");
  if (chip) {
    chip.classList.toggle("is-pass", passed);
    chip.classList.toggle("is-review", !passed);
    const label = chip.querySelector("[data-sab-chip-label]");
    if (label) label.textContent = passed ? "passing" : "routed to human review";
  }
  const s = p.summary || {};
  if (typeof s.tests_passed === "number" && typeof s.tests_total === "number") {
    setText(host, "[data-sab-tests]", `${s.tests_passed} / ${s.tests_total}`);
  }
  if (Array.isArray(p.profiles_tested)) {
    setText(host, "[data-sab-profiles]", String(p.profiles_tested.length));
  }
  const kid = run.signature && run.signature.kid;
  if (kid) setText(host, "[data-sab-kid]", kid);
  if (p.completed_at) {
    const rel = relativeTime(p.completed_at);
    const tEl = host.querySelector("[data-sab-when]");
    if (tEl) {
      if (rel) tEl.textContent = rel;
      tEl.setAttribute("datetime", p.completed_at);
      tEl.setAttribute("title", p.completed_at);
    }
  }
}

function applyHealth(host, health) {
  const p = health && health.payload;
  if (!p || !p.engines) return;
  const engines = Object.values(p.engines);
  const total = engines.length;
  const healthy = engines.filter((v) => v === "healthy").length;
  if (total) setText(host, "[data-sab-engines]", `${healthy} / ${total}`);
}

async function load(url) {
  const res = await fetch(artefactURL(url), {
    credentials: "omit",
    cache: "no-cache",
  });
  if (!res.ok) throw new Error(`fetch ${url} → ${res.status}`);
  return res.json();
}

export function initSelfAuditBadge() {
  const host = document.querySelector("[data-self-audit-badge]");
  if (!host || host.dataset.sabMounted) return;
  host.dataset.sabMounted = "1";

  // Progressive enhancement only — the band already renders the real,
  // committed snapshot from server-side HTML. Never block the band on the
  // fetch; on any failure the baked fallback stays exactly as shipped.
  if (typeof fetch !== "function") return;

  load(RUN_URL)
    .then((run) => {
      if (run && run.payload && run.payload.schema_version === "kye.self_audit_run.v1") {
        applyRun(host, run);
        host.dataset.sabLive = "1";
      }
    })
    .catch(() => { /* baked fallback stays */ });

  load(HEALTH_URL)
    .then((health) => {
      if (health && health.payload && health.payload.schema_version === "kye.engine_health.v1") {
        applyHealth(host, health);
      }
    })
    .catch(() => { /* baked fallback stays */ });
}
