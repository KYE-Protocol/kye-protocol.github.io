/* Extracted from public/site/whitepaper.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
/* Whitepaper interactivity — scroll-spy, permalinks, cross-refs.
 * Vanilla; runs after DOMContentLoaded; no external deps. */
(function(){
  "use strict";
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  function init() {
    var article = document.querySelector(".wp-article");
    var toc = document.querySelector(".wp-toc");
    if (!article) return;

    // 1. Hover-anchor permalinks on every <h2 id> and <h3 id>.
    var headings = article.querySelectorAll("h2[id], h3[id]");
    headings.forEach(function(h){
      if (h.querySelector("a.hash-anchor")) return;
      var a = document.createElement("a");
      a.className = "hash-anchor";
      a.href = "#" + h.id;
      a.setAttribute("aria-label", "Permalink to: " + (h.textContent || "").trim());
      a.textContent = "¶"; // ¶
      a.addEventListener("click", function(ev){
        ev.preventDefault();
        var url = location.origin + location.pathname + "#" + h.id;
        try {
          history.replaceState(null, "", "#" + h.id);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url);
          }
          a.classList.add("copied");
          setTimeout(function(){ a.classList.remove("copied"); }, 900);
        } catch (e) { /* no-op */ }
      });
      h.appendChild(a);
    });

    // 2. Scroll-spy on TOC + section-anchor URL update on scroll.
    var tocLinksByHash = {};
    if (toc) {
      toc.querySelectorAll('a[href^="#"]').forEach(function(a){
        tocLinksByHash[a.getAttribute("href")] = a;
      });
    }

    var visible = {};
    var lastFragment = location.hash;

    function onIntersect(entries) {
      entries.forEach(function(e){
        var id = e.target.id;
        if (!id) return;
        if (e.isIntersecting) {
          visible[id] = e.intersectionRatio;
        } else {
          delete visible[id];
        }
      });
      // pick the topmost (smallest y) visible heading.
      var topId = null, topY = Infinity;
      Object.keys(visible).forEach(function(id){
        var el = document.getElementById(id);
        if (!el) return;
        var rect = el.getBoundingClientRect();
        if (rect.top < topY) { topY = rect.top; topId = id; }
      });
      // Fallback: pick whichever heading is closest above the top.
      if (!topId) {
        var best = null, bestY = -Infinity;
        article.querySelectorAll("h2[id], h3[id]").forEach(function(h){
          var y = h.getBoundingClientRect().top;
          if (y < 120 && y > bestY) { bestY = y; best = h; }
        });
        if (best) topId = best.id;
      }
      // Active class on TOC.
      if (toc) {
        toc.querySelectorAll("a.active").forEach(function(a){ a.classList.remove("active"); });
        if (topId) {
          var key = "#" + topId;
          var match = tocLinksByHash[key];
          if (match) match.classList.add("active");
        }
      }
      // URL fragment update — only for <h2>s, to avoid noise.
      if (topId) {
        var hEl = document.getElementById(topId);
        if (hEl && hEl.tagName === "H2") {
          var newHash = "#" + topId;
          if (newHash !== lastFragment) {
            try { history.replaceState(null, "", newHash); lastFragment = newHash; } catch (e) {}
          }
        }
      }
    }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(onIntersect, {
        rootMargin: "-90px 0px -65% 0px",
        threshold: [0, 0.25, 0.5, 1]
      });
      article.querySelectorAll("h2[id], h3[id]").forEach(function(h){ io.observe(h); });
    }

    // 3. Live cross-refs to schemas/specs.
    // Wrap matches inside paragraphs and list items only (avoid headings, code, existing links).
    var schemaRe = /\b(kye\.[a-z_]+(?:\.[a-z_]+)+\.v\d+)\b/g;
    var specRe = /\b(kye-[a-z0-9-]+-v\d+)\.md(?:\s+§\s*\d+(?:\.\d+)*)?/g;
    var urlRe = /(https?:\/\/kyeprotocol\.com\/schemas\/[A-Za-z0-9_./-]+)/g;

    function shouldSkip(node) {
      while (node && node !== article) {
        var t = (node.tagName || "").toLowerCase();
        if (t === "a" || t === "code" || t === "h1" || t === "h2" || t === "h3" || t === "pre") return true;
        node = node.parentNode;
      }
      return false;
    }

    function linkify(textNode, regex, hrefBuilder, cls) {
      var s = textNode.nodeValue;
      regex.lastIndex = 0;
      var m, last = 0, frag = null;
      while ((m = regex.exec(s)) !== null) {
        if (!frag) frag = document.createDocumentFragment();
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        var a = document.createElement("a");
        a.href = hrefBuilder(m);
        a.className = cls;
        a.textContent = m[0];
        if (a.href.indexOf(location.origin) !== 0 && a.href.indexOf("/") !== 0) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        frag.appendChild(a);
        last = regex.lastIndex;
      }
      if (frag) {
        if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
        textNode.parentNode.replaceChild(frag, textNode);
      }
    }

    var walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n){
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (shouldSkip(n.parentNode)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var textNodes = [];
    var node;
    while ((node = walker.nextNode())) textNodes.push(node);

    textNodes.forEach(function(tn){
      // Run URL first (longest match), then schema id, then spec ref.
      if (urlRe.test(tn.nodeValue)) {
        linkify(tn, urlRe, function(m){ return m[1]; }, "wp-xref");
      }
    });
    // Re-collect after URL pass.
    var pass2 = [];
    var walker2 = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n){
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (shouldSkip(n.parentNode)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while ((node = walker2.nextNode())) pass2.push(node);
    pass2.forEach(function(tn){
      if (schemaRe.test(tn.nodeValue)) {
        linkify(tn, schemaRe, function(m){ return "/schemas/" + m[1] + ".json"; }, "wp-xref");
      }
    });
    var pass3 = [];
    var walker3 = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n){
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (shouldSkip(n.parentNode)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while ((node = walker3.nextNode())) pass3.push(node);
    pass3.forEach(function(tn){
      if (specRe.test(tn.nodeValue)) {
        linkify(tn, specRe, function(m){
          // Link to /specs/<spec>.md – will resolve when the docs site lands.
          return "/specs/" + m[1] + ".md";
        }, "wp-xref");
      }
    });
  }
})();
