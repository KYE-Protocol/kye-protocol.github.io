    (function(){
      try {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then(function(regs){
            for (var i = 0; i < regs.length; i++) { regs[i].unregister(); }
          }).catch(function(){});
        }
        if (typeof caches !== 'undefined' && caches.keys) {
          caches.keys().then(function(keys){
            for (var i = 0; i < keys.length; i++) { caches.delete(keys[i]); }
          }).catch(function(){});
        }
        // Drop legacy "pink"-era theme keys; the canonical key is
        // `kye-theme` set by assets/theme-bootstrap.js. Anything else
        // is stale and safe to remove.
        try {
          var canonical = ['kye-theme', 'kye-theme-user-chose'];
          var keep = {}; for (var i=0;i<canonical.length;i++) keep[canonical[i]] = true;
          for (var k = 0; k < localStorage.length; k++) {
            var key = localStorage.key(k);
            if (key && !keep[key] && /^(regunav|pink|legacy)/i.test(key)) {
              localStorage.removeItem(key);
              k--;
            }
          }
        } catch (e) { /* private mode / quota */ }
      } catch (e) { /* never let this break the page */ }
    })();
  