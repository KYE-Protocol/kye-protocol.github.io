/**
 * Progressive enhancement for the KYE System Integrator™ application
 * (public/site/system-integrator/apply.html, #si-apply-form).
 *
 * Before this script the form was mailto-only (action="mailto:…") — a
 * front-end shell that never reached a live backend, the §0.29
 * "declared-not-wired" gap the modal-wiring registry forecloses. The
 * canonical /api/partner-apply handler (persona-intake → D1 + audit emit +
 * admin email + auto-reply) already existed but no public form submitted to
 * it. This wires the two together.
 *
 * Pattern mirrors the §54 Foundry enhancement (assets/inline/b-0610668eb0da.js):
 * intercept submit → POST JSON → on failure, fall back to the mailto: action
 * that stays in the DOM, so the form remains fully functional with JS off.
 */
(function () {
  const form = document.getElementById("si-apply-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = form.querySelector("[data-status]");
    const submitBtn = form.querySelector("[data-submit]");
    if (submitBtn) submitBtn.disabled = true;
    if (status) status.textContent = "Submitting…";

    const fd = new FormData(form);
    const raw = Object.fromEntries(fd);
    delete raw.website_hp;

    // Map the SI form fields onto the canonical persona-intake shape that
    // /api/partner-apply (persona "partner") expects: name / email /
    // organisation / consent_accepted + the partner custom_fields.
    const body = {
      submitted_at: new Date().toISOString(),
      name: raw.contact_name || "",
      email: raw.contact_email || "",
      organisation: raw.org_name || "",
      role: "system-integrator",
      website: raw.website_hp || "",
      partner_type: "system_integrator",
      deal_geography: fd.getAll("jurisdictions").join(", "),
      first_customer: raw.reference_deployments || "",
      tier_requested: raw.tier_requested || "",
      delivery_capability_summary: raw.delivery_capability_summary || "",
      certified_delivery_leads: raw.certified_delivery_leads || "",
      target_sectors: raw.target_sectors || "",
      conformance_prep_capacity: raw.conformance_prep_capacity || "",
      linkedin: raw.linkedin || "",
      org_website: raw.org_website || "",
      insurance_attestation: !!fd.get("insurance_attestation"),
      no_governance_compete: !!fd.get("no_governance_compete"),
      nda_signed: !!fd.get("nda_signed"),
      no_authority_overreach: !!fd.get("no_authority_overreach"),
      authority_to_bind: !!fd.get("authority_to_bind"),
      information_accurate: !!fd.get("information_accurate"),
      data_processing_consent: !!fd.get("data_processing_consent"),
      consent_accepted: !!fd.get("consent"),
    };

    try {
      const r = await fetch("/api/partner-apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        if (status) status.textContent = "Submitted. Super-admin response within 10 business days.";
        form.reset();
        if (submitBtn) submitBtn.disabled = true;
        return;
      }
      if (status) status.textContent = data.error ? `Error: ${data.error}` : "Submission failed; opening mail client as a fallback.";
    } catch (_) {
      if (status) status.textContent = "Network error; opening mail client as a fallback.";
    }

    // Fallback to the mailto: action that remains on the <form>.
    const subject = encodeURIComponent(`KYE System Integrator application — ${body.organisation || body.name || "applicant"}`);
    const text = encodeURIComponent(
      Object.entries(body)
        .filter(([k]) => k !== "website")
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
        .join("\n"),
    );
    setTimeout(() => window.open(`mailto:partners@kyeprotocol.com?subject=${subject}&body=${text}`), 600);
    if (submitBtn) submitBtn.disabled = false;
  });
})();
