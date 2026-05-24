/* Consultant lead-form submission handler (v2).
 *
 * Wires #consultant-lead-form on /solutions/consultants.html.
 * POSTs to /api/consultant-lead (Pages Function — kye-prod D1 binding
 * KYE_DB → consultant_leads table, migration 008).
 *
 * v2 (2026-05-14):
 *   - multiselect: reads <select multiple> for sectors + jurisdictions
 *   - tier: reads new <select id="cl-tier">
 *   - legal acceptance: requires the accept checkbox to be ticked
 *   - consent_marketing: passes the optional newsletter opt-in
 *   - success state: swaps form for the canonical #consultant-thanks
 *     block (gradient accent card with "what happens next" list +
 *     marketplace + brief CTAs), scrolls it into view smoothly
 *
 * Mirrors expert-wall-form.js for loading / error / success behaviour.
 */
(function () {
  function $(sel, root) { return (root || document).querySelector(sel); }

  function collectSelectedFromMultiselect(form, name) {
    // Read selected options from <select multiple data-name="sectors">.
    var wrap = form.querySelector('[data-multiselect][data-name="' + name + '"]');
    if (wrap) {
      var sel = wrap.querySelector('[data-source]');
      if (sel) {
        return Array.from(sel.selectedOptions).map(function (o) { return o.value; });
      }
    }
    // Back-compat: also support old checkbox layout.
    var nodes = form.querySelectorAll('input[type="checkbox"][name="' + name + '"]:checked');
    return Array.from(nodes).map(function (n) { return n.value; });
  }

  function setMessage(form, text, isError) {
    var note = form.querySelector('[data-cl-msg]');
    if (!note) return;
    note.textContent = text || '';
    note.style.color = isError
      ? 'var(--danger, #b00020)'
      : 'var(--accent, var(--color-brand-500))';
  }

  function validate(payload) {
    if (!payload.name)       return 'Please enter your name.';
    if (!payload.email)      return 'Please enter your email.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return 'That email address looks invalid.';
    if (!payload.firm_name)  return 'Please enter your firm name.';
    if (!payload.role)       return 'Please enter your role.';
    if (!payload.sectors || !payload.sectors.length) return 'Please select at least one sector you serve.';
    if (!payload.jurisdictions || !payload.jurisdictions.length) return 'Please select at least one jurisdiction.';
    if (!payload.message || payload.message.length < 20) return 'Please tell us a little more about your practice (at least 20 characters).';
    if (!payload.accept) return 'Please accept the programme terms + privacy policy to continue.';
    return null;
  }

  function showThanks(form) {
    // Reveal the canonical success card AND remove the form. The success
    // card is server-rendered in HTML (#consultant-thanks) so the layout
    // doesn't shift unexpectedly. Smooth-scroll it into view so the user
    // sees the confirmation without thinking the page froze.
    var thanks = document.getElementById('consultant-thanks');
    if (thanks) {
      thanks.hidden = false;
      form.style.display = 'none';
      try { thanks.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
    } else {
      // Fallback (no canonical block on page) — inline replace.
      var wrap = document.createElement('div');
      wrap.className = 'cp-thanks';
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      wrap.innerHTML =
        '<div class="cp-thanks-icon"><span class="ms">check_circle</span></div>' +
        '<h3 class="cp-thanks-title">Application received&hellip;</h3>' +
        '<p class="cp-thanks-lede">A programme manager will reply within 2 business days. ' +
        'Check your inbox for the welcome pack and kick-off invite.</p>';
      form.parentNode.replaceChild(wrap, form);
    }
  }

  async function onSubmit(ev) {
    ev.preventDefault();
    var form = ev.target;
    var btn = form.querySelector('button[type="submit"]');
    var prevBtnHtml = btn ? btn.innerHTML : '';

    var payload = {
      name:            (form.elements['name']            || {}).value || '',
      email:           (form.elements['email']           || {}).value || '',
      firm_name:       (form.elements['firm_name']       || {}).value || '',
      role:            (form.elements['role']            || {}).value || '',
      tier:            (form.elements['tier']            || {}).value || 'founder',
      message:         (form.elements['message']         || {}).value || '',
      sectors:         collectSelectedFromMultiselect(form, 'sectors'),
      jurisdictions:   collectSelectedFromMultiselect(form, 'jurisdictions'),
      accept:          !!(form.elements['accept'] && form.elements['accept'].checked),
      consent_marketing: !!(form.elements['consent_marketing'] && form.elements['consent_marketing'].checked),
    };
    // Trim string fields
    Object.keys(payload).forEach(function (k) {
      if (typeof payload[k] === 'string') payload[k] = payload[k].trim();
    });

    var err = validate(payload);
    if (err) {
      setMessage(form, err, true);
      return false;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="ms">hourglass_top</span> Submitting…';
    }
    setMessage(form, '', false);

    try {
      var res = await fetch('/api/consultant-lead', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      var data = await res.json().catch(function () { return {}; });

      if (res.ok && data && data.ok) {
        showThanks(form);
        return false;
      }

      if (res.status === 503 && data && data.error === 'not_provisioned') {
        setMessage(form,
          'The application endpoint is not yet provisioned on this environment. Please try again later, or email info@kyeprotocol.com.',
          true);
      } else if (res.status === 429) {
        setMessage(form,
          'You have reached the submission limit. Please try again later, or email info@kyeprotocol.com.',
          true);
      } else if (data && data.error) {
        setMessage(form,
          'Submission rejected: ' + data.error + (data.hint ? ' — ' + data.hint : (data.message ? ' — ' + data.message : '')),
          true);
      } else {
        setMessage(form, 'Submission failed (' + res.status + '). Please try again, or email info@kyeprotocol.com.', true);
      }
    } catch (e) {
      setMessage(form, 'Network error. Please try again.', true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevBtnHtml;
      }
    }
    return false;
  }

  // Wire the chip-toggle multiselect: render selected options as
  // removable chips above the native <select multiple>. Keeps the
  // native select as the single source of truth so the form's
  // FormData / element[name] reads remain canonical.
  function wireMultiselect(wrap) {
    var sel = wrap.querySelector('[data-source]');
    var tags = wrap.querySelector('[data-tags]');
    if (!sel || !tags || wrap.__kyeWired) return;
    wrap.__kyeWired = true;
    tags.setAttribute('data-placeholder', wrap.dataset.placeholder || 'Click to add…');

    function render() {
      tags.innerHTML = '';
      Array.from(sel.selectedOptions).forEach(function (o) {
        var t = document.createElement('span');
        t.className = 'cp-multiselect-tag';
        t.innerHTML = '<span>' + o.textContent + '</span>' +
                      '<button type="button" aria-label="Remove ' + o.textContent + '" data-remove="' + o.value + '">×</button>';
        tags.appendChild(t);
      });
    }
    tags.addEventListener('click', function (e) {
      var target = e.target.closest('[data-remove]');
      if (!target) return;
      var v = target.getAttribute('data-remove');
      Array.from(sel.options).forEach(function (o) { if (o.value === v) o.selected = false; });
      render();
    });
    sel.addEventListener('change', render);
    render();
  }

  function wire() {
    var form = document.getElementById('consultant-lead-form');
    if (!form || form.__kyeWired) return;
    form.addEventListener('submit', onSubmit);
    form.__kyeWired = true;
    form.querySelectorAll('[data-multiselect]').forEach(wireMultiselect);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})();
