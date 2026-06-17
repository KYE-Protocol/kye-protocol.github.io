(function(){
  const form = document.getElementById('foundry-apply-form');
  const modal = document.getElementById('foundry-modal');
  const panel = modal ? modal.querySelector('[data-foundry-panel]') : null;
  if (!form || !modal) return;

  // Progressive enhancement: promote the inline form into an accessible
  // modal. The form stays in the DOM and submittable if this script fails.
  let lastFocus = null;
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

  function openModal() {
    lastFocus = document.activeElement;
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    const first = panel.querySelector('input[name="contact_name"]') || panel.querySelector(FOCUSABLE);
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal() {
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  document.querySelectorAll('[data-foundry-open]').forEach((b) => b.addEventListener('click', openModal));
  document.querySelectorAll('[data-foundry-close]').forEach((b) => b.addEventListener('click', closeModal));
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('is-open')) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Tab') {
      // Focus-trap inside the panel.
      const nodes = Array.prototype.filter.call(panel.querySelectorAll(FOCUSABLE), (n) => n.offsetParent !== null);
      if (!nodes.length) return;
      const firstEl = nodes[0], lastEl = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('[data-status]');
    const submitBtn = form.querySelector('[data-submit]');
    submitBtn.disabled = true; status.textContent = 'Submitting…';
    const fd = new FormData(form);
    const body = Object.fromEntries(fd);
    delete body.website_hp;
    body.jurisdictions = fd.getAll('jurisdictions');
    body.no_conflicting_ip = !!fd.get('no_conflicting_ip');
    body.nda_signed = !!fd.get('nda_signed');
    body.exclusivity_requested = !!fd.get('exclusivity_requested');
    body.authority_to_bind = !!fd.get('authority_to_bind');
    body.information_accurate = !!fd.get('information_accurate');
    body.closed_registration_acknowledged = !!fd.get('closed_registration_acknowledged');
    body.data_processing_consent = !!fd.get('data_processing_consent');
    body.consent_accepted = !!fd.get('consent');
    body.schema = 'kye.foundry.application.v1';
    body.submitted_at = new Date().toISOString();
    try {
      const r = await fetch('/api/foundry-apply', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        status.textContent = 'Submitted. Super-admin response within 10 business days.';
        form.reset(); submitBtn.disabled = true;
      } else {
        status.textContent = data.error ? `Error: ${data.error}` : 'Submission failed; opening mail client as a fallback.';
        const subject = encodeURIComponent(`KYE Sector Pack Foundry application — ${body.org_name || body.contact_name || 'applicant'}`);
        const text = encodeURIComponent(Object.entries(body).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n'));
        setTimeout(() => window.open(`mailto:foundry@kyeprotocol.com?subject=${subject}&body=${text}`), 600);
        submitBtn.disabled = false;
      }
    } catch (_) {
      status.textContent = 'Network error; opening mail client as a fallback.';
      submitBtn.disabled = false;
    }
  });
})();
