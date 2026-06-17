(function () {
  var form = document.getElementById("dsar-form");
  var status = document.getElementById("dsar-form-status");
  if (!form) return;
  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    status.textContent = "Submitting…";
    status.style.color = "var(--text-muted,#9aa3b8)";
    var data = new FormData(form);
    var payload = {
      controller: (data.get("controller") || "").trim(),
      right:      data.get("right") || "",
      regime:     data.get("regime") || "gdpr",
      email:      (data.get("email") || "").trim(),
      name:       (data.get("name") || "").trim(),
      detail:     (data.get("detail") || "").trim(),
      consent:    data.get("consent") === "on",
    };
    try {
      var resp = await fetch("/api/dsar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      var body = {};
      try { body = await resp.json(); } catch (_) {}
      if (resp.ok && body && body.ok) {
        status.style.color = "#10b981";
        status.textContent = "✓ Request filed. Reference: " + (body.request_id || "(no id)") + ". Acknowledgement email sent to " + payload.email + ".";
        form.reset();
      } else {
        status.style.color = "#ef4444";
        status.textContent = "Could not file: " + ((body && body.reason) || resp.statusText || "unknown error") + ". Please try emailing dsar@kyeprotocol.com directly.";
      }
    } catch (e) {
      status.style.color = "#ef4444";
      status.textContent = "Network error. Please try emailing dsar@kyeprotocol.com directly.";
    }
  });
})();
