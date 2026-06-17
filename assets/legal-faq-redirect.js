/* Extracted from public/site/legal-faq.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
    (function(){
      var h = location.hash || "";
      var map = {
        "#trademark-faq":   "#trademarks",
        "#licence-faq":     "#license",
        "#patent-faq":      "#ip-licensing",
        "#conformance-faq": "#conformance-faq",
        "#terms-faq":       "#terms",
        "#privacy-faq":     "#privacy",
        "#contact-faq":     "#contact"
      };
      location.replace("legal.html" + (map[h] || h));
    })();
  
