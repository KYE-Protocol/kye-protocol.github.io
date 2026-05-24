/* KYE Protocol — theme bootstrap (Sovereign Indigo dark-first, locked
 * 2026-05-15). Constitution §24 Design Dictionary §2.1a.
 *
 * Runs early (defer'd in <head>) to set data-theme before content
 * paints. Per CSP constraints we cannot run this inline; loaded as a
 * same-origin script so script-src 'self' allows it.
 *
 * DEFAULT IS DARK. Light is the explicit opt-in. The previous version
 * of this file defaulted to "light" — a §0 violation against the dark-
 * first dictionary that caused every iOS-Light-mode visitor to see the
 * page in light theme regardless of the canonical CSS.
 *
 * Schema marker "kye-theme-schema" forces a one-time reset of any
 * stored light choice made under the pre-dictionary regime: only
 * choices made under the current schema are honoured.
 */
(function () {
  var CURRENT_SCHEMA = "v2-dark-first-2026-05-15";
  try {
    // URL escape hatch (?theme=dark / ?theme=light) — used when a stale
    // "light" pref needs to be overridden without clearing localStorage.
    var urlParams = new URLSearchParams(location.search);
    var urlTheme = urlParams.get("theme");
    if (urlTheme === "dark" || urlTheme === "light") {
      document.documentElement.setAttribute("data-theme", urlTheme);
      localStorage.setItem("kye-theme", urlTheme);
      localStorage.setItem("kye-theme-user-chose", "true");
      localStorage.setItem("kye-theme-schema", CURRENT_SCHEMA);
      return;
    }
    var schema = localStorage.getItem("kye-theme-schema");
    var chosen = localStorage.getItem("kye-theme-user-chose") === "true";
    var stored = localStorage.getItem("kye-theme");
    var honour = chosen && schema === CURRENT_SCHEMA && (stored === "dark" || stored === "light");
    var theme = honour ? stored : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    if (schema !== CURRENT_SCHEMA) {
      localStorage.setItem("kye-theme-schema", CURRENT_SCHEMA);
      if (!chosen) {
        localStorage.setItem("kye-theme", "dark");
      }
    }
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
