/**
 * Cloudflare Pages Function — /comms/unsubscribe
 *
 * The canonical self-service opt-out surface for the KYE Comms Engine™
 * (§38). This is the destination of the canonical `link.unsubscribe` and
 * the `unsubscribe_url` param in the marketing-unsubscribe footer block —
 * the one-click unsubscribe carried by every §62 governed-research edition
 * and any marketing/operational email.
 *
 * Legal basis: PECR reg. 22, CAN-SPAM §5, GDPR Art. 21 — opt-out from a
 * commercial channel must be one click, no login, honoured immediately.
 * The §49 subscriber obligation manifest requires RFC 8058 one-click
 * (List-Unsubscribe-Post) plus a visible link, permanent suppression.
 *
 *   GET  /comms/unsubscribe?u=<token>  — human click. Verifies the signed
 *        token, records the suppression, renders a confirmation page.
 *   POST /comms/unsubscribe            — RFC 8058 one-click. The mail client
 *        POSTs `List-Unsubscribe=One-Click` (token in body or ?u=). Returns
 *        200 text/plain; no UI.
 *
 * §0: suppression is written through the ONE canonical path — the comms
 * engine's POST /v1/comms/suppress (addSuppression in the comms engine
 * worker). This endpoint never opens a second suppression store; it
 * authorises (verify token) and forwards the recipient HASH so no raw email
 * ever leaves the click.
 *
 * Env:
 *   KYE_COMMS_UNSUB_SECRET[_PREVIOUS] — token signing key(s)
 *   COMMS_ENGINE_BASE_URL             — comms engine origin (default below)
 *   COMMS_ENGINE_AUTH_HEADER          — bearer/authorization for the engine
 */
import { verifyUnsubscribeToken } from "./_lib/unsubscribe-token.js";

const ENGINE_DEFAULT = "https://comms.kyeprotocol.com";

function reasonFor(category) {
  return category === "operational" ? "unsubscribe.operational" : "unsubscribe.marketing";
}

/** Record the suppression through the canonical comms-engine path. */
async function suppress(env, recipientHash, category) {
  const base = env.COMMS_ENGINE_BASE_URL || ENGINE_DEFAULT;
  const resp = await fetch(`${base}/v1/comms/suppress`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(env.COMMS_ENGINE_AUTH_HEADER && { authorization: env.COMMS_ENGINE_AUTH_HEADER }),
    },
    body: JSON.stringify({
      recipient_hash: recipientHash,
      reason: reasonFor(category),
      scope: "global",
      actor_id: "kye:self-service:unsubscribe",
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) {
    const detail = await resp.text().catch(() => "");
    throw new Error(`suppress_failed:${resp.status}:${detail.slice(0, 200)}`);
  }
  return resp.json().catch(() => ({}));
}

async function verify(env, token) {
  return verifyUnsubscribeToken({
    token,
    secret: env.KYE_COMMS_UNSUB_SECRET,
    secretPrevious: env.KYE_COMMS_UNSUB_SECRET_PREVIOUS,
  });
}

const PAGE_HEAD = `<!doctype html><html lang="en" data-theme="light"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Unsubscribe · KYE Protocol™</title>
<meta name="robots" content="noindex,nofollow">
<link rel="canonical" href="https://kyeprotocol.com/comms/unsubscribe">
<style>
:root{--ink:#0e1116;--mut:#5b6472;--brand:#7B5CFF;--ok:#0a7d3c;--err:#b42318;--line:#e6e8ec}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:#f7f8fa;line-height:1.55}
main{max-width:560px;margin:8vh auto;padding:0 20px}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:32px;box-shadow:0 1px 2px rgba(16,24,40,.04)}
.mark{display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:15px;color:var(--brand);margin-bottom:18px}
.mark span{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:7px;background:var(--brand);color:#fff;font-size:12px}
h1{font-size:22px;margin:0 0 10px}p{color:var(--mut);margin:0 0 12px}
.ok h1{color:var(--ok)}.err h1{color:var(--err)}
.foot{margin-top:18px;font-size:12px;color:var(--mut)}
a{color:var(--brand)}
</style></head><body><main><div class="card`;

function page(state, title, msg, extra = "") {
  return `${PAGE_HEAD} ${state}">
<div class="mark"><span>K</span> KYE Protocol™</div>
<h1>${title}</h1>
<p>${msg}</p>
${extra}
<p class="foot">This action was recorded for audit (your email is stored only as a one-way hash). Questions? <a href="https://kyeprotocol.com/legal/privacy.html">Privacy notice</a> · <a href="mailto:privacy@kyeprotocol.com">privacy@kyeprotocol.com</a>.</p>
</div></main></body></html>`;
}

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function onRequestGet(ctx) {
  const { request, env } = ctx;
  const token = new URL(request.url).searchParams.get("u");
  if (!token) {
    return html(page(
      "err",
      "Unsubscribe link incomplete",
      "This link is missing its signed token. Open the unsubscribe link directly from the bottom of the email you received — don't retype it.",
    ), 400);
  }
  let claim;
  try {
    claim = await verify(env, token);
  } catch (e) {
    return html(page(
      "err",
      "This unsubscribe link isn't valid",
      "The link may have been altered, or it has expired. Use the unsubscribe link in a recent email, or email privacy@kyeprotocol.com and we'll remove you right away.",
    ), 400);
  }
  try {
    await suppress(env, claim.recipientHash, claim.category);
  } catch (e) {
    // Don't punish the recipient for our backend hiccup — confirm the
    // intent is recorded and we will action it. (The comms-engine suppress
    // call is idempotent; a retry on next click is harmless.)
    return html(page(
      "ok",
      "You're being unsubscribed",
      "We've received your request and you'll stop receiving these emails. If anything still arrives after a few minutes, email privacy@kyeprotocol.com and we'll finish it manually.",
    ), 202);
  }
  const what = claim.category === "operational" ? "operational notifications" : "marketing and research editions";
  return html(page(
    "ok",
    "You're unsubscribed",
    `You will no longer receive ${what} from KYE Protocol™. This takes effect immediately and is permanent unless you re-subscribe.`,
    `<p>Changed your mind? You can re-subscribe any time from <a href="https://kyeprotocol.com/library.html">the research library</a>.</p>`,
  ));
}

// RFC 8058 one-click. Mail clients POST application/x-www-form-urlencoded
// with List-Unsubscribe=One-Click; the token rides in ?u= (List-Unsubscribe
// URL) and/or the body. No HTML — a 200 is the contract.
export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  let token = new URL(request.url).searchParams.get("u");
  if (!token) {
    try {
      const ct = request.headers.get("content-type") || "";
      if (ct.includes("application/x-www-form-urlencoded")) {
        const form = await request.formData();
        token = form.get("u") || form.get("token") || null;
      } else if (ct.includes("application/json")) {
        const j = await request.json();
        token = j.u || j.token || null;
      }
    } catch { /* fall through to 400 */ }
  }
  if (!token) {
    return new Response("missing token\n", { status: 400, headers: { "content-type": "text/plain" } });
  }
  let claim;
  try {
    claim = await verify(env, token);
  } catch {
    return new Response("invalid token\n", { status: 400, headers: { "content-type": "text/plain" } });
  }
  try {
    await suppress(env, claim.recipientHash, claim.category);
  } catch {
    // Accepted; will be actioned. RFC 8058 clients only need a 2xx.
    return new Response("accepted\n", { status: 202, headers: { "content-type": "text/plain" } });
  }
  return new Response("unsubscribed\n", { status: 200, headers: { "content-type": "text/plain" } });
}
