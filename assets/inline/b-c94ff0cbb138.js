  (function () {
    const modal = document.getElementById('poc-modal');
    const form = document.getElementById('poc-form');
    const tierField = document.getElementById('poc-tier-field');
    const sourceField = document.getElementById('poc-source-field');
    const quizField = document.getElementById('poc-quiz-field');
    const scoreField = document.getElementById('poc-score-field');
    const tierSelect = form.querySelector('select[name="tier_select"]');
    const successPane = document.getElementById('poc-success');

    // Open from query params (?tier=PoC-S&from=quiz&quiz=...&score=...)
    const q = new URLSearchParams(location.search);
    const urlTier = q.get('tier');
    if (urlTier && ['PoC-XS','PoC-S','PoC-M'].includes(urlTier)) {
      tierField.value = urlTier;
      tierSelect.value = urlTier;
      if (q.get('from')) sourceField.value = q.get('from');
      if (q.get('quiz')) quizField.value = q.get('quiz');
      if (q.get('score')) scoreField.value = q.get('score');
      // Auto-open modal so quiz → poc handoff feels seamless
      openModal();
    }

    function openModal(tier) {
      if (tier) { tierField.value = tier; tierSelect.value = tier; }
      modal.classList.add('is-open');
      form.style.display = '';
      successPane.style.display = 'none';
      const firstField = form.querySelector('input[name="name"]');
      if (firstField) setTimeout(() => firstField.focus(), 60);
      document.body.style.overflow = 'hidden';
    }

    function closeModal() {
      modal.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    document.querySelectorAll('[data-poc]').forEach(btn => {
      btn.addEventListener('click', () => openModal(btn.dataset.poc));
    });
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', closeModal);
    });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('poc-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';
      const fd = new FormData(form);
      const body = Object.fromEntries(fd);
      body.tier = tierField.value || body.tier_select;
      body.schema = 'kye.poc.application.v1';
      body.submitted_at = new Date().toISOString();
      try {
        await fetch('/api/v1/poc/apply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      } catch (_) {
        // Best-effort. Fall back to mailto if the endpoint isn't deployed yet.
        const subject = encodeURIComponent(`PoC application — ${body.tier} — ${body.company}`);
        const text = encodeURIComponent(`Name: ${body.name}\nEmail: ${body.email}\nCompany: ${body.company}\nRole: ${body.role}\nTier: ${body.tier}\n\nWorkflow:\n${body.workflow}\n\nFrameworks: ${body.frameworks || '—'}\n\n(Submitted from kyeprotocol.com/poc.html)`);
        window.open(`mailto:info@kyeprotocol.com?subject=${subject}&body=${text}`, '_blank');
      }
      form.style.display = 'none';
      successPane.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send application →';
    });
  })();
