(function(){
  const s = document.getElementById('world-that-ended');
  if (!s || !('IntersectionObserver' in window)) { s && s.classList.add('is-visible'); return; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { s.classList.add('is-visible'); io.disconnect(); break; }
  }, { threshold: 0.35 });
  io.observe(s);
})();
