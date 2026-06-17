/**
 * Shared persona-intake handler — single canonical implementation for
 * trainer-apply, partner-apply, auditor-onboard, and any future
 * persona-specific intake. Constitution §0 — every persona intake
 * shares the same pattern (validate → rate-limit → persist → audit
 * emit → admin email with action buttons → auto-reply).
 *
 * Usage:
 *
 *   import { handleIntake } from "./_lib/persona-intake.js";
 *
 *   export const onRequestPost = (ctx) => handleIntake(ctx, {
 *     persona: "trainer",
 *     table: "trainer_applications",
 *     sku_id: "KYE-TRAINER-APPLY-001",
 *     label: "Trainer application",
 *     adminPanelUrl: "https://admin.kyeprotocol.com/trainer-applications.html",
 *     event_family: "internal.trainer.application",
 *     custom_fields: ["audience", "sectors"],
 *   });
 */
import { renderAdminActionButtons } from "./admin-action-buttons.js";
import { dispatchComms } from "./comms-dispatch.js";

const FREE_EMAIL_PROVIDERS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com",
  "hotmail.com", "hotmail.co.uk", "outlook.com", "outlook.co.uk",
  "live.com", "live.co.uk", "msn.com", "icloud.com", "me.com", "mac.com",
  "aol.com", "protonmail.com", "proton.me", "pm.me", "gmx.com",
]);

const BUCKETS = new Map();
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

