    (function(){
      var log = document.getElementById('log');
      var steps = [];
      function step(label, fn) {
        return Promise.resolve().then(fn).then(function(detail){
          steps.push(label + ': done' + (detail ? ' (' + detail + ')' : ''));
          log.textContent = steps.join('\n');
        }).catch(function(err){
          steps.push(label + ': skipped (' + (err && err.message || err) + ')');
          log.textContent = steps.join('\n');
        });
      }
      step('unregister service workers', function(){
        if (!('serviceWorker' in navigator)) return 'not supported';
        return navigator.serviceWorker.getRegistrations().then(function(regs){
          return Promise.all(regs.map(function(r){ return r.unregister(); })).then(function(){
            return regs.length + ' worker(s) unregistered';
          });
        });
      }).then(function(){
        return step('delete cache storage', function(){
          if (typeof caches === 'undefined' || !caches.keys) return 'not supported';
          return caches.keys().then(function(keys){
            return Promise.all(keys.map(function(k){ return caches.delete(k); })).then(function(){
              return keys.length + ' cache(s) deleted';
            });
          });
        });
      }).then(function(){
        return step('clear localStorage', function(){
          var n = localStorage.length;
          localStorage.clear();
          return n + ' key(s) cleared';
        });
      }).then(function(){
        return step('clear sessionStorage', function(){
          var n = sessionStorage.length;
          sessionStorage.clear();
          return n + ' key(s) cleared';
        });
      }).then(function(){
        steps.push('');
        steps.push('all done — click "Open the new landing"');
        log.textContent = steps.join('\n');
      });
    })();
  