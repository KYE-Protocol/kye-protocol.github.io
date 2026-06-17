// Externalized retry-button handler (was an inline onclick blocked by CSP script-src 'self').
document.querySelectorAll('[data-hz-retry]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var wrap = document.querySelector('.hz-demo-wrap');
    if (wrap) wrap.classList.remove('is-error');
    window.location.href = 'sandbox.html';
  });
});
