(function(){
  const form = document.getElementById('auditor-onboard-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('[data-status]');
    const submitBtn = form.querySelector('[data-submit]');
    submitBtn.disabled = true; status.textContent = 'Submitting…';
    const fd = new FormData(form);
    const body = Object.fromEntries(fd);
    body.consent_accepted = !!fd.get('consent');
    try {
      const r = await fetch('/api/auditor-onboard', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        status.textContent = 'Submitted. Reply within 2 business days with onboarding credentials.';
        form.reset(); submitBtn.disabled = true;
      } else {
        status.textContent = data.error ? `Error: ${data.error}` : 'Submission failed; opening mailto fallback.';
        const subject = encodeURIComponent(`Auditor onboarding — ${body.organisation}`);
        const text = encodeURIComponent(Object.entries(body).map(([k, v]) => `${k}: ${v}`).join('\n'));
        setTimeout(() => window.open(`mailto:info@kyeprotocol.com?subject=${subject}&body=${text}`), 600);
        submitBtn.disabled = false;
      }
    } catch (_) {
      status.textContent = 'Network error; opening mailto fallback.';
      submitBtn.disabled = false;
    }
  });
})();
