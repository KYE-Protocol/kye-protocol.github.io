  // ?sku= deep-link: pre-select the radio button for the requested SKU and
  // scroll the form into view. Any apply CTA on the site can now link
  // directly: <a href="/pilot-apply.html?sku=KYE-CKAN-AUDIT-PILOT-001">, the
  // user lands with the right pilot already chosen — no second click.
  (function () {
    var params = new URLSearchParams(window.location.search);
    var sku = params.get("sku");
    if (!sku) return;
    var form = document.getElementById("pilot-apply-form");
    if (!form) return;
    var radio = form.querySelector('input[name="sku_id"][value="' + sku.replace(/"/g, "") + '"]');
    var banner = document.getElementById("sku-prefill-banner");
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
      if (banner) {
        var label = radio.parentElement ? radio.parentElement.textContent.trim() : sku;
        banner.textContent = "Pre-selected: " + label + " (from your previous click). Change it below if needed.";
        banner.style.display = "block";
      }
    } else if (banner) {
      banner.textContent = 'SKU "' + sku + '" was passed in the URL but isn\'t in this form. Pick the closest match below — the qualification team will reconcile.';
      banner.style.display = "block";
    }
    // Scroll the form into view so the user lands directly on the radio block.
    setTimeout(function () {
      var target = document.getElementById("form") || form;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  })();