function isWorkEmail(email) {
  const at = String(email).lastIndexOf("@");
  if (at < 0) return false;
  return !FREE_EMAIL_PROVIDERS.has(email.slice(at + 1).toLowerCase().trim());
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

// Column set is defined once so CREATE and the drift-heal ALTER pass agree.
// `name` is the SQL column name; `decl` its full declaration.
function intakeColumns(customFields) {
  const base = [
    ["application_id", "application_id TEXT PRIMARY KEY"],
    ["received_at", "received_at TEXT NOT NULL"],
    ["sku_id", "sku_id TEXT NOT NULL"],
    ["name", "name TEXT NOT NULL"],
    ["email", "email TEXT NOT NULL"],
    ["email_hash", "email_hash TEXT NOT NULL"],
    ["organisation", "organisation TEXT NOT NULL"],
    ["phone", "phone TEXT"],
    ["role", "role TEXT"],
    ["message", "message TEXT"],
    ["ip_hash", "ip_hash TEXT"],
    ["workflow_status", "workflow_status TEXT NOT NULL DEFAULT 'submitted'"],
    ["workflow_id", "workflow_id TEXT NOT NULL"],
  ];
  for (const f of customFields) base.push([f, `${f} TEXT`]);
  return base;
}

async function ensureTable(db, table, customFields) {
  const columns = intakeColumns(customFields);
  await db
    .prepare(`CREATE TABLE IF NOT EXISTS ${table} (${columns.map(([, d]) => d).join(", ")})`)
    .run();
  // Self-heal column drift: these lead-capture tables are runtime-managed (no
  // migration owns them), so an older deployment may have created the table
  // BEFORE a column (e.g. a new custom_field like report_preferences, or
  // workflow_id) was added to this list. CREATE TABLE IF NOT EXISTS then no-ops
  // and a later INSERT referencing the missing column throws `no such column`
  // → HTTP 500 → the visitor sees "Something went wrong" on a perfectly valid
  // submission. Idempotently ADD COLUMN any column missing from the live table;
  // "duplicate column" means it already exists and is tolerated. Nullable adds
  // only (SQLite cannot ADD a NOT NULL column without a default) — the INSERT
  // always supplies application_id/name/email/etc., so nullable storage is safe.
  for (const [colName] of columns) {
    if (colName === "application_id") continue; // PK, created with the table
    const decl = colName === "workflow_status"
      ? "workflow_status TEXT DEFAULT 'submitted'"
      : `${colName} TEXT`;
    try {
      await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${decl}`).run();
    } catch (e) {
      if (!/duplicate column|already exists/i.test(String(e?.message || e))) throw e;
    }
  }
}

async function sendAdminEmail(env, opts, row, actions) {
  const fields = [
    ["SKU", opts.sku_id],
    ["Name", row.name],
    ["Email", row.email],
    ["Organisation", row.organisation],
    ["Phone", row.phone || "—"],
    ["Role", row.role || "—"],
    ...opts.custom_fields.map((k) => [k, row[k] || "—"]),
  ];
  const fieldsHtml = fields
    .map(([k, v]) => `<tr><td style="padding:4px 8px;color:#6b7280;font-size:13px;width:140px">${k}</td><td style="padding:4px 8px;color:#0e1116;font-size:13px"><strong>${escapeHtml(v)}</strong></td></tr>`)
    .join("");
  const fieldsText = fields.map(([k, v]) => `  ${k}: ${v}`).join("\n");
  await dispatchComms(env, {
    template_id: "persona-intake.admin-alert.v1",
    to: [env.CONTACT_TO || "info@kyeprotocol.com"],
    params: {
      label: opts.label,
      organisation: row.organisation,
      fields_html: fieldsHtml,
      fields_text: fieldsText,
      actions_html: actions.html,
      actions_text: actions.text,
    },
    idempotency_key: `intake:${opts.persona}:${row.application_id}:admin-alert`,
  });
}

async function sendAutoReply(env, opts, row) {
  // Per-persona template override: opts.applicant_confirmation_template_id
  // overrides the generic persona-intake template when a persona ships its
  // own (e.g. foundry.applicant-confirmation.v1 — §54 Sector Pack Foundry).
  const template_id = opts.applicant_confirmation_template_id
    || "persona-intake.applicant-confirmation.v1";
  // Persona-specific templates may require extra params from the row
  // (e.g. tier_requested for foundry). Merge opts.applicant_confirmation_extra_params
  // — a function that takes the row and returns a param object.
  const extraParams = typeof opts.applicant_confirmation_extra_params === "function"
    ? opts.applicant_confirmation_extra_params(row) || {}
    : {};
  await dispatchComms(env, {
    template_id,
    to: [row.email],
    params: {
      name: row.name,
      label: opts.label,
      application_id: row.application_id,
      ...extraParams,
    },
    idempotency_key: `intake:${opts.persona}:${row.application_id}:applicant-confirmation`,
  });
}

// §0.14(B) + §0.15 + §35: a state change MUST leave a legible evidence trace.
// Evidence emission may degrade (the audit-chain worker can be transiently
// unavailable) but it MUST NOT be lost SILENTLY — a swallowed failure means a
// row was persisted with no audit event and no one knows. So every non-success
// path is logged loudly (the §35 streaming-logs sink picks it up), and the
// function returns whether evidence was recorded so the caller can flag the
// row for reconciliation/replay (the durable-outbox follow-on, §13).
async function emitAuditEvent(env, opts, row) {
  const ref = `kye:audit:platform:${opts.persona}:${row.application_id}`;
  if (!env.AUDIT_CHAIN_BASE_URL) {
    console.error(`audit-emit SKIPPED — AUDIT_CHAIN_BASE_URL unset; ${opts.persona} application ${row.application_id} persisted WITHOUT evidence (ref ${ref})`);
    return false;
  }
  try {
    const res = await fetch(`${env.AUDIT_CHAIN_BASE_URL}/v1/audit/append`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.AUDIT_CHAIN_AUTH_HEADER && { authorization: env.AUDIT_CHAIN_AUTH_HEADER }),
      },
      body: JSON.stringify({
        event_family_id: opts.event_family,
        source_event_id: row.application_id,
        emitted_at: row.received_at,
        actor_id: `kye:user:public:${row.email_hash}`,
        tenant_id: row.organisation,
        target_system: `${opts.persona}-intake`,
        payload_summary: `persona=${opts.persona} sku=${opts.sku_id} org=${row.organisation}`,
        audit_chain_ref: ref,
      }),
    });
    if (!res.ok) {
      console.error(`audit-emit FAILED (HTTP ${res.status}) — ${opts.persona} application ${row.application_id} persisted WITHOUT evidence; reconcile via ${ref}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`audit-emit ERROR — ${opts.persona} application ${row.application_id} persisted WITHOUT evidence (ref ${ref}):`, (e && e.message) || e);
    return false;
  }
}

/**
 * @param {object} ctx - Pages Function context with request + env
 * @param {object} opts
 * @param {string} opts.persona - canonical persona id (trainer | partner | auditor)
 * @param {string} opts.table - D1 table name
 * @param {string|function(object):string} opts.sku_id - SKU code bound to this intake.
 *   May be a static string OR a function `(body) => sku_id` so multi-tier
 *   personas (e.g. foundry — SCOUT/BUILD/VENTURE) can resolve the right
 *   SKU from the request body. Must always resolve to a real SKU id from
 *   internal
 * @param {string} opts.label - human-readable intake label
 * @param {string} opts.adminPanelUrl - admin queue URL
 * @param {string} opts.event_family - audit-chain event family id
 * @param {string[]} opts.custom_fields - persona-specific column names
 */
export async function handleIntake(ctx, opts) {
  const { request, env } = ctx;
  try {
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: "json_parse_failed" }, 400); }

    if (body.website && String(body.website).trim() !== "") {
      return jsonResponse({ ok: true, application_id: "discarded" });
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const organisation = String(body.organisation || "").trim();
    if (!name || !email || !organisation) {
      return jsonResponse({ ok: false, error: "missing_required_field" }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ ok: false, error: "invalid_email" }, 400);
    }
    if (!isWorkEmail(email)) {
      return jsonResponse({ ok: false, error: "work_email_required" }, 400);
    }
    if (!body.consent_accepted) {
      return jsonResponse({ ok: false, error: "consent_required" }, 400);
    }

    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const ipHash = (await sha256Hex(ip)).slice(0, 32);
    const rl = rateLimit(ipHash);
    if (!rl.ok) {
      return jsonResponse({ ok: false, error: "rate_limited", retry_after_seconds: rl.retryAfter }, 429);
    }

    const applicationId = crypto.randomUUID();
    const receivedAt = new Date().toISOString();
    const workflowId = `kye:${opts.persona}:application:${applicationId}`;

    // sku_id may be a static string OR a function (body) => sku_id (e.g.
    // foundry resolves to KYE-FOUNDRY-{SCOUT,BUILD,VENTURE} from
    // body.tier_requested). Resolve once here so every downstream consumer
    // (row, admin email, audit event, response) sees the same value.
    const resolvedSkuId = typeof opts.sku_id === "function"
      ? String(opts.sku_id(body) || "")
      : opts.sku_id;
    const resolvedOpts = { ...opts, sku_id: resolvedSkuId };

    const row = {
      application_id: applicationId,
      received_at: receivedAt,
      sku_id: resolvedSkuId,
      name, email,
      email_hash: (await sha256Hex(email)).slice(0, 32),
      organisation,
      phone: String(body.phone || "").trim(),
      role: String(body.role || "").trim(),
      message: String(body.message || "").trim(),
      ip_hash: ipHash,
      workflow_id: workflowId,
    };
    for (const f of opts.custom_fields) {
      row[f] = String(body[f] || "").trim();
    }

    if (env.KYE_DB) {
      await ensureTable(env.KYE_DB, opts.table, opts.custom_fields);
      const cols = ["application_id", "received_at", "sku_id", "name", "email", "email_hash", "organisation", "phone", "role", "message", "ip_hash", "workflow_id", ...opts.custom_fields];
      const placeholders = cols.map(() => "?").join(", ");
      const vals = cols.map((c) => row[c] || null);
      await env.KYE_DB.prepare(
        `INSERT INTO ${opts.table} (${cols.join(", ")}, workflow_status) VALUES (${placeholders}, 'submitted')`
      ).bind(...vals).run();
    }

    const auditRecorded = await emitAuditEvent(env, resolvedOpts, row);
    if (!auditRecorded) {
      // Availability is preserved (the application is accepted) but the
      // evidence gap is surfaced, never silent (§0.14(B) / §35).
      console.error(`persona-intake: ${resolvedOpts.persona} application ${applicationId} ACCEPTED without a recorded audit event — needs reconciliation/replay`);
    }

    // Notifications are BEST-EFFORT side-effects. The applicant's intent (a
    // validated, persisted, audited application) is already fulfilled above —
    // an admin-alert, auto-reply, or action-token-render failure (a missing
    // signing key, a comms-engine hiccup) MUST NOT turn a successful capture
    // into an HTTP 500 that tells the visitor "Something went wrong." Failures
    // are logged loudly for the §35 sink, never allowed to fail the request.
    try {
      const actions = await renderAdminActionButtons({
        env, workflow_id: workflowId,
        primary:   { action: "approve",         label: `Approve ${opts.label}` },
        secondary: { action: "request_changes", label: "Request changes" },
        adminPanelUrl: opts.adminPanelUrl,
      });
      await sendAdminEmail(env, resolvedOpts, row, actions);
    } catch (e) {
      console.error(`persona-intake: ${resolvedOpts.persona} application ${applicationId} persisted but admin-alert FAILED — ${String(e?.message || e)}`);
    }
    try {
      await sendAutoReply(env, resolvedOpts, row);
    } catch (e) {
      console.error(`persona-intake: ${resolvedOpts.persona} application ${applicationId} persisted but applicant auto-reply FAILED — ${String(e?.message || e)}`);
    }

    return jsonResponse({ ok: true, application_id: applicationId, sku_id: resolvedSkuId });
  } catch (e) {
    return jsonResponse({ ok: false, error: "internal_error", message: String(e?.message || e) }, 500);
  }
}
