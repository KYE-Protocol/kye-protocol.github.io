(function(){
  const form = document.getElementById('trainer-apply-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('[data-status]');
    const submitBtn = form.querySelector('[data-submit]');
    submitBtn.disabled = true; status.textContent = 'Sending…';
    const fd = new FormData(form);
    const body = Object.fromEntries(fd);
    body.consent_accepted = !!fd.get('consent');
    try {
      const r = await fetch('/api/trainer-apply', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        status.textContent = 'Thanks — application logged. Reply within 2 business days.';
        form.reset(); submitBtn.disabled = true;
      } else {
        status.textContent = data.error ? `Error: ${data.error}` : 'Submission failed; opening mailto fallback.';
        const subject = encodeURIComponent(`Trainer application — ${body.name}`);
        const text = encodeURIComponent(`Name: ${body.name}\nEmail: ${body.email}\nOrg: ${body.organisation}\nRole: ${body.role}\nAudience: ${body.audience}\nSectors: ${body.sectors || '—'}\n\n${body.message}`);
        setTimeout(() => window.open(`mailto:info@kyeprotocol.com?subject=${subject}&body=${text}`), 600);
        submitBtn.disabled = false;
      }
    } catch (_) {
      status.textContent = 'Network error; opening mailto fallback.';
      submitBtn.disabled = false;
    }
  });
})();
