/* Extracted from public/site/pilot-apply.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
(function(){
  var form = document.getElementById('pilot-apply-form');
  if (!form) return;
  var msg = document.getElementById('pa-msg');
  var thanks = document.getElementById('pilot-thanks');
  var submit = form.querySelector('button[type=submit]');
  var ERRORS = {
    rate_limited:                 'You have submitted too many applications recently. Please try again later.',
    invalid_body:                 'Could not parse the form. Please refresh and try again.',
    invalid_email_shape:          'Please use a valid email address.',
    free_email_provider_blocked:  'Please use your work email. Free providers (gmail, yahoo, outlook, etc.) are not accepted.',
    ai_workflow_too_short:        'Please describe the AI workflow in at least 30 characters.',
    invalid_role:                 'Please pick a role from the list.',
    invalid_company_size:         'Please pick a company size.',
    invalid_industry:             'Please pick an industry.',
    invalid_urgency:              'Please pick an urgency.'
  };
  function errFor(code){
    if (!code) return 'Submission failed; please try again.';
    if (code.indexOf('missing_field:') === 0) return 'Please fill in every required field.';
    if (code.indexOf('consent_missing:') === 0) {
      var c = code.split(':')[1];
      return 'You must accept the ' + c.toUpperCase() + ' clause.';
    }
    return ERRORS[code] || 'Submission failed (' + code + '). Please try again or email info@kyeprotocol.com.';
  }
  form.addEventListener('submit', function(ev){
    ev.preventDefault();
    msg.className = 'form-msg';
    msg.textContent = 'Submitting…';
    submit.disabled = true;
    var fd = new FormData(form);
    fetch('/api/audit-pilot', { method: 'POST', body: fd })
      .then(function(r){ return r.json().then(function(j){ return { status: r.status, body: j }; }); })
      .then(function(res){
        submit.disabled = false;
        if (res.status === 200 && res.body && res.body.ok) {
          form.style.display = 'none';
          var appIdEl = document.getElementById('pa-app-id');
          var consentIdEl = document.getElementById('pa-consent-id');
          if (appIdEl) appIdEl.textContent = res.body.application_id || '—';
          if (consentIdEl) consentIdEl.textContent = res.body.consent_id || '—';
          thanks.classList.add('is-visible');
          thanks.scrollIntoView({ behavior: 'smooth', block: 'start' });
          msg.textContent = '';
          // Wave P — postMessage to the parent window when running inside
          // the pilot-modal iframe so the modal can dismiss + show a toast.
          // No-op when loaded standalone (top === self). Origin-pinned on
          // the receiver side so this is safe.
          if (window.top && window.top !== window) {
            try {
              var sku = (form.elements && form.elements.sku_id && form.elements.sku_id.value) || '';
              window.top.postMessage({
                type: 'kye:pilot-apply',
                event: 'submit-success',
                sku: sku,
                application_id: (res.body && res.body.application_id) || null,
              }, window.location.origin);
            } catch (_) { /* same-origin postMessage rarely fails; non-blocking */ }
          }
        } else {
          msg.className = 'form-msg is-error';
          msg.textContent = errFor((res.body && res.body.error) || 'unknown');
        }
      })
      .catch(function(){
        submit.disabled = false;
        msg.className = 'form-msg is-error';
        msg.textContent = 'Network error. Please try again, or email info@kyeprotocol.com.';
      });
  });
})();
