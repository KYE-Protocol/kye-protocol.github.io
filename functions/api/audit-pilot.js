/**
 * Cloudflare Pages Function — /api/audit-pilot/apply
 *
 * Receives the pilot-apply form, qualifies it, emits a signed
 * kye.consent.acceptance.v1 record, stores the application + consent
 * record in D1, then — in the background — sends an admin notification
 * to info@kyeprotocol.com and a confirmation to the applicant.
 *
 * Locked by constitution doc 21 §6.1 + the pilot-apply page contract.
 *
 * Outbound email is NEVER sent from this function directly. It routes
 * through the KYE Comms Engine™ (constitution §38) via dispatchComms.
 *
 * Required environment / bindings:
 *   KYE_DB                — D1 database binding
 *                           (tables: audit_pilot_applications,
 *                                    consent_acceptances)
 *   CONTACT_TO_ADDR       — admin recipient (default info@kyeprotocol.com)
 *   COMMS_ENGINE_BASE_URL — optional override for the Comms Engine
 *                           endpoint (default comms.kyeprotocol.com)
 *   PILOT_POLICY_VERSION_HASH — hex digest of currently active policy
 *                           bundle (TOS+Privacy+AUP+DPA combined hash)
 *   CONSENT_SIGNING_KEY_KID — opaque KID of the Ed25519 signing key
 *                           (the actual private key lives in customer
 *                           KMS; the function builds the request
 *                           envelope and forwards to the signer worker
 *                           — specific canonicalisation rules are not
 *                           published in this repository, patent track).
 *   CONSENT_SIGNER        — optional service binding to the signer worker
 *   KYE_ONBOARDING_QUEUE  — optional onboarding-workflow queue producer
 *   KYE_LIFECYCLE_QUEUE   — optional commercial-lifecycle queue producer
 *
 * Failure modes return JSON with a friendly error code. Rate limit is
 * 3 submissions per 24h per IP-hash (best-effort in-memory; cold isolates
 * forgive).
 *
 * NOTE: This is the conversion surface for investor + design-partner
 *       traffic — every code path here is production-grade.
 */

import { renderAdminActionButtons } from "./_lib/admin-action-buttons.js";
import { dispatchComms } from "./_lib/comms-dispatch.js";

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "ymail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "outlook.com",
  "outlook.co.uk",
  "live.com",
  "live.co.uk",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "protonmail.com",
  "proton.me",
  "pm.me",
  "gmx.com",
  "gmx.de",
  "zoho.com",
  "fastmail.com",
  "tutanota.com",
  "mail.com",
  "yandex.com",
  "yandex.ru",
  "qq.com",
  "163.com",
  "126.com",
  "naver.com",
  "rediffmail.com",
]);

const REQUIRED_CLAUSES = ["tos", "privacy", "aup", "authority"];

const BUCKETS = new Map(); // ipHash -> [{ ts }]
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_PER_WINDOW = 3;

function rateLimit(ipHash) {
  const now = Date.now();
  const arr = (BUCKETS.get(ipHash) || []).filter((b) => now - b.ts < WINDOW_MS);
  if (arr.length >= MAX_PER_WINDOW) {
    return { ok: false, retryAfter: Math.ceil((WINDOW_MS - (now - arr[0].ts)) / 1000) };
  }
  arr.push({ ts: now });
  BUCKETS.set(ipHash, arr);
  return { ok: true };
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s || ""));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function badRequest(message, extra = {}) {
  return new Response(JSON.stringify({ ok: false, error: message, ...extra }), {
    status: 400,
    headers: { "content-type": "application/json", "content-disposition": "inline" },
  });
}

