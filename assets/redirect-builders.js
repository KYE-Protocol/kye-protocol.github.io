/* Extracted from public/site/builders.html inline <script>.
 * Reason: CSP script-src 'self' blocks inline scripts.
 * Preserves hash on redirect; meta http-equiv="refresh" handles the no-JS case.
 */
location.replace("developers.html" + location.hash);
