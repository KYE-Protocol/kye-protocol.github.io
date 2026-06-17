// KYE Site Authority™ embeddable badge.
//
// Drop-in snippet for any publisher:
//   <script src="https://kyeprotocol.com/assets/site-badge.js"
//           data-kye-site-id="kye:site:kyeprotocol-com:web:root"
//           data-badge="standard"></script>
//
// It renders a small badge that links to the public KYE Site Authority Registry™
// record for the given site UUID. The badge renders the LIVE registry posture —
// it never out-lives the record (Authority Finality™): a revoked/expired record
// flips the badge off.
//
// §0.25 / §70 honesty bar: the badge asserts evidenced / governed / disclosed /
// authority-exists from observable signals only — NEVER a truth score or trust
// verdict. Privacy-by-design: the badge ships no trackers and reads no visitor data.
//
// CSP-safe: no inline script, no eval. Styling is injected once as a scoped
// stylesheet. The badge is rendered in place of its own <script> tag.
(function () {
  "use strict";
  var ORIGIN = "https://kyeprotocol.com";
  var script = document.currentScript;
  if (!script) return;
  var siteId = script.getAttribute("data-kye-site-id") || "";
  var variant = (script.getAttribute("data-badge") || "standard").toLowerCase();
  if (!/^kye:site:[A-Za-z0-9._-]+:[A-Za-z0-9._-]+:[A-Za-z0-9._-]+$/.test(siteId)) {
    // Honest failure: render nothing rather than a fake badge.
    return;
  }

  // Inject the scoped stylesheet exactly once.
  var STYLE_ID = "kye-site-badge-style";
  if (!document.getElementById(STYLE_ID)) {
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".kye-sa-badge{display:inline-flex;align-items:center;gap:8px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;",
      "font-size:13px;line-height:1.2;text-decoration:none;border:1px solid #d6d9e0;border-radius:10px;padding:7px 11px;",
      "background:#fff;color:#1a1d27;box-shadow:0 1px 2px rgba(20,22,34,.06)}",
      ".kye-sa-badge:hover{border-color:#7b5cff}",
      ".kye-sa-badge[data-variant='compact']{padding:5px 9px;font-size:12px}",
      ".kye-sa-mark{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;",
      "background:#7b5cff;color:#fff;font-weight:800;font-size:11px;letter-spacing:.02em}",
      ".kye-sa-txt{display:flex;flex-direction:column}",
      ".kye-sa-txt b{font-weight:700}",
      ".kye-sa-txt span{color:#5b6072;font-size:11px}",
    ].join("");
    document.head.appendChild(style);
  }

  var recordUrl = ORIGIN + "/site-authority/record.html?id=" + encodeURIComponent(siteId);

  var a = document.createElement("a");
  a.className = "kye-sa-badge";
  a.setAttribute("data-variant", variant === "compact" ? "compact" : "standard");
  a.href = recordUrl;
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("aria-label", "KYE Site Authority record for this site (opens the public registry)");

  var mark = document.createElement("span");
  mark.className = "kye-sa-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "KYE";
  a.appendChild(mark);

  var txt = document.createElement("span");
  txt.className = "kye-sa-txt";
  var line1 = document.createElement("b");
  line1.textContent = "Site Authority";
  var line2 = document.createElement("span");
  line2.textContent = variant === "compact" ? "verified record" : "verified registry record";
  txt.appendChild(line1);
  txt.appendChild(line2);
  a.appendChild(txt);

  // Render in place of the script tag (so the badge sits where the publisher put it).
  if (script.parentNode) {
    script.parentNode.insertBefore(a, script.nextSibling);
  }
})();
