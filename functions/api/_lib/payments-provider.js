/**
 * Canonical payments-provider abstraction — SPOF mitigation
 * (runbook S1-#4). Single source of truth for "create a checkout
 * session" / "refund" / "fetch invoice" across the supported
 * providers. Same pattern as the multi-provider mail-sender.
 *
 * Primary:   Stripe (the existing contract; no behavioural change).
 * Backups:   Adyen, Mollie (operator opts in via secrets).
 *
 * Activation: MANUAL failover (unlike email, which auto-fails-over —
 * payment switches are revenue-affecting and must be deliberate).
 *
 * Operator binds via env secrets on the consuming Worker:
 *   STRIPE_SECRET_KEY            (primary)
 *   PAYMENTS_BACKUP_PROVIDER     ("adyen" | "mollie" | unset)
 *   PAYMENTS_BACKUP_API_KEY      (provider API key)
 *   PAYMENTS_FAILOVER_ACTIVE     ("1" enables the backup path)
 *
 * Patent-safety: this file does not disclose any KYE mechanism.
 * Each provider call uses the vendor-documented HTTP shape.
 */

const STRIPE_API = "https://api.stripe.com/v1";
const ADYEN_API  = "https://checkout-test.adyen.com/v71";  // operator overrides via PAYMENTS_BACKUP_API_BASE
const MOLLIE_API = "https://api.mollie.com/v2";

/**
 * Create a checkout session. Returns { id, url, provider }.
 * Throws on failure (caller handles).
 */
export async function createCheckoutSession(env, args) {
  if (env.PAYMENTS_FAILOVER_ACTIVE === "1" && env.PAYMENTS_BACKUP_PROVIDER) {
    return createBackupCheckout(env, args);
  }
  return createStripeCheckout(env, args);
}

async function createStripeCheckout(env, args) {
  const key = env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("stripe_key_missing");
  const body = new URLSearchParams();
  body.set("mode", args.mode || "subscription");
  body.set("success_url", args.success_url);
  body.set("cancel_url",  args.cancel_url);
  body.set("customer_email", args.customer_email || "");
  if (args.client_reference_id) body.set("client_reference_id", args.client_reference_id);
  (args.line_items || []).forEach((li, i) => {
    body.set(`line_items[${i}][price]`,    li.price);
    body.set(`line_items[${i}][quantity]`, String(li.quantity || 1));
  });
  const r = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: { "authorization": `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!r.ok) throw new Error(`stripe_${r.status}`);
  const j = await r.json();
  return { id: j.id, url: j.url, provider: "stripe" };
}

async function createBackupCheckout(env, args) {
  const provider = String(env.PAYMENTS_BACKUP_PROVIDER || "").toLowerCase();
  const key      = env.PAYMENTS_BACKUP_API_KEY;
  if (!key) throw new Error("backup_key_missing");
  switch (provider) {
    case "adyen":  return createAdyenCheckout(env, key, args);
    case "mollie": return createMollieCheckout(env, key, args);
    default:       throw new Error(`unknown_backup_provider:${provider}`);
  }
}

async function createAdyenCheckout(env, key, args) {
  const base = env.PAYMENTS_BACKUP_API_BASE || ADYEN_API;
  const r = await fetch(`${base}/sessions`, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      amount: { currency: args.currency || "USD", value: Math.round((args.amount || 0) * 100) },
      reference:     args.client_reference_id || crypto.randomUUID(),
      returnUrl:     args.success_url,
      countryCode:   args.country || "GB",
      shopperEmail:  args.customer_email,
      merchantAccount: env.ADYEN_MERCHANT_ACCOUNT || "",
    }),
  });
  if (!r.ok) throw new Error(`adyen_${r.status}`);
  const j = await r.json();
  return { id: j.id, url: j.url || j.redirectUrl, provider: "adyen" };
}

async function createMollieCheckout(env, key, args) {
  const r = await fetch(`${MOLLIE_API}/payments`, {
    method: "POST",
    headers: { "authorization": `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      amount:     { currency: args.currency || "EUR", value: ((args.amount || 0).toFixed(2)) },
      description: args.description || "KYE Protocol™ subscription",
      redirectUrl: args.success_url,
      webhookUrl:  args.webhook_url,
      metadata:    { client_reference_id: args.client_reference_id || "" },
    }),
  });
  if (!r.ok) throw new Error(`mollie_${r.status}`);
  const j = await r.json();
  return { id: j.id, url: j._links?.checkout?.href, provider: "mollie" };
}

/**
 * Lookup which provider is currently active for the caller.
 * Surface for the admin healthcheck.
 */
export function activeProvider(env) {
  if (env.PAYMENTS_FAILOVER_ACTIVE === "1" && env.PAYMENTS_BACKUP_PROVIDER) {
    return { primary: false, name: env.PAYMENTS_BACKUP_PROVIDER };
  }
  return { primary: true, name: "stripe" };
}