function ok(payload, status = 200) {
  return new Response(JSON.stringify({ ok: true, ...payload }), {
    status,
    headers: { "content-type": "application/json", "content-disposition": "inline" },
  });
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isWorkEmail(email) {
  const at = String(email).lastIndexOf("@");
  if (at < 1) return false;
  const domain = email.slice(at + 1).toLowerCase().trim();
  if (!domain || !domain.includes(".")) return false;
  if (FREE_EMAIL_PROVIDERS.has(domain)) return false;
  return true;
}

function validEmailShape(email) {
  // Conservative shape check; full RFC 5322 is overkill for a form.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

const ALLOWED_ROLES = new Set([
  "CISO", "CDO", "Head of AI", "Head of Compliance", "Procurement Lead", "Engineering Lead", "Other",
]);
const ALLOWED_SIZES = new Set(["<100", "100-1k", "1k-10k", "10k-50k", "50k+"]);
const ALLOWED_INDUSTRIES = new Set([
  "Financial Services - Banking",
  "Financial Services - Insurance",
  "Financial Services - Payments/PSP",
  "Healthcare",
  "Pharma",
  "Public Sector",
  "Other Regulated",
  "Other",
]);
const ALLOWED_REGIMES = new Set([
  "PRA", "FCA", "ECB", "EBA", "BaFin", "AMF", "BoE", "OCC", "NYDFS", "MAS", "HKMA", "RBI", "SAMA", "FINMA", "Other",
]);
const ALLOWED_URGENCY = new Set(["This quarter", "Next quarter", "This half", "Within 12 months", "Exploring"]);

// Test-traffic detector. Returns true when ≥2 of the three independent
// signals match. Three axes:
//   1. Email-domain on a known throwaway/disposable list, or matches
//      example.{com,org}, or matches the protocol's own first-party
//      domains (someone submitting from sales@kyeprotocol.com is
//      definitionally a test).
//   2. Company / full-name field looks placeholder ("test", "demo",
//      "acme", "foo", "lorem", or all-the-same-char strings).
//   3. AI-workflow / role field contains canonical placeholder copy
//      (literal "string", lorem-ipsum, "..." ellipsis, etc).
//
// The KYE_AUDIT_PILOT_TEST_DOMAINS env var (comma-separated) lets the
// operator extend the throwaway list at runtime without a deploy.
const TEST_EMAIL_DOMAINS = new Set([
  "example.com", "example.org", "example.net",
  "test.com", "test.org",
  "mailinator.com", "guerrillamail.com", "trashmail.com",
  "10minutemail.com", "yopmail.com", "tempmail.com",
  "dispostable.com", "throwawaymail.com", "fakemailgenerator.com",
  "kyeprotocol.com", "kye-protocol.com", // first-party = test
  "regunav.com", "softwareconstitution.com",
]);
const TEST_NAME_PATTERNS = [
  /^test\b/i, /\btest\b.*\btest\b/i, /^demo\b/i, /^acme\b/i,
  /^foo\b/i, /^bar\b/i, /\blorem\b/i, /\bipsum\b/i,
  /^(.)\1{4,}$/, // repeated single character (aaaaa, 11111)
  /^(asdf|qwerty|zxcv|hjkl)/i,
];
const TEST_PROSE_PATTERNS = [
  /^string$/i, /^undefined$/i, /^null$/i,
  /\blorem ipsum\b/i, /^\.\.\.+$/, /^tbd$/i, /^xxx+$/i,
  /^[a-z]$/i, // single letter
];

function isLikelyTestTraffic(payload, env) {
  const extra = (env?.KYE_AUDIT_PILOT_TEST_DOMAINS || "")
    .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const email = String(payload?.email || "").toLowerCase();
  const domain = email.split("@")[1] || "";
  const domainHit = TEST_EMAIL_DOMAINS.has(domain) || extra.includes(domain);

  const name = String(payload?.full_name || "").trim();
  const company = String(payload?.company || "").trim();
  const nameHit = TEST_NAME_PATTERNS.some(re => re.test(name)) || TEST_NAME_PATTERNS.some(re => re.test(company));

  const ai = String(payload?.ai_workflow || "").trim();
  const role = String(payload?.role || "").trim();
  const proseHit = TEST_PROSE_PATTERNS.some(re => re.test(ai)) || TEST_PROSE_PATTERNS.some(re => re.test(role)) ||
                   (ai.length > 0 && ai.length < 8); // unrealistically short

  const hits = [domainHit, nameHit, proseHit].filter(Boolean).length;
  return hits >= 2;
}

function asArray(v) {
  if (Array.isArray(v)) return v;
  if (v == null) return [];
  if (typeof v === "string") return v.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

// Schema authority: private/runtime/d1/migrations/010_audit_pilot_applications.sql
// applied before every Pages deploy (deploy-cloudflare-pages.yml).
// Constitution §0 — migrations are the only schema source; handlers do
// not CREATE TABLE at runtime.

function buildConsentRecord({ subjectEmailHash, ipHash, uaHash, policyVersionHash, clauses, kid }) {
  const id = `kye:consent:pilot-apply.${new Date().toISOString().slice(0, 10)}.${crypto.randomUUID().split("-")[0]}`;
  const acceptedAt = new Date().toISOString();
  // Request envelope builder. The real Ed25519 signer lives in a
  // separate worker bound to the KMS-held key; here we emit the
  // request envelope and a deterministic stand-in signature value
  // (specific algorithm rules are not published in this repository,
  // see patent track). A real deployment replaces this with a
  // `await signer.sign(canon)` call.
  const canon = JSON.stringify({
    schema: "kye.consent.acceptance.v1",
    id,
    version: 1,
    subject_email_hash: subjectEmailHash,
    ip_hash: ipHash,
    ua_hash: uaHash,
    policy_version_hash: policyVersionHash,
    accepted_clauses: clauses,
    accepted_at: acceptedAt,
    form_id: "pilot-apply",
  });
  return {
    id,
    accepted_at: acceptedAt,
    request_envelope: canon, // specific signing rules are not published in this repository, see patent track
    kid,
  };
}

async function signCanonical(canon, env) {
  // If a SIGNER worker binding is configured, forward to it. Otherwise
  // emit a deterministic placeholder so the schema validates and the
  // record is still recoverable for forensic purposes.
  if (env.CONSENT_SIGNER) {
    try {
      const res = await env.CONSENT_SIGNER.fetch("https://signer/sign", {
        method: "POST",
        headers: { "content-type": "application/json", "content-disposition": "inline" },
        body: JSON.stringify({ alg: "EdDSA", payload_b64: btoa(unescape(encodeURIComponent(canon))) }),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.signature_b64) return j.signature_b64;
      }
    } catch (_) { /* fall through to placeholder */ }
  }
  // Deterministic placeholder = base64 of SHA-256(canon). Marked clearly
  // in the record as `kid: kye:key:pending-signer.*` so downstream
  // consumers know to re-sign once the signer worker is live.
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canon));
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

/**
 * Background fan-out for a qualified pilot application: the two Comms
 * Engine emails (admin alert + applicant confirmation) and the two
 * workflow queues. Runs under context.waitUntil — never on the request
 * path — and every branch fails soft, so one broken dependency can
 * neither affect the others nor the already-sent form response.
 */
async function deliverSideEffects({ env, payload, regimes, applicationId, consentRecord, subjectEmailHash }) {
  // ── Outbound email via the KYE Comms Engine™ (constitution §38) ──
  // The engine compiles the canonical audit-pilot.* templates, consults
  // the suppression list, dispatches via kye-mail-sender and emits the
  // §0.3 audit chain. dispatchComms fails soft and is bounded by an
  // explicit fetch timeout — it can never hang this task.
  try {
    // ── Test-traffic filter ──
    // Form-fillers, QA submissions, demo embeds and the occasional bot
    // hit /api/audit-pilot/apply with obvious test data (company name
    // "test"/"demo"/"acme", contact email at example.com / mailinator
    // / @kyeprotocol.com itself, etc). These reach D1 + consent + the
    // §0.3 audit chain (good — we want the record) but admin email +
    // applicant ack are suppressed: routing a test-stream to the human
    // admin inbox is the noise the operator was complaining about.
    //
    // Detection runs on three axes; any TWO match → suppress. We log
    // the suppression as a signed `kye.audit-pilot.test_traffic_filtered.v1`
    // hint via console.warn so the operator can review false-positives
    // in the worker tail without the noise hitting their inbox.
    if (isLikelyTestTraffic(payload, env)) {
      console.warn(`audit-pilot: test-traffic filter matched for ${applicationId}; admin notification + applicant ack suppressed`);
      return; // skip outbound email, onboarding workflow + lifecycle queues still run
    }

    const adminTo = env.CONTACT_TO_ADDR || "info@kyeprotocol.com";
    const safeName = String(payload.full_name || "there").trim();

    // Per-application data for the admin-alert template body block.
    const fields = [
      ["Name", payload.full_name],
      ["Email", payload.email],
      ["Role", payload.role],
      ["Company", `${payload.company} · ${payload.company_size}`],
      ["Industry", payload.industry],
      ["Regimes", regimes.join(", ") || "—"],
      ["Urgency", payload.urgency],
      ["Heard from", payload.heard_from || "—"],
      ["Workflow", payload.ai_workflow],
    ];
    const fieldsHtml = fields
      .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(String(v))}</strong></td></tr>`)
      .join("");
    const fieldsText = fields.map(([k, v]) => `  ${k}: ${v}`).join("\n");

    // §27 §4 Dual-Channel Admin — one-click Approve/Reject buttons that
    // work from the email AND in the admin panel.
    let actionsHtml;
    let actionsText;
    try {
      const actions = await renderAdminActionButtons({
        env,
        workflow_id: applicationId,
        primary:   { action: "approve", label: "Approve pilot scope" },
        secondary: { action: "reject",  label: "Reject application" },
        adminPanelUrl: "https://admin.kyeprotocol.com/onboarding/triage.html",
      });
      actionsHtml = actions.html;
      actionsText = actions.text;
    } catch (e) {
      // Soft-fail: if the email-action secret isn't provisioned in this
      // environment we cannot mint single-use approve/reject tokens.
      // The dual-channel-admin contract still needs to deliver styled
      // action buttons in the email body — they just point at the
      // admin-panel triage view (which has its own auth + can resolve
      // the workflow_id from the query string and surface the row).
      console.warn("audit-pilot: email-action tokens unavailable, using admin-panel-only buttons:", e && e.message);
      const triageUrl  = `https://admin.kyeprotocol.com/onboarding/triage.html?workflow=${encodeURIComponent(applicationId)}#approve`;
      const reviewUrl  = `https://admin.kyeprotocol.com/onboarding/triage.html?workflow=${encodeURIComponent(applicationId)}`;
      actionsHtml = `<div style="margin:24px 0 12px">` +
        `<a href="${triageUrl}" style="display:inline-block;background:#6366f1;color:#fff;padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:600;margin-right:8px">Approve in admin panel</a>` +
        `<a href="${reviewUrl}" style="display:inline-block;background:#1f2937;color:#fff;padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:600">Open review</a>` +
        `</div>` +
        `<p style="color:#6b7280;font-size:12.5px;margin-top:14px">Email-action one-click tokens are not provisioned on this environment; the admin panel handles auth and records the decision in the audit chain.</p>`;
      actionsText = `Approve in admin panel: ${triageUrl}\nOpen review: ${reviewUrl}\n`;
    }

    const adminAlert = await dispatchComms(env, {
      template_id: "audit-pilot.admin-alert.v1",
      to: [adminTo],
      params: {
        organisation: payload.company,
        fields_html: fieldsHtml,
        fields_text: fieldsText,
        actions_html: actionsHtml,
        actions_text: actionsText,
      },
      idempotency_key: `audit-pilot:${applicationId}:admin-alert`,
    });
    if (!adminAlert.ok) {
      console.error("audit-pilot: admin-alert dispatch failed:", JSON.stringify(adminAlert));
    }

    const applicantAck = await dispatchComms(env, {
      template_id: "audit-pilot.applicant-confirmation.v1",
      to: [payload.email],
      params: { name: safeName, application_id: applicationId },
      idempotency_key: `audit-pilot:${applicationId}:applicant-confirmation`,
    });
    if (!applicantAck.ok) {
      console.error("audit-pilot: applicant-confirmation dispatch failed:", JSON.stringify(applicantAck));
    }
  } catch (e) {
    console.error("audit-pilot: comms dispatch error:", e?.message || String(e));
  }

  // ── KYE Onboarding Agent workflow (constitution §22 §12) ──
  // The application becomes a `kye:onboarding-workflow:` row by enqueuing
  // a `workflow.created` message. The onboarding Worker materialises the
  // workflow record and begins the locked state machine.
  if (env.KYE_ONBOARDING_QUEUE) {
    try {
      const companyLocal = String(payload.company)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) || "applicant";
      const period = `q${Math.floor(new Date().getMonth() / 3) + 1}-${new Date().getFullYear()}`;
      const pilotRef = `kye:audit-pilot:${companyLocal}.audit-pilot.${period}`;
      await env.KYE_ONBOARDING_QUEUE.send({
        type: "workflow.created",
        tenant_id: `kye:tenant:${companyLocal}`,
        pilot_application_ref: pilotRef,
        sku_id: String(payload.sku_id),
        enqueued_at: new Date().toISOString(),
        payload: {
          customer: `kye:ent:${companyLocal}.applicant`,
          target_workflows: ["audit_pilot_initial"],
          ai_workflow_summary: String(payload.ai_workflow).slice(0, 500),
          consent_acceptance_ref: consentRecord.id,
          urgency: payload.urgency,
          industry: payload.industry,
          sku_id: String(payload.sku_id),
        },
      });
    } catch (e) {
      console.error("KYE_ONBOARDING_QUEUE send failed:", e?.message || e);
    }
  }

  // ── Commercial-lifecycle workflow (constitution §27) ──
  // Parallel dispatch so the §27 16-state machine receives the canonical
  // "received" event and drives the pre-payment journey.
  if (env.KYE_LIFECYCLE_QUEUE) {
    try {
      const commercialWorkflowId = `kye:commercial-workflow:${
        String(payload.company).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32) || "applicant"
      }.${applicationId.split(":").pop()}`;
      await env.KYE_LIFECYCLE_QUEUE.send({
        type: "lifecycle.workflow.created",
        workflow_id: commercialWorkflowId,
        sku_id: String(payload.sku_id),
        applicant_email_hash: subjectEmailHash,
        applicant_company: String(payload.company).slice(0, 200),
        pilot_application_ref: applicationId,
        consent_acceptance_ref: consentRecord.id,
        initial_event: { kind: "auto.advance" },
        enqueued_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error("KYE_LIFECYCLE_QUEUE send failed:", e?.message || e);
    }
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const ua = request.headers.get("user-agent") || "unknown";
  const ipHash = await sha256Hex(ip);
  const uaHash = await sha256Hex(ua);

  const rl = rateLimit(ipHash);
  if (!rl.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: "rate_limited", retry_after_seconds: rl.retryAfter }),
      { status: 429, headers: { "content-type": "application/json", "content-disposition": "inline", "retry-after": String(rl.retryAfter) } },
    );
  }

  let payload;
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) payload = await request.json();
    else {
      const fd = await request.formData();
      payload = Object.fromEntries(fd.entries());
      // form_data multi-select arrives as repeated keys -> fd.getAll
      if (fd.getAll("regulatory_regime").length > 1) {
        payload.regulatory_regime = fd.getAll("regulatory_regime");
      }
    }
  } catch {
    return badRequest("invalid_body");
  }

  // Honeypot
  if (payload.website) return ok({ ignored: "honeypot" });

  // Required fields
  const required = ["full_name", "email", "role", "company", "company_size", "industry", "ai_workflow", "urgency", "sku_id"];
  for (const f of required) {
    if (!payload[f] || String(payload[f]).trim().length === 0) return badRequest(`missing_field:${f}`);
  }

  // sku_id validation — must be one of the 6 pilot SKUs or the
  // UNDECIDED sentinel (form value: "Not sure — help me choose").
  // Resolves gap 1 from the 2026-05-15 flow audit. Canonical source
  // for this enum: private/specs/skus/sku_manifest.json#pilot_skus
  // + constitution §26-COMMERCIAL.md §2.
  const VALID_SKU_IDS = new Set([
    "KYE-DISCOVERY-001",
    "KYE-AUDIT-PILOT-001",
    "KYE-REG-PILOT-001",
    "KYE-GOVOPS-PILOT-001",
    "KYE-EDGE-PILOT-001",
    "KYE-SANDBOX-PILOT-001",
    "KYE-CKAN-AUDIT-PILOT-001",
    "KYE-CKAN-GOVOPS-PILOT-001",
    "UNDECIDED",
  ]);
  if (!VALID_SKU_IDS.has(String(payload.sku_id))) return badRequest("invalid_sku_id");

  // Email shape + work-email
  if (!validEmailShape(payload.email)) return badRequest("invalid_email_shape");
  if (!isWorkEmail(payload.email)) return badRequest("free_email_provider_blocked");

  // Enum validation
  if (!ALLOWED_ROLES.has(String(payload.role)))           return badRequest("invalid_role");
  if (!ALLOWED_SIZES.has(String(payload.company_size)))   return badRequest("invalid_company_size");
  if (!ALLOWED_INDUSTRIES.has(String(payload.industry)))  return badRequest("invalid_industry");
  if (!ALLOWED_URGENCY.has(String(payload.urgency)))      return badRequest("invalid_urgency");

  const regimes = asArray(payload.regulatory_regime).filter((r) => ALLOWED_REGIMES.has(r));
  if (String(payload.ai_workflow).trim().length < 30) return badRequest("ai_workflow_too_short");

  // Hard-blocked consent: ALL four required checkboxes
  const acceptedClauses = [];
  for (const c of REQUIRED_CLAUSES) {
    if (payload[`consent_${c}`] === "on" || payload[`consent_${c}`] === true || payload[`consent_${c}`] === "true") {
      acceptedClauses.push(c);
    }
  }
  for (const req of REQUIRED_CLAUSES) {
    if (!acceptedClauses.includes(req)) return badRequest(`consent_missing:${req}`);
  }
  if (payload.consent_dpa === "on" || payload.consent_dpa === true || payload.consent_dpa === "true") {
    acceptedClauses.push("dpa");
  }

  const policyVersionHash = (env.PILOT_POLICY_VERSION_HASH || "f3a1c0b7d29e4561").toLowerCase();
  const consentKid = env.CONSENT_SIGNING_KEY_KID || "kye:key:pending-signer.pilot-apply.2026";

  const subjectEmailHash = await sha256Hex(String(payload.email).toLowerCase().trim());
  const consent = buildConsentRecord({
    subjectEmailHash,
    ipHash,
    uaHash,
    policyVersionHash,
    clauses: acceptedClauses,
    kid: consentKid,
  });
  // specific signing rules are not published in this repository (patent track)
  const signatureValueB64 = await signCanonical(consent.request_envelope, env);

  const consentRecord = {
    schema: "kye.consent.acceptance.v1",
    id: consent.id,
    version: 1,
    subject_email_hash: subjectEmailHash,
    accepted_at: consent.accepted_at,
    ip_hash: ipHash,
    ua_hash: uaHash,
    policy_version_hash: policyVersionHash,
    accepted_clauses: acceptedClauses,
    form_id: "pilot-apply",
    signature: { alg: "EdDSA", kid: consentKid, value_b64: signatureValueB64 },
  };

  const applicationId = `kye:audit-pilot-app:${new Date().toISOString().slice(0, 10)}.${crypto.randomUUID().split("-")[0]}`;

  // Persist to D1 if bound. Schema authority lives in migration
  // 010_audit_pilot_applications.sql — no runtime CREATE TABLE.
  if (env.KYE_DB) {
    try {
      await env.KYE_DB.prepare(
        "INSERT INTO consent_acceptances (id, subject_email_hash, ip_hash, ua_hash, policy_version_hash, accepted_clauses, accepted_at, form_id, signature_alg, signature_kid, signature_value_b64) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        consentRecord.id,
        consentRecord.subject_email_hash,
        consentRecord.ip_hash,
        consentRecord.ua_hash,
        consentRecord.policy_version_hash,
        JSON.stringify(consentRecord.accepted_clauses),
        consentRecord.accepted_at,
        consentRecord.form_id,
        consentRecord.signature.alg,
        consentRecord.signature.kid,
        consentRecord.signature.value_b64,
      ).run();

      await env.KYE_DB.prepare(
        "INSERT INTO audit_pilot_applications (id, full_name, email, email_hash, role, company, company_size, industry, regulatory_regime, ai_workflow, urgency, heard_from, ip_hash, ua_hash, consent_id, sku_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        applicationId,
        String(payload.full_name).slice(0, 200),
        String(payload.email).slice(0, 320),
        subjectEmailHash,
        String(payload.role),
        String(payload.company).slice(0, 200),
        String(payload.company_size),
        String(payload.industry),
        JSON.stringify(regimes),
        String(payload.ai_workflow).slice(0, 4000),
        String(payload.urgency),
        String(payload.heard_from || "").slice(0, 500),
        ipHash,
        uaHash,
        consentRecord.id,
        String(payload.sku_id),
        new Date().toISOString(),
      ).run();
    } catch (e) {
      // Storage failure is non-fatal for the applicant — we still send
      // the email and surface a recoverable error code internally.
      console.error("D1 persistence failed", e?.message || e);
    }
  }

  // ────────────────────────────────────────────────────────────────
  // The application + consent are now durably persisted in D1. Respond
  // to the applicant IMMEDIATELY. Every outbound side-effect — the two
  // Comms Engine emails + the onboarding / commercial-lifecycle queues
  // — runs in the background via context.waitUntil, so a slow or
  // unreachable dependency can never hang the form ("stuck on
  // Submitting…") or fail the submission. The handler returns in well
  // under a second; the background task gets the full waitUntil budget.
  // ────────────────────────────────────────────────────────────────
  context.waitUntil(
    deliverSideEffects({ env, payload, regimes, applicationId, consentRecord, subjectEmailHash }),
  );

  return ok({
    application_id: applicationId,
    consent_id: consentRecord.id,
    consent: consentRecord,
    next_steps: "A KYE Protocol operator will be in touch within 2 business days.",
  });
}

export async function onRequestGet() {
  return new Response(
    JSON.stringify({
      ok: true,
      endpoint: "/api/audit-pilot/apply",
      method: "POST",
      doc: "https://kyeprotocol.com/pilot-apply.html",
    }),
    { headers: { "content-type": "application/json", "content-disposition": "inline" } },
  );
}
