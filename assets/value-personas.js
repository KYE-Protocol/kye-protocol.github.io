/* Extracted from public/site/value.html inline <script> (block 0).
 * Reason: CSP script-src 'self' blocks inline scripts.
 */
(function () {
  // ---------- Persona switcher ----------
  document.querySelectorAll('[data-vl-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.vlTab;
      document.querySelectorAll('.vl-persona-tab').forEach(t => t.setAttribute('aria-selected', t.dataset.vlTab === id ? 'true' : 'false'));
      document.querySelectorAll('.vl-persona-panel').forEach(p => {
        if (p.id === 'vl-' + id) p.setAttribute('data-active', '');
        else p.removeAttribute('data-active');
      });
    });
  });

  // ---------- Value-chain SVG (radial, animated) ----------
  // Role-specific copy. BEFORE renders every-pair lattice (the N×M
  // spaghetti). AFTER renders every node → hub.
  const CHAIN = {
    buyer: {
      title: 'Buyer (bank / health / agency)',
      before: 'Five identity vendors, three policy engines, fourteen audit logs. AI agents sit outside all of them.',
      after:  'One open contract that wires the existing stack into a single decision and a single audit chain.',
    },
    vendor: {
      title: 'Vendor (Okta / SPIFFE / OPA / Stripe)',
      before: 'Re-explains its concept of "authorised" to every integrator. Repeated bespoke work.',
      after:  'One canonical decision shape. KYE™ composes; doesn’t replace.',
    },
    merchant: {
      title: 'Merchant / counterparty',
      before: 'Trusts that the agent calling has authority — by inference, never by proof.',
      after:  'Receives a signed proof that the agent was authorised by the named principal at the moment of payment.',
    },
    auditor: {
      title: 'Auditor / 3PAO',
      before: 'Per-vendor log archaeology. Three weeks of interviews to prove an action was authorised.',
      after:  'Same Evidence Pack™ format across vendors. Fetch a URL · verify offline · map to controls · close the cycle in days.',
    },
    regulator: {
      title: 'Regulator / supervisor',
      before: 'Six vendors, six audit formats, six definitions of "authorised". Reverse-engineer each.',
      after:  '289 control mappings across 13 frameworks. Same evidence-pack format from any conformant gateway.',
    },
    si: {
      title: 'SI / consultancy',
      before: 'Custom integration per customer. Skills don’t carry between engagements.',
      after:  'One conformance pack to learn. Same skills land across every customer.',
    },
    court: {
      title: 'Court / dispute panel',
      before: 'Guided narrative reconstruction. Admissibility argued via vendor cooperation.',
      after:  'Public-key-verifiable replay. Admissibility argued on the chain itself.',
    },
    society: {
      title: 'Civil society / press / NGO',
      before: 'Investigative journalism is a paper-chase through Freedom-of-Information requests; corruption hides in vendor-private logs.',
      after:  'Evidence Pack™ is the artefact. Verifiable offline by anyone with the published JWKS — operator cooperation not required.',
    },
    developer: {
      title: 'Developer',
      before: 'Bespoke gates per vendor. Re-invent reason codes, decision shape, audit format per app.',
      after:  'POST /v1/runtime/authorize. Three SDKs. 240 schemas + 126 conformance fixtures. Policy questions answered.',
    },
  };
  const ROLES = Object.keys(CHAIN);

  function nodeCenter(role) {
    const r = document.querySelector('[data-vc-role="' + role + '"] rect');
    if (!r) return null;
    const x = parseFloat(r.getAttribute('x')) + parseFloat(r.getAttribute('width')) / 2;
    const y = parseFloat(r.getAttribute('y')) + parseFloat(r.getAttribute('height')) / 2;
    return { x, y };
  }
  function svgNS(name, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }
  // Edge endpoint computed at the perimeter of the rect, not its centre,
  // so lines don't cut through boxes when they exit toward the hub.
  function edgePoint(role, towardX, towardY) {
    const r = document.querySelector('[data-vc-role="' + role + '"] rect');
    if (!r) return null;
    const x = parseFloat(r.getAttribute('x'));
    const y = parseFloat(r.getAttribute('y'));
    const w = parseFloat(r.getAttribute('width'));
    const h = parseFloat(r.getAttribute('height'));
    const cx = x + w / 2, cy = y + h / 2;
    const dx = towardX - cx, dy = towardY - cy;
    if (dx === 0 && dy === 0) return { x: cx, y: cy };
    // Slab method: clip the centre→target ray to the rect.
    const tx = dx === 0 ? Infinity : (w / 2) / Math.abs(dx);
    const ty = dy === 0 ? Infinity : (h / 2) / Math.abs(dy);
    const t = Math.min(tx, ty);
    return { x: cx + dx * t, y: cy + dy * t };
  }

  function buildEdges() {
    const before = document.getElementById('vc-edges-before');
    const after  = document.getElementById('vc-edges-after');
    if (!before || !after) return;
    before.innerHTML = ''; after.innerHTML = '';
    // BEFORE: every pair of nodes (9C2 = 36 edges) — the chaos picture.
    for (let i = 0; i < ROLES.length; i++) {
      for (let j = i + 1; j < ROLES.length; j++) {
        const a = nodeCenter(ROLES[i]), b = nodeCenter(ROLES[j]);
        if (!a || !b) continue;
        const ea = edgePoint(ROLES[i], b.x, b.y);
        const eb = edgePoint(ROLES[j], a.x, a.y);
        const path = svgNS('path', {
          class: 'vc-edge', 'data-vc-from': ROLES[i], 'data-vc-to': ROLES[j],
          d: 'M ' + ea.x + ' ' + ea.y + ' L ' + eb.x + ' ' + eb.y,
          'stroke-opacity': '0.55',
        });
        before.appendChild(path);
      }
    }
    // AFTER: each node → hub at (400, 270). Endpoint exits at rect perimeter.
    const hub = { x: 400, y: 270 }, hubR = 44;
    ROLES.forEach(role => {
      const ep = edgePoint(role, hub.x, hub.y);
      if (!ep) return;
      // Stop the edge at the hub circle perimeter, not its centre.
      const dx = hub.x - ep.x, dy = hub.y - ep.y;
      const dist = Math.hypot(dx, dy);
      const hx = hub.x - (dx / dist) * hubR;
      const hy = hub.y - (dy / dist) * hubR;
      const path = svgNS('path', {
        class: 'vc-edge', 'data-vc-from': role, 'data-vc-to': 'hub',
        d: 'M ' + ep.x + ' ' + ep.y + ' L ' + hx + ' ' + hy,
      });
      after.appendChild(path);
    });
  }
  buildEdges();

  let mode = 'before';
  function setMode(m) {
    mode = m;
    document.querySelectorAll('[data-vc-mode]').forEach(b => b.setAttribute('aria-selected', b.dataset.vcMode === m ? 'true' : 'false'));
    const before = document.getElementById('vc-edges-before');
    const after  = document.getElementById('vc-edges-after');
    if (m === 'before') {
      before.removeAttribute('data-hidden');
      after.setAttribute('data-hidden', 'true');
    } else {
      before.setAttribute('data-hidden', 'true');
      after.removeAttribute('data-hidden');
    }
    document.getElementById('vc-hub').setAttribute('data-mode', m);
  }
  document.querySelectorAll('[data-vc-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.vcMode)));

  function showRole(role) {
    document.querySelectorAll('.vc-node').forEach(n => n.setAttribute('data-active', n.dataset.vcRole === role ? 'true' : 'false'));
    document.querySelectorAll('.vc-edge').forEach(e => {
      const active = e.dataset.vcFrom === role || e.dataset.vcTo === role;
      e.setAttribute('data-active', active ? 'true' : 'false');
    });
    const c = CHAIN[role];
    if (!c) return;
    const detail = document.getElementById('vc-detail');
    detail.innerHTML =
      '<h4>' + c.title + '</h4>' +
      '<dl>' +
      '  <dt class="before">Before</dt><dd>' + c.before + '</dd>' +
      '  <dt class="after">With KYE™</dt><dd>' + c.after + '</dd>' +
      '</dl>';
  }
  document.querySelectorAll('.vc-node').forEach(n => {
    n.addEventListener('click', () => showRole(n.dataset.vcRole));
    n.addEventListener('keypress', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showRole(n.dataset.vcRole); } });
  });
  showRole('buyer');

  // ---------- Lifecycle stepper ----------
  const LC = {
    provision:    { primitive: 'Identity primitive',     title: 'Provision',     copy: 'Every entity (human, business, AI agent, service, model, tool, workflow) gets a stable URN from day 0. Same identity surface across humans and machines.' },
    register:     { primitive: 'Capability primitive',   title: 'Register',      copy: 'Capabilities, payloads, taxonomies, profiles all register with canonical schemas. The graph knows what exists before delegation can attach to it.' },
    delegate:     { primitive: 'Authority primitive',    title: 'Delegate',      copy: 'Authority is granted as a signed, attenuable, time-boxed object. Scope only narrows; never broadens. Every grant is on the chain.' },
    act:          { primitive: 'Decision primitive',     title: 'Act',           copy: 'Every action goes through POST /v1/runtime/authorize. Bound to the delegation chain plus a signed Decision Map™ plus an Evidence Pack™.' },
    change:       { primitive: 'State primitive',        title: 'Change',        copy: 'Scope changes, key rotations, profile updates flow through the state vector and the audit chain. Every delta is captured before the next decision.' },
    compromise:   { primitive: 'Cascade primitive',      title: 'Compromise',    copy: 'When a credential is compromised, the cascade signal propagates through the trust graph in milliseconds. Downstream grants invalidate before the next call.' },
    recover:      { primitive: 'Recovery primitive',     title: 'Recover',       copy: 'Recovery is a contract not a black box. Signed request → signed decision → signed proof artefact → time-boxed break-glass grant → expiry signal.' },
    decommission: { primitive: 'Lifecycle primitive',    title: 'Decommission',  copy: 'Tombstone state. Downstream grants invalidated. Evidence retained. The graph still answers questions about the entity after it has stopped acting.' },
  };
  document.querySelectorAll('[data-lc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.lc;
      document.querySelectorAll('.lc-step').forEach(s => s.setAttribute('aria-selected', s.dataset.lc === id ? 'true' : 'false'));
      const d = LC[id];
      if (!d) return;
      document.getElementById('lc-prim').textContent = d.primitive;
      document.getElementById('lc-h3').textContent   = d.title;
      document.getElementById('lc-p').textContent    = d.copy;
    });
  });
})();
