/* Extracted from public/site/expert-wall.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
      async function ewSubmit(ev){
        ev.preventDefault();
        var f = ev.target;
        var btn = f.querySelector('button[type=submit]');
        var note = f.querySelector('.ew-form-note');
        var prevBtnHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="ms">hourglass_top</span> Submitting…';
        var payload = {
          name:        f['ew-name'].value.trim(),
          role:        f['ew-role'].value.trim(),
          affiliation: f['ew-affiliation'].value.trim(),
          email:      (f['ew-email'] && f['ew-email'].value.trim()) || '',
          artefact:    f['ew-artefact'].value.trim(),
          review_text: f['ew-text'].value.trim(),
          linkedin:   (f['ew-linkedin'] && f['ew-linkedin'].value.trim()) || '',
          verdict:    (f.querySelector('input[name="ew-verdict"]:checked') || {}).value || 'under_discussion',
          accept:     !!(f['accept'] && f['accept'].checked)
        };
        if (!payload.accept) {
          note.style.color = 'var(--danger, #b00020)';
          note.textContent = 'Please accept the Expert Wall terms + privacy policy to submit.';
          btn.disabled = false;
          btn.innerHTML = prevBtnHtml;
          return false;
        }
        try {
          var res = await fetch('/api/expert-review', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          });
          var data = await res.json().catch(function(){ return {}; });
          if (res.ok && data && data.ok) {
            note.style.color = 'var(--brand, var(--color-brand-500))';
            note.textContent = data.message || 'Thanks. Your review is queued for moderation; we publish within 7 days.';
            f.reset();
          } else if (res.status === 503 && data && data.error === 'not_provisioned') {
            note.style.color = 'var(--danger, #b00020)';
            note.textContent = 'The review backend is not yet provisioned on this environment. Please try again later, or email info@kyeprotocol.com.';
          } else if (res.status === 429) {
            note.style.color = 'var(--danger, #b00020)';
            note.textContent = 'You have reached the daily submission limit (3 / 24h). Please try again tomorrow.';
          } else {
            note.style.color = 'var(--danger, #b00020)';
            note.textContent = (data && data.error ? ('Submission rejected: ' + data.error + (data.hint ? ' — ' + data.hint : '')) : 'Submission failed. Please try again.');
          }
        } catch (e) {
          note.style.color = 'var(--danger, #b00020)';
          note.textContent = 'Network error. Please try again.';
        } finally {
          btn.disabled = false;
          btn.innerHTML = prevBtnHtml;
          // Refresh the published list (idempotent).
          if (typeof ewLoadPublished === 'function') ewLoadPublished();
        }
        return false;
      }

      async function ewLoadPublished(){
        var host = document.getElementById('ew-published');
        if (!host) return;
        try {
          var res = await fetch('/api/expert-review?status=published&limit=50', { headers: { 'accept': 'application/json' } });
          var data = await res.json().catch(function(){ return { items: [] }; });
          var items = (data && data.items) || [];
          if (items.length === 0) {
            host.innerHTML = '<p class="ew-empty">No published reviews yet. Approved reviews appear here within 7 days of submission.</p>';
            return;
          }
          var esc = function(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); };
          host.innerHTML = items.map(function(it){
            var verdictLabel = (it.verdict || '').replace(/_/g, ' ');
            var fmtDate = it.submitted_at ? new Date(it.submitted_at).toISOString().slice(0,10) : '';
            var reviewUrl = 'https://kyeprotocol.com/expert-wall.html#review-' + encodeURIComponent(it.id || '');
            var embedUrl  = 'https://kyeprotocol.com/widgets/v1/expert-review.html?id=' + encodeURIComponent(it.id || '');
            // Citation line — what a reviewer would paste in a paper/blog.
            var citation = it.name + ', "' + (it.review_text || '').slice(0, 120).replace(/"/g,'\\"') + '..." — KYE Protocol™ Expert Wall, ' + fmtDate + ', ' + reviewUrl;
            var shareTextLi = encodeURIComponent('I published an expert review of ' + (it.artefact || '') + ' on the KYE Protocol™ Expert Wall — verdict: ' + verdictLabel + '. Read it here: ' + reviewUrl);
            var shareTextX  = encodeURIComponent('My expert review of ' + (it.artefact || '') + ' (' + verdictLabel + ') on @kyeprotocol Expert Wall™: ' + reviewUrl);
            var liUrl = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(reviewUrl) + '&summary=' + shareTextLi;
            var xUrl  = 'https://twitter.com/intent/tweet?text=' + shareTextX;
            // LinkedIn profile deep-link icon — server-validated to a
            // linkedin.com URL, so it is safe in the href attribute.
            var liProfile = it.linkedin
              ? '<a class="ew-pub-li" href="' + esc(it.linkedin) + '" target="_blank" rel="noopener nofollow"' +
                ' title="' + esc(it.name) + ' on LinkedIn" aria-label="' + esc(it.name) + ' on LinkedIn"' +
                ' style="display:inline-flex;vertical-align:middle;margin-left:6px;color:#0a66c2">' +
                '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' +
                '<path d="M19 0h-14c-2.76 0-5 2.24-5 5v14c0 2.76 2.24 5 5 5h14c2.76 0 5-2.24 5-5v-14c0-2.76-2.24-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.27c-.97 0-1.75-.79-1.75-1.76s.78-1.75 1.75-1.75 1.75.79 1.75 1.75-.78 1.76-1.75 1.76zm13.5 12.27h-3v-5.6c0-3.37-4-3.12-4 0v5.6h-3v-11h3v1.77c1.4-2.59 7-2.78 7 2.48v6.75z"/>' +
                '</svg></a>'
              : '';
            var embedSnippet = '&lt;iframe src=&quot;' + embedUrl + '&quot; width=&quot;540&quot; height=&quot;260&quot; frameborder=&quot;0&quot; loading=&quot;lazy&quot; title=&quot;KYE Protocol Expert Review&quot;&gt;&lt;/iframe&gt;';
            return '<article class="ew-pub" id="review-' + esc(it.id || '') + '">' +
              '<header class="ew-pub-head"><strong>' + esc(it.name) + '</strong>' + liProfile + ' &middot; <span class="ew-pub-aff">' + esc(it.role) + ', ' + esc(it.affiliation) + '</span><span class="ew-pub-date">' + esc(fmtDate) + '</span></header>' +
              '<p class="ew-pub-artefact"><span class="ew-pub-label">Reviewed:</span> <code>' + esc(it.artefact) + '</code> &middot; <span class="ew-pub-verdict ew-pub-verdict-' + esc(it.verdict) + '">' + esc(verdictLabel) + '</span></p>' +
              '<blockquote class="ew-pub-text">' + esc(it.review_text) + '</blockquote>' +
              '<div class="ew-pub-actions" data-review-id="' + esc(it.id || '') + '">' +
                '<button type="button" class="ew-pub-action" data-act="cite" data-cite="' + esc(citation) + '" title="Copy citation for paper/blog">' +
                  '<span class="ms" aria-hidden="true">format_quote</span><span>Cite</span></button>' +
                '<a class="ew-pub-action" href="' + liUrl + '" target="_blank" rel="noopener" title="Share on LinkedIn">' +
                  '<span class="ms" aria-hidden="true">work</span><span>LinkedIn</span></a>' +
                '<a class="ew-pub-action" href="' + xUrl + '" target="_blank" rel="noopener" title="Share on X (Twitter)">' +
                  '<span class="ms" aria-hidden="true">share</span><span>X</span></a>' +
                '<button type="button" class="ew-pub-action" data-act="embed" data-embed="' + embedSnippet + '" title="Get embed code">' +
                  '<span class="ms" aria-hidden="true">code</span><span>Embed</span></button>' +
                '<button type="button" class="ew-pub-action" data-act="link" data-link="' + esc(reviewUrl) + '" title="Copy link">' +
                  '<span class="ms" aria-hidden="true">link</span><span>Link</span></button>' +
              '</div>' +
              '<div class="ew-pub-embed-panel" data-panel-for="' + esc(it.id || '') + '" hidden>' +
                '<p class="ew-pub-embed-label">Paste this on your site / blog / LinkedIn article:</p>' +
                '<pre class="ew-pub-embed-code"><code>' + embedSnippet + '</code></pre>' +
                '<p class="ew-pub-embed-note">The widget renders this review with the signed provenance link back to the KYE Protocol™ Expert Wall. Updates automatically if the review is later edited or withdrawn.</p>' +
              '</div>' +
            '</article>';
          }).join('');
          // Wire share / cite / embed buttons after render
          host.querySelectorAll('.ew-pub-action').forEach(function(btn){
            btn.addEventListener('click', function(ev){
              var act = btn.getAttribute('data-act');
              if (!act) return;
              if (act === 'cite' || act === 'link') {
                ev.preventDefault();
                var text = btn.getAttribute('data-cite') || btn.getAttribute('data-link') || '';
                if (navigator.clipboard && navigator.clipboard.writeText) {
                  navigator.clipboard.writeText(text).then(function(){
                    var orig = btn.innerHTML;
                    btn.innerHTML = '<span class="ms" aria-hidden="true">check</span><span>Copied</span>';
                    setTimeout(function(){ btn.innerHTML = orig; }, 1500);
                  });
                }
              } else if (act === 'embed') {
                ev.preventDefault();
                var card = btn.closest('.ew-pub');
                var panel = card && card.querySelector('.ew-pub-embed-panel');
                if (panel) panel.hidden = !panel.hidden;
              }
            });
          });
        } catch (e) {
          host.innerHTML = '<p class="ew-empty">Could not load reviews. Refresh the page to retry.</p>';
        }
      }
      function ewWire(){
        var f = document.getElementById('ew-form');
        if (f && !f.__kyeWired) {
          f.addEventListener('submit', function(ev){ ewSubmit(ev); });
          f.__kyeWired = true;
        }
        ewLoadPublished();
      }
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ewWire);
      } else {
        ewWire();
      }
