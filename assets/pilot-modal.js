/*
 * pilot-modal.js — in-page pilot apply modal.
 *
 * Wave O: removes the redirect every "Apply for pilot" CTA currently
 * triggers. Instead, clicking any <a href="pilot-apply.html?sku=..."> on
 * any page now opens an in-page modal whose body is an iframe of the
 * pilot-apply.html page itself (in embed mode — chrome stripped). The
 * SKU pre-selection from Wave K still works because the iframe URL
 * carries ?sku=. The submit / quota / consent flow inside the form is
 * unchanged.
 *
 * Mount point: pulled in by components.js as part of the canonical
 * chrome injection, so every page gets it automatically. No per-page
 * wiring required.
 *
 * Patent-safety: pure presentation, no mechanism content.
 */
(function () {
  // No-op on the pilot-apply page itself or in embed mode.
  if (location.pathname.endsWith("/pilot-apply.html")) return;
  if (location.search.includes("embed=1")) return;

  var MODAL_ID = "kye-pilot-modal";
  function ensureStyles() {
    if (document.getElementById(MODAL_ID + "-styles")) return;
    var css = document.createElement("style");
    css.id = MODAL_ID + "-styles";
    css.textContent = [
      "#" + MODAL_ID + " { position: fixed; inset: 0; z-index: 9000; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.66); backdrop-filter: blur(4px); }",
      "#" + MODAL_ID + ".is-open { display: flex; }",
      "#" + MODAL_ID + " .pm-card { position: relative; width: min(880px, 96vw); height: min(880px, 92vh); background: var(--surface, #1C2741); border: 1px solid var(--line-strong, rgba(255,255,255,0.24)); border-radius: 14px; box-shadow: var(--shadow-3, 0 24px 56px -20px rgba(143,163,255,.55)); overflow: hidden; display: flex; flex-direction: column; }",
      "#" + MODAL_ID + " .pm-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid var(--line, rgba(255,255,255,0.14)); background: var(--paper-2, #28354E); color: var(--text, #E6EDF3); font-size: 14px; font-weight: 600; }",
      "#" + MODAL_ID + " .pm-close { appearance: none; border: 0; background: transparent; color: var(--text, #E6EDF3); font-size: 20px; line-height: 1; cursor: pointer; padding: 6px 10px; border-radius: 6px; }",
      "#" + MODAL_ID + " .pm-close:hover { background: var(--surface-3, #2D3B5C); }",
      "#" + MODAL_ID + " iframe { flex: 1; width: 100%; border: 0; background: var(--bg, #0B1220); }",
      "#" + MODAL_ID + " .pm-fallback { padding: 14px 16px; color: var(--text-muted, #B3C0CC); font-size: 13px; border-top: 1px solid var(--line, rgba(255,255,255,0.14)); background: var(--paper-2, #28354E); }",
      "#" + MODAL_ID + " .pm-fallback a { color: var(--accent, #8FA3FF); text-decoration: underline; }",
      "@media (max-width: 640px) { #" + MODAL_ID + " .pm-card { width: 100vw; height: 100vh; border-radius: 0; border: 0; } }",
    ].join("\n");
    document.head.appendChild(css);
  }

  function ensureModal() {
    var existing = document.getElementById(MODAL_ID);
    if (existing) return existing;
    ensureStyles();
    var root = document.createElement("div");
    root.id = MODAL_ID;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Apply for a KYE Protocol pilot");
    root.innerHTML = [
      '<div class="pm-card">',
      '  <div class="pm-head">',
      '    <span class="pm-title">Apply for a pilot</span>',
      '    <button type="button" class="pm-close" aria-label="Close apply-pilot modal">×</button>',
      '  </div>',
      '  <iframe title="Pilot application form" referrerpolicy="strict-origin-when-cross-origin"></iframe>',
      '  <div class="pm-fallback">Form not loading? <a class="pm-fallback-link" href="pilot-apply.html">Open the full application page</a>.</div>',
      '</div>',
    ].join("");
    document.body.appendChild(root);
    // Close handlers — click backdrop, close button, ESC key.
    root.addEventListener("click", function (ev) {
      if (ev.target === root) close();
    });
    root.querySelector(".pm-close").addEventListener("click", close);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && root.classList.contains("is-open")) close();
    });
    return root;
  }

  function open(href) {
    var root = ensureModal();
    var iframe = root.querySelector("iframe");
    var url = href;
    // Append/replace embed=1 so pilot-apply.html knows to hide chrome.
    if (url.indexOf("?") === -1) url += "?embed=1";
    else if (!/[?&]embed=1\b/.test(url)) url += "&embed=1";
    iframe.src = url;
    // Update fallback link to match the chosen SKU.
    var fallback = root.querySelector(".pm-fallback-link");
    if (fallback) fallback.href = href.replace(/[&?]embed=1\b/, "");
    // Update title from the SKU param if present.
    var m = /[?&]sku=([^&]+)/.exec(href);
    var title = root.querySelector(".pm-title");
    if (title) title.textContent = m ? "Apply for a pilot — " + decodeURIComponent(m[1]) : "Apply for a pilot";
    root.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function close() {
    var root = document.getElementById(MODAL_ID);
    if (!root) return;
    root.classList.remove("is-open");
    document.body.style.overflow = "";
    // Drop the iframe src so the form doesn't keep running in the background.
    var iframe = root.querySelector("iframe");
    if (iframe) setTimeout(function () { iframe.src = "about:blank"; }, 240);
  }

  // Wave P — toast surfaced when the iframe postMessages a successful
  // submit. Auto-dismisses after 8 seconds; click to dismiss earlier.
  var TOAST_ID = "kye-pilot-toast";
  function ensureToastStyles() {
    if (document.getElementById(TOAST_ID + "-styles")) return;
    var css = document.createElement("style");
    css.id = TOAST_ID + "-styles";
    css.textContent = [
      "#" + TOAST_ID + " { position: fixed; right: 18px; bottom: 18px; z-index: 9100; max-width: 380px; padding: 14px 16px 14px 18px; border-radius: 12px; background: var(--paper-2, #28354E); border: 1px solid var(--success-line, rgba(30, 228, 154, 0.34)); border-left: 4px solid var(--success, #1EE49A); box-shadow: var(--shadow-3, 0 24px 56px -20px rgba(143,163,255,.55)); color: var(--text, #E6EDF3); font-size: 13px; line-height: 1.5; cursor: pointer; transform: translateY(8px); opacity: 0; transition: transform .24s ease, opacity .24s ease; }",
      "#" + TOAST_ID + ".is-visible { transform: translateY(0); opacity: 1; }",
      "#" + TOAST_ID + " strong { display: block; font-size: 14px; margin-bottom: 2px; color: var(--success, #1EE49A); }",
      "#" + TOAST_ID + " a { color: var(--accent, #8FA3FF); text-decoration: underline; }",
    ].join("\n");
    document.head.appendChild(css);
  }
  function showToast(detail) {
    ensureToastStyles();
    var existing = document.getElementById(TOAST_ID);
    if (existing) existing.remove();
    var el = document.createElement("div");
    el.id = TOAST_ID;
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    var sku = (detail && detail.sku) ? " (" + String(detail.sku).replace(/[^A-Z0-9-]/g, "") + ")" : "";
    el.innerHTML = "<strong>Application received" + sku + "</strong>" +
      "Thanks — the qualification team will be in touch within 2 business days. " +
      "Need to reach us sooner? <a href=\"mailto:hello@kyeprotocol.com\">hello@kyeprotocol.com</a>.";
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add("is-visible"); });
    el.addEventListener("click", function () {
      el.classList.remove("is-visible");
      setTimeout(function () { el.remove(); }, 260);
    });
    setTimeout(function () {
      if (!el.isConnected) return;
      el.classList.remove("is-visible");
      setTimeout(function () { if (el.isConnected) el.remove(); }, 260);
    }, 8000);
  }

  // postMessage listener — origin-checked. The iframe runs same-origin
  // (both kyeprotocol.com), so we only accept messages from window.origin.
  window.addEventListener("message", function (ev) {
    if (ev.origin !== window.location.origin) return;
    var msg = ev.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type !== "kye:pilot-apply") return;
    if (msg.event === "submit-success") {
      close();
      showToast({ sku: msg.sku });
    }
  });

  function shouldIntercept(anchor) {
    if (!anchor || anchor.target === "_blank") return false;
    var href = anchor.getAttribute("href") || "";
    if (!/(^|\/)pilot-apply\.html(\?|$|#)/.test(href)) return false;
    // Honour explicit opt-out via data-pilot-modal="off".
    if (anchor.getAttribute("data-pilot-modal") === "off") return false;
    return true;
  }

  // Single delegated listener — catches every current and future apply CTA
  // without per-page wiring. Survives DOM updates from chrome-injection.
  document.addEventListener("click", function (ev) {
    var anchor = ev.target.closest ? ev.target.closest("a") : null;
    if (!shouldIntercept(anchor)) return;
    ev.preventDefault();
    open(anchor.getAttribute("href"));
  });
})();
