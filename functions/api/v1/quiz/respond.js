/**
 * Cloudflare Pages Function — POST /api/v1/quiz/respond
 *
 * Backs the public quiz widget (public/site/quiz.html → assets/quiz.js).
 * The widget emits a signed kye.quiz.response.v1 envelope on completion so
 * every quiz response lands in the WORM audit chain — §0.3 self-governance:
 * KYE Protocol™ governs even its own lead-capture funnel. The
 * kye.quiz.response.v1 schema shipped earlier, but the endpoint it POSTs to
 * did not exist — the §0.29 "declared-not-wired" gap that the modal-wiring
 * registry now forecloses.
 *
 * The client treats this as best-effort / fire-and-forget (it .catch()es a
 * failure), so the handler is resilient: it persists when KYE_DB is bound,
 * emits the audit event when AUDIT_CHAIN_BASE_URL is set, and ALWAYS returns
 * 200 ok for a well-formed body so a transient backend wobble never breaks
 * the share/score UX. Malformed bodies still return a structured 400.
 *
 * Required bindings (kye-protocol Pages project, all optional at runtime):
 *   KYE_DB               — D1 (kye-prod); table quiz_responses (created on demand)
 *   AUDIT_CHAIN_BASE_URL — audit-chain Worker base URL (evidence emission)
 *
 * Returns:
 *   200 { ok: true, response_id, persisted, evidence_recorded }
 *   400 invalid_body | missing_required_field
 *   500 handler_exception
 */

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s || ""));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function ensureTable(db) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS quiz_responses (
       response_id   TEXT PRIMARY KEY,
       quiz_id       TEXT NOT NULL,
       score         REAL NOT NULL,
       band          TEXT NOT NULL,
       answers_json  TEXT NOT NULL,
       ip_hash       TEXT,
       submitted_at  TEXT NOT NULL,
       received_at   TEXT NOT NULL
     )`,
  ).run();
}

async function emitAuditEvent(env, row) {
  const ref = `kye:audit:platform:quiz:${row.response_id}`;
  if (!env.AUDIT_CHAIN_BASE_URL) {
    console.error(`quiz-respond: AUDIT_CHAIN_BASE_URL unset; response ${row.response_id} persisted WITHOUT evidence (ref ${ref})`);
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
        event_family_id: "internal.quiz.response",
        source_event_id: row.response_id,
        emitted_at: row.submitted_at,
        target_system: "quiz",
        payload_summary: `quiz=${row.quiz_id} score=${row.score} band=${row.band}`,
        audit_chain_ref: ref,
      }),
    });
    if (!res.ok) {
      console.error(`quiz-respond: audit-emit FAILED (HTTP ${res.status}) for ${row.response_id}; reconcile via ${ref}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`quiz-respond: audit-emit ERROR for ${row.response_id} (ref ${ref}):`, (e && e.message) || e);
    return false;
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "invalid_body" }, 400); }

    const quizId = String(body.quiz_id || "").trim();
    const band = String(body.band || "").trim();
    const score = Number(body.score);
    if (!quizId || !band || !Number.isFinite(score)) {
      return json({ ok: false, error: "missing_required_field", hint: "quiz_id, score, band are required." }, 400);
    }

    const answers = Array.isArray(body.answers) ? body.answers : [];
    const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
    const daySalt = new Date().toISOString().slice(0, 10);
    const ipHash = (await sha256Hex(`${ip}|${daySalt}|quiz`)).slice(0, 32);

    const row = {
      response_id: crypto.randomUUID(),
      quiz_id: quizId,
      score,
      band,
      answers_json: JSON.stringify(answers).slice(0, 8000),
      ip_hash: ipHash,
      submitted_at: typeof body.submitted_at === "string" ? body.submitted_at : new Date().toISOString(),
      received_at: new Date().toISOString(),
    };

    let persisted = false;
    if (env.KYE_DB) {
      try {
        await ensureTable(env.KYE_DB);
        await env.KYE_DB.prepare(
          `INSERT OR IGNORE INTO quiz_responses
             (response_id, quiz_id, score, band, answers_json, ip_hash, submitted_at, received_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          row.response_id, row.quiz_id, row.score, row.band,
          row.answers_json, row.ip_hash, row.submitted_at, row.received_at,
        ).run();
        persisted = true;
      } catch (e) {
        // Best-effort: a persistence wobble must not break the share/score UX.
        console.error(`quiz-respond: persist failed for ${row.response_id}:`, (e && e.message) || e);
      }
    }

    const evidenceRecorded = await emitAuditEvent(env, row);

    return json({ ok: true, response_id: row.response_id, persisted, evidence_recorded: evidenceRecorded });
  } catch (e) {
    return json({ ok: false, error: "handler_exception", message: String(e?.message || e).slice(0, 500) }, 500);
  }
}

export function onRequestGet() {
  return json({ ok: true, service: "quiz-respond", accepts: "POST", schema: "kye.quiz.response.v1" });
}
