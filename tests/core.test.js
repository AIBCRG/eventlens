// Verification tests for el-core.js. Run: node --test tests/
// Each test compares the engine with an analytic expectation.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../assets/el-core.js');

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} ± ${tol}`);
const fill = (N, v) => new Float32Array(N).fill(v);

test('log step of size Δ emits floor(Δ/θ) events at interpolated times', () => {
  const S = new C.Sensor(1, 1, { thrOn: 0.2, thrOff: 0.2 }), ev = new C.Events();
  S.step(fill(1, 0), 0, 0, ev);                     // initialise reference
  S.step(fill(1, 0.65), 0, 1e-3, ev);               // +0.65 log units over 1 ms
  assert.equal(ev.n, 3);
  for (let k = 1; k <= 3; k++) near(ev.t[k - 1], 1e-3 * (0.2 * k) / 0.65, 1e-9, `crossing ${k}`); // float32 thresholds
  assert.deepEqual([...ev.p.slice(0, 3)], [1, 1, 1]);
  S.step(fill(1, 0.0), 1e-3, 2e-3, ev);             // back down: ref is 0.6, drop 0.6 → 3 OFF
  assert.equal(ev.n, 6);
  assert.deepEqual([...ev.p.slice(3, 6)], [0, 0, 0]);
});

test('linear log ramp: event count and constant inter-event interval', () => {
  const slope = 5, th = 0.25, T = 1, fps = 30, S = new C.Sensor(1, 1, { thrOn: th, thrOff: th }), ev = new C.Events();
  for (let k = 0; k <= T * fps; k++) S.step(fill(1, slope * k / fps), (k - 1) / fps, k / fps, ev);
  assert.equal(ev.n, Math.floor(slope * T / th + 1e-9));
  for (let i = 1; i < ev.n; i++) near(ev.t[i] - ev.t[i - 1], th / slope, 1e-6, 'interval'); // float32 thresholds
});

test('contrast invariance: same relative change gives the same events at any brightness', () => {
  const run = base => { const S = new C.Sensor(1, 1, { thrOn: 0.2, thrOff: 0.2 }), ev = new C.Events(); S.step(fill(1, Math.log(base)), 0, 0, ev); S.step(fill(1, Math.log(base * 1.8)), 0, 0.01, ev); return [...ev.t.slice(0, ev.n)]; };
  const dim = run(2), bright = run(20000);
  assert.equal(dim.length, Math.floor(Math.log(1.8) / 0.2));
  assert.deepEqual(dim.map(v => v.toFixed(12)), bright.map(v => v.toFixed(12)));
});

test('refractory period enforces a minimum interval per pixel', () => {
  const S = new C.Sensor(1, 1, { thrOn: 0.05, thrOff: 0.05, refr: 2e-3 }), ev = new C.Events();
  for (let k = 0; k <= 100; k++) S.step(fill(1, 0.1 * k), (k - 1) * 1e-3, k * 1e-3, ev);
  assert.ok(ev.n > 10);
  for (let i = 1; i < ev.n; i++) assert.ok(ev.t[i] - ev.t[i - 1] >= 2e-3 - 1e-12);
});

test('threshold mismatch has the requested mean and spread', () => {
  const S = new C.Sensor(200, 200, { thrOn: 0.3, sigma: 0.04 });
  let s = 0, s2 = 0; for (const v of S.tOn) { s += v; s2 += v * v; } const n = S.tOn.length, m = s / n;
  near(m, 0.3, 0.002, 'mean'); near(Math.sqrt(s2 / n - m * m), 0.04, 0.002, 'sigma');
});

test('shot noise rate matches rate × pixels × time', () => {
  const W = 100, H = 100, S = new C.Sensor(W, H, { shot: 2 }), ev = new C.Events(), L = fill(W * H, 1);
  for (let k = 0; k <= 100; k++) S.step(L, (k - 1) / 100, k / 100, ev);
  const expected = 2 * W * H * 1; near(ev.n, expected, expected * 0.03, 'shot noise count');
  assert.ok([...ev.l.slice(0, ev.n)].every(v => v === 2));
});

test('events are time-sorted', () => {
  const W = 32, H = 32, S = new C.Sensor(W, H, { thrOn: 0.1, thrOff: 0.1, shot: 5 }), ev = new C.Events(), L = new Float32Array(W * H);
  for (let k = 0; k <= 60; k++) { for (let i = 0; i < L.length; i++) L[i] = Math.sin(i * 0.3 + k * 0.2); S.step(L, (k - 1) / 60, k / 60, ev); }
  for (let i = 1; i < ev.n; i++) assert.ok(ev.t[i] >= ev.t[i - 1]);
});

/* helper: moving vertical bar scene */
function barScene(W, H, v, T, fps, P) {
  const S = new C.Sensor(W, H, P), ev = new C.Events(), L = new Float32Array(W * H);
  for (let k = 0; k <= T * fps; k++) { const t = k / fps, xc = 10 + v * t; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L[y * W + x] = Math.log(Math.abs(x - xc) < 4 ? 200 : 20); S.step(L, (k - 1) / fps, t, ev); }
  return ev;
}

test('background-activity + hot-pixel filters remove labelled noise and keep signal', () => {
  const W = 64, H = 48, ev = barScene(W, H, 40, 1, 200, { thrOn: 0.2, thrOff: 0.2, shot: 1.5 });
  C.addHotPixels(ev, W, H, 6, 300, 0, 1); ev.sort();
  const m = C.andMasks(C.baFilter(ev, W, H, 5e-3), C.hotPixelFilter(ev, W, H, 8));
  const s = C.scoreMask(ev, m);
  assert.ok(s.noiseRemoved > 0.9, `noise removed ${s.noiseRemoved}`);
  assert.ok(s.signalKept > 0.85, `signal kept ${s.signalKept}`);
});

test('contrast maximisation recovers a known optical flow', () => {
  const W = 64, H = 64, vx = 60, vy = -25, r = C.rng(3), tex = new Float32Array(256 * 256);
  for (let i = 0; i < tex.length; i++) tex[i] = r();
  // smooth random texture
  const S = new C.Sensor(W, H, { thrOn: 0.15, thrOff: 0.15 }), ev = new C.Events(), L = new Float32Array(W * H);
  const sample = (u, v) => { const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, g = (a, b) => tex[((b & 255) << 8) | (a & 255)]; return g(x0, y0) * (1 - fx) * (1 - fy) + g(x0 + 1, y0) * fx * (1 - fy) + g(x0, y0 + 1) * (1 - fx) * fy + g(x0 + 1, y0 + 1) * fx * fy; };
  const blob = (u, v) => { let s = 0; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s += sample(u / 3 + a / 3, v / 3 + b / 3); return s / 9; };
  for (let k = 0; k <= 60; k++) { const t = k / 600; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L[y * W + x] = Math.log(10 + 200 * blob(x - vx * t + 100, y - vy * t + 100)); S.step(L, (k - 1) / 600, t, ev); }
  const best = C.cmaxSolve(ev, W, H, 0, ev.n, 0.05, 120, 25);
  near(best.vx, vx, 0.08 * Math.abs(vx), 'vx'); near(best.vy, vy, 0.12 * Math.abs(vy) + 2, 'vy');
});

test('frequency map recovers a flickering LED frequency', () => {
  const W = 8, H = 8, f = 120, S = new C.Sensor(W, H, { thrOn: 0.2, thrOff: 0.2 }), ev = new C.Events(), L = new Float32Array(W * H), fps = 20000;
  for (let k = 0; k <= 0.2 * fps; k++) { const t = k / fps, on = Math.sin(2 * Math.PI * f * t) > 0; L.fill(Math.log(on ? 500 : 20)); S.step(L, (k - 1) / fps, t, ev); }
  const fm = C.frequencyMap(ev, W, H, 0, 0.2);
  for (const v of fm) near(v, f, f * 0.02, 'frequency');
});

test('Manchester-coded message survives the sensor and decodes', () => {
  const msg = 'EV', bits = [1, 0, 1, 0, ...C.textToBits(msg)], half = C.manchester(bits), T = 2e-3, fps = 50000;
  const W = 6, H = 6, S = new C.Sensor(W, H, { thrOn: 0.2, thrOff: 0.2, shot: 20 }), ev = new C.Events(), L = new Float32Array(W * H);
  const total = half.length * T / 2;
  for (let k = 0; k <= total * fps; k++) { const t = k / fps, h = Math.min(half.length - 1, Math.floor(t / (T / 2))); L.fill(Math.log(half[h] ? 400 : 30)); S.step(L, (k - 1) / fps, t, ev); }
  const dec = C.decodeManchester(ev, { x0: 0, y0: 0, x1: W - 1, y1: H - 1 }, 0, T, bits.length);
  assert.equal(C.bitsToText(dec.bits.slice(4)), msg);
});

test('representations: voxel grid conserves signed polarity; time surface in [0,1]', () => {
  const W = 40, H = 30, ev = barScene(W, H, 30, 0.5, 120, { thrOn: 0.2, thrOff: 0.2 });
  const vg = C.voxelGrid(ev, W, H, 0, 0.5, 5); let sv = 0; for (const v of vg) sv += v;
  let sp = 0; const a = ev.lb(0), b = ev.lb(0.5); for (let i = a; i < b; i++) sp += ev.p[i] ? 1 : -1;
  near(sv, sp, 1e-3, 'voxel sum');
  const ts = C.timeSurface(ev, W, H, 0, 0.5, 0.05); assert.ok([...ts].every(v => v >= 0 && v <= 1));
  const cnt = C.countImage(ev, W, H, 0, 0.5); let sc = 0; for (const v of cnt) sc += v; assert.equal(sc, b - a);
});

test('exporters: npy header alignment, zip CRC, DAT bit layout round-trip', () => {
  const ev = new C.Events(); ev.push(5, 7, 0.001234, 1); ev.push(1279, 719, 2.5, 0);
  const n = C.npy(new Uint16Array([1, 2, 3]), '<u2'); assert.equal(n[0], 0x93); const hl = n[8] | (n[9] << 8); assert.equal((10 + hl) % 64, 0);
  const z = C.zip([{ name: 'a.txt', data: new TextEncoder().encode('hello') }]); assert.equal(new DataView(z.buffer).getUint32(14, true), C.crc32(new TextEncoder().encode('hello')));
  const d = C.toDAT(ev, 1280, 720); let i = 0; while (d[i] === 0x25) { while (d[i] !== 10) i++; i++; } i += 2;
  const dv = new DataView(d.buffer, i); assert.equal(dv.getUint32(0, true), 1234);
  const w = dv.getUint32(12, true); assert.equal(w & 0x3FFF, 1279); assert.equal((w >>> 14) & 0x3FFF, 719); assert.equal(w >>> 28, 0);
});

test('regression: up-step then down-step gives equal ON and OFF counts (float32 rounding)', () => {
  for (const base of [7, 50, 333, 5000]) {
    const S = new C.Sensor(1, 1, { thrOn: 0.2, thrOff: 0.2 }), ev = new C.Events(), L = new Float32Array(1), f = v => { L[0] = Math.log(v + 1); };
    f(base); S.step(L, 0, 0, ev);
    for (let k = 1; k <= 400; k++) { f(k < 120 ? base : k < 280 ? 2 * base : base); S.step(L, (k - 1) / 400, k / 400, ev); }
    // gradual transitions spread over several samples (as in Pixel Lab)
    for (let k = 401; k <= 800; k++) { const u = k - 400, r = u < 120 ? 0 : u < 130 ? (u - 120) / 10 : u < 280 ? 1 : u < 290 ? 1 - (u - 280) / 10 : 0; f(base * (1 + r)); S.step(L, (k - 1) / 400, k / 400, ev); }
    let on = 0; for (let i = 0; i < ev.n; i++) on += ev.p[i];
    assert.equal(on, ev.n - on, `base ${base}`);
  }
});
