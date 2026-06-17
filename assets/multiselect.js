/**
 * kye-multiselect — progressive-enhancement dropdown for long option lists.
 *
 * WHY: long vertical lists of radios / checkboxes (e.g. "Which pilot?" with 24
 * options, "Regulatory regime(s)" with 16) are poor UX, especially on mobile.
 * This collapses any `<fieldset data-kye-multiselect>` into a single dropdown
 * button + searchable panel — single-select when the fieldset holds radios,
 * multi-select when it holds checkboxes.
 *
 * PROGRESSIVE ENHANCEMENT (the contract): the underlying <input>s are MOVED, not
 * replaced — they stay inside the <form>, keep their name/value, and remain the
 * source of truth. So `new FormData(form)` and `form.elements[name]` are
 * unchanged, the submit handler is untouched, and with JS disabled the original
 * accessible fieldset renders as-is. CSP-safe: external file, no inline script.
 *
 * Opt in per field:
 *   <fieldset data-kye-multiselect data-placeholder="Pick the closest fit">
 *     <legend>Which pilot are you applying for?</legend>
 *     <label><input type="radio" name="sku_id" value="…"> Discovery Workshop</label>
 *     …
 *   </fieldset>
 */
(function () {
  "use strict";
  if (typeof document === "undefined") return;

  var SEARCH_THRESHOLD = 8; // show the filter box only for genuinely long lists

  function text(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }

  function enhance(fieldset, idx) {
    if (fieldset.__kyeMs) return;
    fieldset.__kyeMs = true;

    var labels = Array.prototype.slice.call(fieldset.querySelectorAll("label"));
    var inputs = labels
      .map(function (l) { return l.querySelector('input[type=radio],input[type=checkbox]'); })
      .filter(Boolean);
    if (inputs.length === 0) return;

    var multi = inputs[0].type === "checkbox";
    var legendEl = fieldset.querySelector("legend");
    var groupLabel = legendEl ? text(legendEl) : (fieldset.getAttribute("aria-label") || "");
    var placeholder = fieldset.getAttribute("data-placeholder") ||
      (multi ? "Select all that apply" : "Select one…");
    var baseId = "kye-ms-" + idx;

    // --- Build the control shell --------------------------------------------
    var wrap = document.createElement("div");
    wrap.className = "kye-ms";

    var button = document.createElement("button");
    button.type = "button";
    button.className = "kye-ms-button";
    button.id = baseId + "-btn";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    if (groupLabel) button.setAttribute("aria-label", groupLabel);

    var labelSpan = document.createElement("span");
    labelSpan.className = "kye-ms-value";
    var caret = document.createElement("span");
    caret.className = "kye-ms-caret";
    caret.setAttribute("aria-hidden", "true");
    caret.textContent = "▾";
    button.appendChild(labelSpan);
    button.appendChild(caret);

    var panel = document.createElement("div");
    panel.className = "kye-ms-panel";
    panel.id = baseId + "-panel";
    panel.setAttribute("role", "listbox");
    panel.hidden = true;
    if (multi) panel.setAttribute("aria-multiselectable", "true");

    // Optional filter box for long lists.
    var search = null;
    if (inputs.length >= SEARCH_THRESHOLD) {
      search = document.createElement("input");
      search.type = "text";
      search.className = "kye-ms-search";
      search.setAttribute("placeholder", "Type to filter…");
      search.setAttribute("aria-label", "Filter options");
      panel.appendChild(search);
    }

    var list = document.createElement("div");
    list.className = "kye-ms-options";
    panel.appendChild(list);

    // Move the existing labels (with their inputs) into the panel — inputs stay
    // in the form, so FormData/submit behaviour is unchanged.
    labels.forEach(function (l) {
      l.classList.add("kye-ms-option");
      list.appendChild(l);
    });

    // Keep the legend as the visible field label; hide the raw input rows' old
    // container styling by inserting the control after the legend.
    wrap.appendChild(button);
    wrap.appendChild(panel);
    if (legendEl && legendEl.nextSibling) {
      fieldset.insertBefore(wrap, legendEl.nextSibling);
    } else {
      fieldset.appendChild(wrap);
    }

    // --- Behaviour ----------------------------------------------------------
    function summary() {
      var chosen = inputs.filter(function (i) { return i.checked; });
      if (chosen.length === 0) { labelSpan.textContent = placeholder; labelSpan.classList.add("kye-ms-placeholder"); return; }
      labelSpan.classList.remove("kye-ms-placeholder");
      if (!multi) {
        var lbl = chosen[0].closest("label");
        labelSpan.textContent = lbl ? text(lbl) : chosen[0].value;
      } else if (chosen.length === 1) {
        var l1 = chosen[0].closest("label");
        labelSpan.textContent = l1 ? text(l1) : chosen[0].value;
      } else {
        labelSpan.textContent = chosen.length + " selected";
      }
    }

    function open() {
      panel.hidden = false;
      button.setAttribute("aria-expanded", "true");
      wrap.classList.add("kye-ms-open");
      if (search) { search.value = ""; filter(""); setTimeout(function () { search.focus(); }, 0); }
    }
    function close() {
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
      wrap.classList.remove("kye-ms-open");
    }
    function toggle() { panel.hidden ? open() : close(); }

    function filter(q) {
      q = q.toLowerCase();
      labels.forEach(function (l) {
        l.style.display = !q || text(l).toLowerCase().indexOf(q) !== -1 ? "" : "none";
      });
    }

    button.addEventListener("click", toggle);
    if (search) search.addEventListener("input", function () { filter(search.value); });

    list.addEventListener("change", function () {
      summary();
      if (!multi) close(); // single-select closes on choice, like a native select
    });

    // Dismiss on outside click / Escape.
    document.addEventListener("click", function (e) {
      if (!wrap.contains(e.target)) close();
    });
    wrap.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) { close(); button.focus(); }
    });

    summary();
  }

  function init() {
    var sets = document.querySelectorAll("[data-kye-multiselect]");
    Array.prototype.forEach.call(sets, enhance);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
