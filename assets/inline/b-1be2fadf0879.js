  (function() {
    // Filter for the uncovered table.
    var filter = document.getElementById("filter-uncovered");
    var tbl = document.getElementById("tbl-uncovered");
    if (filter && tbl) {
      filter.addEventListener("input", function() {
        var q = this.value.trim().toLowerCase();
        var rows = tbl.tBodies[0].rows;
        for (var i = 0; i < rows.length; i++) {
          var txt = rows[i].textContent.toLowerCase();
          rows[i].style.display = (!q || txt.indexOf(q) !== -1) ? "" : "none";
        }
      });
    }
    // Sortable headers.
    [tbl, document.getElementById("tbl-covered")].forEach(function(t) {
      if (!t) return;
      var ths = t.tHead.rows[0].cells;
      for (var i = 0; i < ths.length; i++) {
        (function(idx, th) {
          th.addEventListener("click", function() {
            var direction = th.getAttribute("data-sort-active") === "asc" ? "desc" : "asc";
            for (var j = 0; j < ths.length; j++) ths[j].removeAttribute("data-sort-active");
            th.setAttribute("data-sort-active", direction);
            var rows = Array.prototype.slice.call(t.tBodies[0].rows);
            rows.sort(function(a, b) {
              var av = a.cells[idx].textContent.trim().toLowerCase();
              var bv = b.cells[idx].textContent.trim().toLowerCase();
              return direction === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
            });
            var tb = t.tBodies[0];
            rows.forEach(function(r) { tb.appendChild(r); });
          });
        })(i, ths[i]);
      }
    });
  })();
  