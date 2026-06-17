  // Wire the Approve / Escalate / Reject buttons on the live mock so it
  // visibly advances the Evidence Timeline. No backend, no postMessage —
  // pure presentational. Resets after 3s.
  (function () {
    const btns = document.querySelectorAll('.gui-mock-btn[data-gui-action]');
    const step4 = document.getElementById('gui-tl-step-4');
    const step5 = document.getElementById('gui-tl-step-5');
    const step6 = document.getElementById('gui-tl-step-6');
    if (!btns.length || !step4) return;
    function setStep(stepEl, decided, label, meta, klass) {
      if (!stepEl) return;
      const dot = stepEl.querySelector('.gui-tl-dot');
      const lab = stepEl.querySelector('.gui-tl-label');
      const met = stepEl.querySelector('.gui-tl-meta');
      if (decided) {
        dot.className = 'gui-tl-dot ' + (klass || 'ok');
        stepEl.classList.remove('is-pending');
      }
      if (label) lab.textContent = label;
      if (meta)  met.textContent = meta;
    }
    function reset() {
      setStep(step4, false, 'Human approval — awaiting', 'required: 2 approvers (two_person mode)');
      step4.querySelector('.gui-tl-dot').className = 'gui-tl-dot pending';
      setStep(step5, false, 'Executed or blocked', 'target=payments.acme-bank.com');
      step5.querySelector('.gui-tl-dot').className = 'gui-tl-dot pending';
      setStep(step6, false, 'Audit sealed (WORM)', 'retention=7y · replay-proof');
      step6.querySelector('.gui-tl-dot').className = 'gui-tl-dot pending';
    }
    btns.forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.guiAction;
      if (a === 'approve') {
        setStep(step4, true, 'Approved by ops_lead + risk_lead', '2/2 approvers · 2026-05-19T10:42:51Z', 'ok');
        setTimeout(() => setStep(step5, true, 'Executed', 'refund_tx=rfnd_8841_a41 · http 201', 'ok'), 350);
        setTimeout(() => setStep(step6, true, 'Audit sealed', 'audit_id=aud_9f1e22 · WORM-trigger fired', 'ok'), 750);
      } else if (a === 'reject') {
        setStep(step4, true, 'Rejected by ops_lead', 'reason: amount > tier-1 limit', 'ok');
        setTimeout(() => setStep(step5, true, 'Blocked', 'no execution', 'ok'), 350);
        setTimeout(() => setStep(step6, true, 'Audit sealed (rejection)', 'audit_id=aud_9f1e23 · WORM', 'ok'), 750);
      } else if (a === 'escalate') {
        setStep(step4, true, 'Escalated to legal', 'awaiting two_person_with_legal', 'ok');
      }
      setTimeout(reset, 3500);
    }));
  })();
