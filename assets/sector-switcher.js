// sector-switcher.js — drives the interactive sector switcher
// pulls catalog from /data/sector-switcher/catalog.json (built from the State Library™)

const RESOURCES = {
  banking:        ['Core Banking', 'Card Network', 'AML Engine', 'Loan Origination', 'Sanctions Screening'],
  payments:       ['PSP Acquirer', 'Issuer Bank', '3DS Server', 'Settlement Engine', 'Dispute Queue'],
  insurance:      ['Policy System', 'Claims Engine', 'Reinsurer API', 'Broker Portal', 'Actuarial Model'],
  healthcare:     ['EHR System', 'Lab System', 'Pharmacy Network', 'Patient Portal', 'Insurance Clearinghouse'],
  pharma:         ['Drug Batch Ledger', 'Wholesaler', 'Dispensary', 'PV Database', 'Regulatory Filing'],
  logistics:      ['Cargo Manifest', 'Vessel Tracking', 'Customs Broker', 'Bill of Lading', 'Port Terminal'],
  energy:         ['SMETS2 Meter', 'Grid Balancing', 'Trading Desk', 'Settlement Hub', 'REMIT Reporter'],
  regtech:        ['STR Filing', 'DSAR Portal', 'DORA Registry', 'Incident Tracker', 'Sanctions List'],
  ai_governance:  ['Inference Endpoint', 'Eval Harness', 'Model Registry', 'Prompt Audit', 'Risk File'],
};

let CAT = null;
let activeSector = 'banking';
let activeMachine = 0;
let pulseIndex = 0;
let pulseTimer = null;

function parseHashRoute() {
  const h = (location.hash || '').replace(/^#/, '');
  if (!h) return null;
  const [sec, machine] = h.split('/');
  return { sector: sec || null, machine: machine || null };
}

async function load() {
  const res = await fetch('../data/sector-switcher/catalog.json');
  CAT = await res.json();
  const route = parseHashRoute();
  if (route?.sector && CAT.sectors[route.sector]) {
    activeSector = route.sector;
  }
  renderChips();
  selectSector(activeSector);
  if (route?.machine) {
    const sec = CAT.sectors[activeSector];
    const idx = sec.entries.findIndex(e =>
      e.title.toLowerCase().includes(route.machine.toLowerCase()) ||
      e.library_id.toLowerCase().includes(route.machine.toLowerCase()));
    if (idx >= 0) selectMachine(idx);
  }
  window.addEventListener('hashchange', () => {
    const r = parseHashRoute();
    if (r?.sector && CAT.sectors[r.sector] && r.sector !== activeSector) {
      selectSector(r.sector);
    }
  });
}

function renderChips() {
  const nav = document.querySelector('.ss-chips');
  nav.innerHTML = '';
  for (const [key, sec] of Object.entries(CAT.sectors)) {
    const b = document.createElement('button');
    b.className = 'ss-chip';
    b.type = 'button';
    b.setAttribute('aria-pressed', String(key === activeSector));
    b.dataset.sector = key;
    b.innerHTML = `${sec.label}<small>${sec.entries.length} machine${sec.entries.length === 1 ? '' : 's'}</small>`;
    b.addEventListener('click', () => selectSector(key));
    nav.appendChild(b);
  }
}

function selectSector(key) {
  if (!CAT.sectors[key]) return;
  activeSector = key;
  activeMachine = 0;
  document.querySelectorAll('.ss-chip').forEach(c =>
    c.setAttribute('aria-pressed', String(c.dataset.sector === key)));
  const sec = CAT.sectors[key];
  document.getElementById('ss-sector-title').textContent = sec.label;
  document.getElementById('ss-sector-tag').textContent = sec.tagline;
  document.getElementById('ss-c-entries').textContent = sec.entries.length;
  document.getElementById('ss-gh-link').href =
    `https://github.com/KYE-Protocol/app/tree/main/private/specs/state-library/${key}`;
  renderResources(key);
  renderMachinePicker(sec);
  selectMachine(0);
}

function renderResources(key) {
  const el = document.getElementById('ss-resources');
  const items = RESOURCES[key] || [];
  el.innerHTML = items.map(r => `&middot; ${r}`).join('<br>');
}

function renderMachinePicker(sec) {
  const pick = document.querySelector('.ss-machine-pick');
  pick.innerHTML = '';
  sec.entries.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.title;
    b.setAttribute('aria-pressed', String(i === activeMachine));
    b.addEventListener('click', () => selectMachine(i));
    pick.appendChild(b);
  });
}

function selectMachine(i) {
  activeMachine = i;
  document.querySelectorAll('.ss-machine-pick button').forEach((b, idx) =>
    b.setAttribute('aria-pressed', String(idx === i)));
  const sec = CAT.sectors[activeSector];
  const m = sec.entries[i];
  renderStates(m);
  document.getElementById('ss-c-states').textContent = m.states.length;
  document.getElementById('ss-c-trans').textContent = m.transitions.length;
  renderJSON(m);
  startPulse(m);
}

function renderStates(m) {
  const wrap = document.getElementById('ss-states');
  wrap.innerHTML = '';
  m.states.forEach((s, i) => {
    if (i > 0) {
      const arr = document.createElement('span');
      arr.className = 'ss-arrow';
      arr.textContent = '→';
      wrap.appendChild(arr);
    }
    const el = document.createElement('span');
    el.className = `ss-state kind-${s.kind || 'transient'}`;
    el.dataset.idx = String(i);
    el.textContent = s.name;
    wrap.appendChild(el);
  });
}

function startPulse(m) {
  clearInterval(pulseTimer);
  pulseIndex = 0;
  const tick = () => {
    document.querySelectorAll('.ss-state').forEach((el, i) =>
      el.classList.toggle('is-active', i === pulseIndex));
    pulseIndex = (pulseIndex + 1) % Math.max(1, m.states.length);
  };
  tick();
  pulseTimer = setInterval(tick, 1100);
}

function renderJSON(m) {
  const sample = {
    schema_version: 'kye.entity.state_event.v1',
    event_id: `kye:state-event:${activeSector}.${m.title.toLowerCase().replace(/\s+/g, '_')}.demo`,
    library_id: m.library_id,
    entity_id: `kye:res:demo.${activeSector}.${m.title.toLowerCase().replace(/\s+/g, '_')}.42`,
    from_state: m.states[0]?.name,
    to_state:   m.states[1]?.name || m.states[0]?.name,
    transition_id: `${m.states[0]?.name || 'init'}__to__${m.states[1]?.name || 'init'}`,
    emitted_at: new Date().toISOString(),
    signature: { alg: 'ed25519', kid: `kye:key:tenant:demo.${activeSector}.v1`, value_b64: '…' },
  };
  document.getElementById('ss-json').textContent = JSON.stringify(sample, null, 2);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', load);
} else {
  load();
}
