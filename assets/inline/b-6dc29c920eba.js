  // Render the canonical trademark list grouped by category, fetched
  // from the SSOT (public/vocabulary/trademarks.json). Replaces the
  // 56-mark prose blob that previously lived in the footer.
  const CAT_LABEL = {
    wordmark:        "Wordmarks",
    profile:         "Profiles",
    app:             "Apps & engines",
    ecosystem:       "Ecosystem",
    certification:   "Certification tiers",
    concept:         "Concept marks",
    commercial:      "Commercial offerings",
    infrastructure:  "Infrastructure",
    implementation:  "Implementation",
    product:         "Products",
    other:           "Other",
  };
  const CAT_DESC = {
    wordmark:        "The short and long forms of the protocol name itself.",
    profile:         "Vertical and capability profiles within KYE Protocol™.",
    app:             "First-party apps, engines, agents and runtime surfaces.",
    ecosystem:       "Partner, consultant, marketplace and ecosystem marks.",
    certification:   "Conformance + certification tier marks.",
    concept:         "Protocol-level concepts and properties.",
    commercial:      "Paid offerings and managed services.",
    infrastructure:  "Internal infrastructure marks.",
    implementation:  "Reference implementations + SDKs.",
    product:         "Standalone product names.",
    other:           "Other protected marks.",
  };
  const CAT_ORDER = ["wordmark","concept","profile","app","ecosystem","certification","commercial","implementation","infrastructure","product","other"];

  fetch("/vocabulary/trademarks.json?v=1781900000")
    .then(r => r.json())
    .then(d => {
      const marks = d.marks || [];
      const groups = {};
      for (const m of marks) {
        const c = m.class || "other";
        (groups[c] = groups[c] || []).push(m);
      }
      const container = document.getElementById("tm-page-grid");
      container.innerHTML = "";
      for (const cat of CAT_ORDER) {
        const items = groups[cat];
        if (!items || items.length === 0) continue;
        items.sort((a,b) => a.term.localeCompare(b.term));
        const section = document.createElement("section");
        section.className = "tm-cat";
        section.dataset.cat = cat;
        section.innerHTML =
          `<h2>${CAT_LABEL[cat] || cat} <span class="tm-cat-count">${items.length} mark${items.length === 1 ? "" : "s"}</span></h2>` +
          `<p>${CAT_DESC[cat] || ""}</p>` +
          `<div class="tm-grid">` +
            items.map(m =>
              `<div class="tm-card">` +
                `<div class="tm-mark">${m.term}™</div>` +
                (m.notes ? `<div class="tm-notes">${m.notes.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>` : "") +
              `</div>`
            ).join("") +
          `</div>`;
        container.appendChild(section);
      }
      // Add a closing legal line.
      const close = document.createElement("p");
      close.className = "lede";
      close.style.marginTop = "16px";
      close.innerHTML = `All marks above are trademarks of the KYE Protocol™ project. See <a href="legal.html" style="text-decoration:underline">/legal</a> for full trademark + licence policy.`;
      container.appendChild(close);
    })
    .catch(err => {
      const c = document.getElementById("tm-page-grid");
      c.innerHTML = `<p class="lede" style="color:var(--danger)">Could not load trademark list: ${err}. The canonical JSON is at <a href="/vocabulary/trademarks.json">/vocabulary/trademarks.json</a>.</p>`;
    });
