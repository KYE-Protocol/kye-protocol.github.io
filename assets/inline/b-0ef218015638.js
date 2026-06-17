    // Wave O — embed-mode toggle. Set BEFORE chrome injection so the
    // .is-embed class is present when components.js queries the DOM.
    if (/[?&]embed=1\b/.test(location.search)) {
      document.documentElement.classList.add("kye-embed");
      document.addEventListener("DOMContentLoaded", function () {
        document.body.classList.add("is-embed");
      });
    }
  