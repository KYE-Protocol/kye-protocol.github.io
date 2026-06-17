/* KYE Protocol™ — theme bootstrap (light-default, 2026-05-30).
 * Constitution §24 Design Dictionary §2.1a (amended 2026-05-30).
 *
 * Runs early (defer'd in <head>) to set data-theme before content
 * paints. Per CSP constraints we cannot run this inline; loaded as a
 * same-origin script so script-src 'self' allows it.
 *
 * DEFAULT IS LIGHT. Dark is dev-only via ?theme=dark.
 *
 * As of 2026-05-30 the public default flipped from dark to light per
 * CEO directive. The dark palette + dark.css remain intact (constitution
 * §24 §2.1a is amended, not deleted) so the default can be flipped back
 * cleanly. The theme-toggle button in the universal chrome
 * (components.js kyeHeader) is hidden in the same commit; ?theme=dark
 * remains as a dev escape hatch but is NOT persisted to localStorage
 * (so a dev run never leaks dark mode into a subsequent visit).
 *
 * Schema marker "kye-theme-schema" forces a one-time reset of any
 * stored choice made under the v2 dark-first regime: only choices made
 * under the current schema are honoured.
 */
(function () {
  var CURRENT_SCHEMA = "v3-light-default-2026-05-30";
  try {
    var urlParams = new URLSearchParams(location.search);
    var urlTheme = urlParams.get("theme");
    if (urlTheme === "dark" || urlTheme === "light") {
      document.documentElement.setAttribute("data-theme", urlTheme);
      if (urlTheme === "light") {
        localStorage.setItem("kye-theme", "light");
        localStorage.setItem("kye-theme-user-chose", "true");
        localStorage.setItem("kye-theme-schema", CURRENT_SCHEMA);
      }
      return;
    }
    document.documentElement.setAttribute("data-theme", "light");
    var schema = localStorage.getItem("kye-theme-schema");
    if (schema !== CURRENT_SCHEMA) {
      localStorage.setItem("kye-theme-schema", CURRENT_SCHEMA);
      localStorage.setItem("kye-theme", "light");
      localStorage.removeItem("kye-theme-user-chose");
    }
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
