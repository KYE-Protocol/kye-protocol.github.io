/* Lifecycle simulator. */
import { LIFECYCLE_TRANSITIONS } from "../data/lifecycle.js?v=1781900000";

// Demo status + signal + cascade tables for the simulator UI only.
// The production status-derivation rule, signal-emission map, and
// cascade-trigger predicate are part of the patent track and are not
// disclosed in this repository.
const STATUS_FOR = {
  active: "active", suspended: "suspended", revoked: "revoked",
};
const SIGNAL_FOR = {
  suspended: "entity.suspended", revoked: "entity.revoked",
};
const CASCADE_TRIGGERS = new Set(["revoked"]);

export function initLifecycleSim() {
  const stateEl = document.getElementById("lc-state");
  const statusEl = document.getElementById("lc-status");
  const transitionsEl = document.getElementById("lc-transitions");
  const cascadeEl = document.getElementById("lc-cascade-list");
  const logEl = document.getElementById("lc-log");
  const resetBtn = document.getElementById("lc-reset");
  if (!stateEl) return;

  let current = "active";

  function render() {
    stateEl.textContent = current;
    statusEl.textContent = "status: " + STATUS_FOR[current];
    const next = LIFECYCLE_TRANSITIONS[current] || [];
    transitionsEl.innerHTML = "";
    if (current === "tombstoned" || next.length === 0) {
      const note = document.createElement("p");
      note.style.cssText = "color:var(--text-dim);font-size:13px";
      note.textContent = "no transitions from " + current;
      transitionsEl.appendChild(note);
      return;
    }
    next.forEach((to) => {
      const b = document.createElement("button");
      b.className = "lc-btn";
      b.textContent = "→ " + to;
      b.addEventListener("click", () => transition(to));
      transitionsEl.appendChild(b);
    });
  }
  function appendLog(line) {
    const li = document.createElement("li");
    li.textContent = `${new Date().toLocaleTimeString()} ${line}`;
    logEl.prepend(li);
  }
  function transition(to) {
    const sig = SIGNAL_FOR[to];
    appendLog(`entity.lifecycle.${current} → ${to}`);
    if (sig) appendLog(`signal.publish ${sig}`);
    cascadeEl.innerHTML = "";
    if (CASCADE_TRIGGERS.has(to)) {
      [
        "2 active delegations → suspended",
        "1 payment authority → revoked",
        "3 access rights → revoked",
      ].forEach((c) => {
        const li = document.createElement("li");
        li.textContent = "↳ " + c;
        cascadeEl.appendChild(li);
        appendLog("cascade " + c);
      });
    }
    current = to;
    render();
  }
  resetBtn?.addEventListener("click", () => {
    current = "active";
    cascadeEl.innerHTML = "";
    logEl.innerHTML = "";
    render();
  });
  render();
}
