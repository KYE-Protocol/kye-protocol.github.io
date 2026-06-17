      (function () {
        var form = document.getElementById("account-form");
        if (!form) return;
        var errEl = document.getElementById("account-error");
        var ok = document.getElementById("account-success");
        var keyEl = document.getElementById("api-key-out");
        var btn = document.getElementById("account-submit");
        form.addEventListener("submit", async function (ev) {
          ev.preventDefault();
          errEl.style.display = "none";
          btn.disabled = true; btn.textContent = "Creating…";
          var payload = {
            email: form.email.value.trim(),
            organisation: form.organisation.value.trim(),
            source: form.source.value,
            accept_terms: true,
          };
          try {
            var r = await fetch("https://api.kyeprotocol.com/v1/accounts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            var body = await r.json();
            if (!r.ok) {
              errEl.textContent = body && body.error ? body.error : "Account creation failed (HTTP " + r.status + "). Please retry or write to hello@kyeprotocol.com.";
              errEl.style.display = "block";
              btn.disabled = false; btn.textContent = "Create account →";
              return;
            }
            keyEl.textContent = body.api_key;
            form.style.display = "none";
            ok.style.display = "block";
          } catch (e) {
            errEl.textContent = "Network error: " + (e && e.message ? e.message : e) + ". Please retry.";
            errEl.style.display = "block";
            btn.disabled = false; btn.textContent = "Create account →";
          }
        });
      })();
    