// Computes data for the verification figure (Fig. 4) from el-core.js. Usage: node paper/make_fig_data.js > paper/fig_data.json
'use strict';
const C = require('../assets/el-core.js');
const out = {};
// (a) events vs log step size
out.step = []; for (let d = 0; d <= 2.0001; d += 0.01) { const S = new C.Sensor(1, 1, { thrOn: 0.2, thrOff: 0.2 }), ev = new C.Events(); S.step(new Float32Array([0]), 0, 0, ev); S.step(new Float32Array([d]), 0, 1e-3, ev); out.step.push([d, ev.n]); }
// (b) flicker frequency estimation error
out.freq = []; for (const f of [10, 20, 50, 100, 200, 500, 1000, 2000]) { const S = new C.Sensor(4, 4, { thrOn: 0.2, thrOff: 0.2, sigma: 0.03, shot: 0.5 }), ev = new C.Events(), L = new Float32Array(16), fps = Math.max(20000, f * 40), T = Math.max(0.05, 12 / f); for (let k = 0; k <= T * fps; k++) { const t = k / fps; L.fill(Math.log(Math.sin(2 * Math.PI * f * t) > 0 ? 500 : 20)); S.step(L, (k - 1) / fps, t, ev); } const m = C.frequencyMap(ev, 4, 4, 0, T); const v = [...m].filter(x => x > 0).sort((a, b) => a - b); out.freq.push([f, v.length ? v[v.length >> 1] : 0]); }
// (c) contrast maximisation landscape
{ const W = 64, H = 64, vx = 60, vy = -25, r = C.rng(3), blobs = []; for (let k = 0; k < 60; k++) blobs.push([r() * 200, r() * 200, 2 + r() * 3]);
  const S = new C.Sensor(W, H, { thrOn: 0.2, thrOff: 0.2 }), ev = new C.Events(), L = new Float32Array(W * H);
  for (let k = 0; k <= 150; k++) { const t = k / 1000; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 60; const u = x - vx * t + 100, w = y - vy * t + 100; for (const b of blobs) if ((u - b[0]) ** 2 + (w - b[1]) ** 2 < b[2] ** 2) { v = 220; break; } L[y * W + x] = Math.log(v); } S.step(L, (k - 1) / 1000, t, ev); }
  const R = 150, n = 61, g = []; const img = new Float32Array(W * H); for (let j = 0; j < n; j++) { const row = []; for (let i = 0; i < n; i++) row.push(C.iwe(ev, W, H, 0, ev.n, -R + 2 * R * i / (n - 1), -R + 2 * R * j / (n - 1), 0, img).variance); g.push(row); }
  const best = C.cmaxSolve(ev, W, H, 0, ev.n, 0, R, 21); out.cmax = { grid: g, R, truth: [vx, vy], est: [best.vx, best.vy], events: ev.n }; }
// (d) background-activity filter trade-off at three noise levels
out.trade = {}; for (const shot of [0.5, 2, 8]) { const W = 96, H = 72, S = new C.Sensor(W, H, { thrOn: 0.2, thrOff: 0.2, shot, seed: 5 }), ev = new C.Events(), L = new Float32Array(W * H);
  for (let k = 0; k <= 300; k++) { const t = k / 300; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 30; if (Math.abs(x - 10 - 70 * t) < 4) v = 200; if (Math.hypot(x - 50 - 20 * Math.cos(6 * t), y - 36 - 20 * Math.sin(6 * t)) < 6) v = 220; L[y * W + x] = Math.log(v); } S.step(L, (k - 1) / 300, t, ev); }
  out.trade[shot] = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].map(dt => { const s = C.scoreMask(ev, C.baFilter(ev, W, H, dt / 1000)); return [dt, s.noiseRemoved, s.signalKept]; }); }
process.stdout.write(JSON.stringify(out));
