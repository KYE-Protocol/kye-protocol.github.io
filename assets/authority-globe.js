// authority-globe.js — Chain of Authority™ Global View renderer.
// Externalized per the no-inline-script CSP gate (script-src 'self').
// Driven by the canonical example corpus (public/examples/authority-path-discovery.json
// projection — see the page's gv-note). prefers-reduced-motion respected.
(function () {
  "use strict";
  var canvas = document.getElementById("gv");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Covered jurisdictions (lat, lon) — the real §55 coverage set, not random cities.
  var J = [
    { id: "uk",  name: "UK · SM&CR",        lat: 51.5,  lon: -0.12 },
    { id: "eu",  name: "EU · AI Act",       lat: 50.85, lon: 4.35 },
    { id: "us",  name: "US · NIST AI RMF",  lat: 38.9,  lon: -77.04 },
    { id: "sg",  name: "SG · MAS",          lat: 1.35,  lon: 103.82 },
    { id: "au",  name: "AU · APRA",         lat: -33.87, lon: 151.21 },
    { id: "nz",  name: "NZ · Privacy Act",  lat: -41.29, lon: 174.78 },
    { id: "ca",  name: "CA · PIPEDA",       lat: 45.42, lon: -75.7 },
    { id: "ch",  name: "CH · FINMA",        lat: 47.37, lon: 8.54 }
  ];
  // The canonical five-hop chain (public/examples/authority-path-discovery.json),
  // projected as jurisdiction-to-jurisdiction handoffs.
  var CHAIN = [
    { from: "uk", to: "eu", label: "principal kye:org:acme_ltd",                       color: "#7b5cff" },
    { from: "eu", to: "us", label: "delegation finance_team_to_agent",                 color: "#7b5cff" },
    { from: "us", to: "sg", label: "actor kye:agent:finance_agent_001",                color: "#22d3ee" },
    { from: "sg", to: "au", label: "capability payment.prepare",                       color: "#22d3ee" },
    { from: "au", to: "ca", label: "grant payment_prepare_001 · evidenced",            color: "#34d399" }
  ];

  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  function resize() {
    var r = canvas.getBoundingClientRect();
    canvas.width = r.width * DPR; canvas.height = r.height * DPR;
  }
  resize(); window.addEventListener("resize", resize);

  function project(lat, lon, rot, R, cx, cy) {
    var la = lat * Math.PI / 180, lo = (lon + rot) * Math.PI / 180;
    var x = Math.cos(la) * Math.sin(lo), y = Math.sin(la), z = Math.cos(la) * Math.cos(lo);
    return { x: cx + R * x, y: cy - R * y, z: z };
  }

  function draw(t) {
    var w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2 + h * 0.04;
    var R = Math.min(w, h) * 0.40;
    var rot = reduced ? 20 : (t * 0.0045) % 360;
    ctx.clearRect(0, 0, w, h);

    // sphere
    var g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, "rgba(99,102,241,0.32)"); g.addColorStop(1, "rgba(15,17,45,0.92)");
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "rgba(140,150,255,0.35)"; ctx.lineWidth = DPR; ctx.stroke();

    // graticule
    ctx.lineWidth = DPR * 0.6;
    for (var la = -60; la <= 60; la += 30) {
      ctx.beginPath();
      for (var lo = -180; lo <= 180; lo += 4) {
        var p = project(la, lo, rot, R, cx, cy);
        if (p.z < 0) { ctx.moveTo(p.x, p.y); continue; }
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = "rgba(120,130,230,0.16)"; ctx.stroke();
    }
    for (var lo2 = -180; lo2 < 180; lo2 += 30) {
      ctx.beginPath();
      for (var la2 = -85; la2 <= 85; la2 += 4) {
        var p2 = project(la2, lo2, rot, R, cx, cy);
        if (p2.z < 0) { ctx.moveTo(p2.x, p2.y); continue; }
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.strokeStyle = "rgba(120,130,230,0.12)"; ctx.stroke();
    }

    // jurisdictions
    var pos = {};
    J.forEach(function (j) {
      var p = project(j.lat, j.lon, rot, R, cx, cy);
      pos[j.id] = p;
      if (p.z < 0) return;
      ctx.beginPath(); ctx.arc(p.x, p.y, DPR * 3.2, 0, 7);
      ctx.fillStyle = "rgba(230,233,255,0.95)"; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, DPR * 7, 0, 7);
      ctx.strokeStyle = "rgba(123,92,255,0.5)"; ctx.lineWidth = DPR; ctx.stroke();
      ctx.font = (DPR * 10) + "px system-ui, sans-serif";
      ctx.fillStyle = "rgba(205,211,255,0.85)";
      ctx.fillText(j.name, p.x + DPR * 10, p.y + DPR * 3);
    });

    // arcs along the chain, with a travelling pulse
    var phase = reduced ? 0.5 : (t * 0.00022) % 1;
    CHAIN.forEach(function (c, i) {
      var a = pos[c.from], b = pos[c.to];
      if (!a || !b || (a.z < 0 && b.z < 0)) return;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - R * 0.32;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.strokeStyle = c.color + "55"; ctx.lineWidth = DPR * 1.4; ctx.stroke();
      var k = Math.max(0, Math.min(1, phase * CHAIN.length - i));
      if (k > 0 && k < 1) {
        var qx = (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * mx + k * k * b.x;
        var qy = (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * my + k * k * b.y;
        ctx.beginPath(); ctx.arc(qx, qy, DPR * 4, 0, 7);
        ctx.fillStyle = c.color; ctx.fill();
      }
    });

    if (!reduced) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // ticker chips (the chain hops, cycling)
  var ticker = document.getElementById("gv-ticker");
  if (ticker) {
    CHAIN.forEach(function (c) {
      var el = document.createElement("span");
      el.className = "gv-chip"; el.textContent = c.label;
      ticker.appendChild(el);
    });
  }
})();
