/* KYE Protocol™ — quiz widget runtime.
 *
 * Loads the canonical quiz manifest, picks a quiz (rotation policy or
 * ?id= query), drives the form, scores, and renders the shareable
 * scorecard. §0.3 self-governance: each submission is emitted to the
 * audit chain via /api/v1/quiz/respond (envelope schema
 * `kye.quiz.response.v1`).
 */
(function () {
  const APP = document.getElementById('qz-app');
  const PICKER = document.getElementById('qz-picker');
  if (!APP) return;

  // Manifest is small enough to inline-fetch. Falls back to a one-quiz
  // hardcoded payload if the network fails (so the widget always
  // renders something).
  const FALLBACK = {
    quizzes: [{
      id: 'authority-risk-index-min',
      title: 'Authority Risk Index™',
      subtitle: '5 questions · 60 seconds',
      share_caption: 'I scored {SCORE}/100 on the KYE Protocol™ Authority Risk Index™:',
      estimated_seconds: 60,
      questions: [
        { id: 'q1', prompt: 'How many AI agents act on your behalf?', type: 'single', options: [
          { id: '0', label: 'None yet', score: 0 },
          { id: '1-5', label: '1–5', score: 6 },
          { id: '6-50', label: '6–50', score: 14 },
          { id: '50+', label: '50+', score: 20 }
        ]},
      ],
      scoring: {
        max_possible: 20,
        bands: [
          { min: 0, label: 'Defended', verdict: 'Strong posture', recommendation: 'Talk to us.', matched_poc_tier: 'none' }
        ]
      }
    }]
  };

  async function loadManifest() {
    try {
      const r = await fetch('/quiz/manifest.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('manifest fetch ' + r.status);
      return await r.json();
    } catch (e) {
      // Surface origin not exposing private/, fall back to inline.
      return FALLBACK;
    }
  }

  function pickQuiz(manifest, requestedId) {
    const list = manifest.quizzes || [];
    if (requestedId) {
      const found = list.find(q => q.id === requestedId);
      if (found) return found;
    }
    // Rotation policy: weighted-random by persona affinity. For v1 we
    // use the URL query 'persona', else uniform random.
    const persona = new URLSearchParams(location.search).get('persona');
    const filtered = persona
      ? list.filter(q => q.persona === persona || q.persona === 'any')
      : list;
    const pool = filtered.length ? filtered : list;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function renderPicker(manifest, currentId) {
    if (!PICKER) return;
    const items = manifest.quizzes.map(q => {
      const cls = q.id === currentId ? 'active' : '';
      return `<a class="${cls}" data-quiz="${q.id}">${q.title.split('—')[0].trim()}</a>`;
    });
    PICKER.innerHTML = '<span>or try:</span> ' + items.join(' &middot; ');
    PICKER.querySelectorAll('a[data-quiz]').forEach(a => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const url = new URL(location.href);
        url.searchParams.set('id', a.dataset.quiz);
        location.assign(url);
      });
    });
  }

  function startQuiz(quiz, manifest) {
    const state = { idx: 0, answers: {}, quiz };

    function totalQs() { return quiz.questions.length; }

    function selectedScore(q, optIds) {
      if (!optIds || !optIds.length) return 0;
      const sum = q.options
        .filter(o => optIds.includes(o.id))
        .reduce((s, o) => s + (o.score || 0), 0);
      return sum * (q.weight || 1);
    }

    function totalScore() {
      let s = 0;
      for (const q of quiz.questions) {
        s += selectedScore(q, state.answers[q.id]);
      }
      return Math.round(s);
    }

    function bandFor(score) {
      const bands = (quiz.scoring && quiz.scoring.bands) || [];
      let chosen = bands[0];
      for (const b of bands) if (score >= b.min) chosen = b;
      return chosen;
    }

    function progressPct() {
      return Math.round((state.idx / totalQs()) * 100);
    }

    function escape(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

    function renderQ() {
      const q = quiz.questions[state.idx];
      const sel = state.answers[q.id] || [];
      const type = q.type === 'multi' ? 'checkbox' : 'radio';
      const opts = q.options.map(o => {
        const isSel = sel.includes(o.id);
        return `<label class="qz-opt ${isSel ? 'is-selected' : ''}" data-opt="${o.id}">
          <input type="${type}" name="opt" value="${o.id}" ${isSel ? 'checked' : ''} />
          <span>${escape(o.label)}</span>
        </label>`;
      }).join('');
      APP.innerHTML = `
        <div class="qz-meta">
          <span class="pill">${escape(quiz.id)}</span>
          <span>${state.idx + 1} of ${totalQs()}</span>
          <span>${quiz.estimated_seconds}s</span>
        </div>
        <div class="qz-title">${escape(quiz.title)}</div>
        <div class="qz-sub">${escape(quiz.subtitle || '')}</div>
        <div class="qz-progress"><i style="width:${progressPct()}%"></i></div>
        <div class="qz-question">${escape(q.prompt)}</div>
        ${q.help ? `<div class="qz-help">${escape(q.help)}</div>` : ''}
        <div class="qz-options">${opts}</div>
        <div class="qz-btns">
          <button class="qz-btn qz-btn-ghost" data-act="back" ${state.idx === 0 ? 'disabled' : ''}>← Back</button>
          <button class="qz-btn qz-btn-primary" data-act="next" ${sel.length ? '' : 'disabled'}>${state.idx + 1 === totalQs() ? 'See my score →' : 'Next →'}</button>
        </div>
      `;
      APP.querySelectorAll('.qz-opt').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.tagName !== 'INPUT') {
            const input = el.querySelector('input');
            if (input) input.checked = type === 'radio' ? true : !input.checked;
          }
          const optId = el.dataset.opt;
          const cur = state.answers[q.id] || [];
          if (type === 'radio') {
            state.answers[q.id] = [optId];
          } else {
            const idx = cur.indexOf(optId);
            if (idx >= 0) cur.splice(idx, 1); else cur.push(optId);
            state.answers[q.id] = cur;
          }
          renderQ();
        });
      });
      APP.querySelector('[data-act="back"]').addEventListener('click', () => {
        if (state.idx > 0) { state.idx -= 1; renderQ(); }
      });
      APP.querySelector('[data-act="next"]').addEventListener('click', () => {
        if (state.idx + 1 < totalQs()) { state.idx += 1; renderQ(); }
        else { renderResult(); }
      });
    }

    function renderResult() {
      const score = totalScore();
      const max = quiz.scoring.max_possible || 100;
      const normalized = Math.round((score / max) * 100);
      const band = bandFor(score);
      const shareCaption = (quiz.share_caption || 'I scored {SCORE}/100 on a KYE Protocol™ quiz:').replace('{SCORE}', String(normalized));
      const shareUrl = `${location.origin}/quiz.html?id=${encodeURIComponent(quiz.id)}&shared=1`;
      const matchedTier = band.matched_poc_tier && band.matched_poc_tier !== 'none' ? band.matched_poc_tier : null;

      APP.innerHTML = `
        <div class="qz-result">
          <div class="qz-meta" style="justify-content:center">
            <span class="pill">${escape(quiz.id)}</span>
          </div>
          <div class="score">${normalized}</div>
          <div class="max">out of 100</div>
          <div class="band">${escape(band.label)}</div>
          <div class="verdict">${escape(band.verdict)}</div>
          <div class="rec">${escape(band.recommendation)}</div>
          ${matchedTier ? `<a class="qz-btn qz-btn-primary" href="/poc.html?tier=${matchedTier}&from=quiz&quiz=${quiz.id}&score=${normalized}" style="display:inline-block;text-decoration:none;margin-top:8px">Apply for ${matchedTier} →</a>` : ''}
          <div class="qz-share">
            <button data-share="twitter"><span class="ms">share</span>Tweet</button>
            <button data-share="linkedin"><span class="ms">work</span>LinkedIn</button>
            <button data-share="copy"><span class="ms">link</span>Copy link</button>
            <button data-share="webshare"><span class="ms">ios_share</span>Share…</button>
          </div>
          <p style="margin-top:18px;font-size:var(--type-11);color:var(--text-muted)">Get your own scorecard or test your knowledge of AI governance — powered by KYE Protocol™.</p>
          <div style="margin-top:14px"><a class="qz-btn qz-btn-ghost" data-act="retake" style="display:inline-block">Take another quiz</a></div>
        </div>
      `;

      // emit signed response envelope (best-effort, fire-and-forget)
      try {
        fetch('/api/v1/quiz/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            schema: 'kye.quiz.response.v1',
            quiz_id: quiz.id,
            score: normalized,
            band: band.label,
            answers: Object.entries(state.answers).map(([qid, ids]) => ({ question_id: qid, selected_option_ids: ids })),
            submitted_at: new Date().toISOString()
          })
        }).catch(() => {});
      } catch (e) {}

      const tweet = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareCaption + ' ' + shareUrl)}`;
      const lnk = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
      APP.querySelector('[data-share="twitter"]').addEventListener('click', () => window.open(tweet, '_blank', 'noopener'));
      APP.querySelector('[data-share="linkedin"]').addEventListener('click', () => window.open(lnk, '_blank', 'noopener'));
      APP.querySelector('[data-share="copy"]').addEventListener('click', async (e) => {
        try { await navigator.clipboard.writeText(`${shareCaption} ${shareUrl}`); e.currentTarget.textContent = '✓ copied'; } catch {}
      });
      const webShareBtn = APP.querySelector('[data-share="webshare"]');
      if (navigator.share) {
        webShareBtn.addEventListener('click', () => {
          navigator.share({ title: quiz.title, text: shareCaption, url: shareUrl }).catch(() => {});
        });
      } else {
        webShareBtn.style.display = 'none';
      }
      APP.querySelector('[data-act="retake"]').addEventListener('click', () => {
        const url = new URL(location.href);
        url.searchParams.delete('id');
        location.assign(url);
      });
    }

    renderQ();
  }

  loadManifest().then(manifest => {
    const requestedId = new URLSearchParams(location.search).get('id');
    const quiz = pickQuiz(manifest, requestedId);
    renderPicker(manifest, quiz.id);
    startQuiz(quiz, manifest);
  });
})();
