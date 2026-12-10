/*!
 * el-core.js — EventLens Lab core engine, v1.0.0
 * Browser-native event-camera simulation and processing primitives.
 * Works as a <script> (global ELcore) and as a CommonJS module (Node).
 * MIT licence.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ELcore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const VERSION = '1.0.0';

/* ===================== random numbers ===================== */
/** Seeded PRNG (mulberry32), returns uniform [0,1). */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
function poisson(r, l) { if (l <= 0) return 0; if (l > 40) return Math.max(0, Math.round(l + Math.sqrt(l) * gauss(r))); const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; }

/* ===================== event store ===================== */
/** Growable struct-of-arrays event buffer. t in seconds (Float64), p: 1=ON 0=OFF, l: label (1 signal, 2 shot noise, 3 hot pixel, 4 leak, 0 unknown). */
class Events {
  constructor(cap = 1 << 16) { this.n = 0; this.cap = cap; this.x = new Uint16Array(cap); this.y = new Uint16Array(cap); this.t = new Float64Array(cap); this.p = new Uint8Array(cap); this.l = new Uint8Array(cap); }
  grow() { const c = this.cap * 2, g = (A, o) => { const a = new A(c); a.set(o); return a; }; this.x = g(Uint16Array, this.x); this.y = g(Uint16Array, this.y); this.t = g(Float64Array, this.t); this.p = g(Uint8Array, this.p); this.l = g(Uint8Array, this.l); this.cap = c; }
  push(x, y, t, p, l = 1) { if (this.n >= this.cap) this.grow(); const i = this.n++; this.x[i] = x; this.y[i] = y; this.t[i] = t; this.p[i] = p; this.l[i] = l; }
  clear() { this.n = 0; }
  /** first index with t >= v (events must be time-sorted) */
  lb(v) { let lo = 0, hi = this.n; const t = this.t; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < v) lo = m + 1; else hi = m; } return lo; }
  /** discard events older than tmin (for rolling live buffers) */
  dropBefore(tmin) { const k = this.lb(tmin); if (!k) return; for (const a of [this.x, this.y, this.t, this.p, this.l]) a.copyWithin(0, k, this.n); this.n -= k; }
  /** stable time sort (use after merging unsorted sources) */
  sort() { const n = this.n, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; const t = this.t; idx.sort((a, b) => t[a] - t[b] || a - b); for (const k of ['x', 'y', 't', 'p', 'l']) { const s = this[k].slice(0, n); for (let i = 0; i < n; i++) this[k][i] = s[idx[i]]; } }
  /** new Events containing only entries where mask[i] is truthy */
  filter(mask) { const o = new Events(Math.max(16, this.n)); for (let i = 0; i < this.n; i++) if (mask[i]) o.push(this.x[i], this.y[i], this.t[i], this.p[i], this.l[i]); return o; }
}

/* ===================== DVS pixel model ===================== */
/** Sensor presets: rough starting points, not calibrated to datasheets. refr in seconds, shot/leak in Hz per pixel. */
const PRESETS = [
  { id: 'evk4', name: 'EVK4-like', sub: 'IMX636 class', p: { thrOn: 0.22, thrOff: 0.22, sigma: 0.03, refr: 0.0001, shot: 0.1, leak: 0.1 } },
  { id: 'davis', name: 'DAVIS346-like', sub: 'older, noisier', p: { thrOn: 0.3, thrOff: 0.3, sigma: 0.05, refr: 0.001, shot: 0.5, leak: 0.2 } },
  { id: 'ideal', name: 'Ideal sensor', sub: 'no noise', p: { thrOn: 0.2, thrOff: 0.2, sigma: 0, refr: 0, shot: 0, leak: 0 } },
  { id: 'dark', name: 'Low light', sub: 'noisy, sluggish', p: { thrOn: 0.3, thrOff: 0.3, sigma: 0.06, refr: 0.0005, shot: 3, leak: 1 } }
];
/**
 * Frame-driven DVS model. Between consecutive log-intensity frames the log signal is
 * interpolated linearly; an event is emitted at each crossing of ref ± threshold,
 * timestamped where the crossing falls. Supports per-pixel threshold mismatch,
 * refractory period, shot noise (Poisson, label 2) and leak (reference drift).
 */
class Sensor {
  constructor(W, H, P = {}) { this.W = W; this.H = H; this.N = W * H; this.P = Object.assign({ thrOn: 0.2, thrOff: 0.2, sigma: 0, refr: 0, shot: 0, leak: 0, seed: 1234, maxPer: 60 }, P); this.ready = false; this._alloc(); }
  _alloc() {
    const N = this.N, P = this.P, r = rng(P.seed); this.r = rng(P.seed + 7);
    this.tOn = new Float32Array(N); this.tOff = new Float32Array(N);
    for (let i = 0; i < N; i++) { this.tOn[i] = Math.max(0.02, P.thrOn + P.sigma * gauss(r)); this.tOff[i] = Math.max(0.02, P.thrOff + P.sigma * gauss(r)); }
    this.ref = new Float32Array(N); this.prev = new Float32Array(N); this.last = new Float64Array(N).fill(-1e9);
  }
  set(P) { Object.assign(this.P, P); this._alloc(); this.ready = false; }
  reset(L) { this.ref.set(L); this.prev.set(L); this.last.fill(-1e9); this.ready = true; }
  /** Advance from time ta to tb with new log frame L (Float32Array, length W*H). Returns number of events appended to ev. */
  step(L, ta, tb, ev) {
    if (!this.ready) { this.reset(L); return 0; }
    const { W, N, P, ref, prev, last, tOn, tOff } = this, dt = tb - ta; if (dt <= 0) return 0;
    const n0 = ev.n, leak = P.leak * dt, refr = P.refr, maxPer = P.maxPer;
    const bx = [], by = [], bt = [], bp = [], bl = [];
    for (let i = 0; i < N; i++) {
      const c = L[i], p = prev[i];
      if (leak) ref[i] -= leak * tOn[i];
      const d = c - ref[i];
      if (d >= tOn[i] * 0.9999 || -d >= tOff[i] * 0.9999) { // same 1e-4 tolerance as the count below
        const on = d > 0, th = on ? tOn[i] : tOff[i]; let n = Math.floor(Math.abs(d) / th + 1e-4); // tolerance for float32 storage (1e-4 of a threshold) if (n > maxPer) n = maxPer;
        const span = c - p, x = i % W, y = (i / W) | 0;
        for (let j = 1; j <= n; j++) {
          const lvl = ref[i] + (on ? j : -j) * th; let f = span === 0 ? 1 : (lvl - p) / span; f = f < 0 ? 0 : f > 1 ? 1 : f; const te = ta + f * dt;
          if (te - last[i] >= refr) { bx.push(x); by.push(y); bt.push(te); bp.push(on ? 1 : 0); bl.push(1); last[i] = te; }
        }
        ref[i] += (on ? n : -n) * th;
      }
      prev[i] = c;
    }
    const ns = poisson(this.r, P.shot * N * dt);
    for (let s = 0; s < ns; s++) { const i = Math.floor(this.r() * N); bx.push(i % W); by.push((i / W) | 0); bt.push(ta + this.r() * dt); bp.push(this.r() < 0.5 ? 1 : 0); bl.push(2); }
    const m = bt.length; if (!m) return 0;
    const idx = new Uint32Array(m); for (let i = 0; i < m; i++) idx[i] = i; idx.sort((a, b) => bt[a] - bt[b]);
    for (let q = 0; q < m; q++) { const e = idx[q]; ev.push(bx[e], by[e], bt[e], bp[e], bl[e]); }
    return ev.n - n0;
  }
}
/** 8-bit grey → log lookup with floor eps */
function lut8(eps = 5) { const l = new Float32Array(256); for (let i = 0; i < 256; i++) l[i] = Math.log(i + eps); return l; }
/** RGBA bytes → log intensity via lut */
function grayLog(data, out, lut) { for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = lut[(data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8]; return out; }

/* ===================== noise injection ===================== */
/** Add hot pixels (label 3): count pixels firing at rate Hz between t0 and t1. Returns pixel list. */
function addHotPixels(ev, W, H, count, rate, t0, t1, seed = 99) {
  const r = rng(seed), px = [];
  for (let k = 0; k < count; k++) { const x = Math.floor(r() * W), y = Math.floor(r() * H); px.push([x, y]); let t = t0 + r() / rate; while (t < t1) { ev.push(x, y, t, r() < 0.8 ? 1 : 0, 3); t += (0.5 + r()) / rate; } }
  return px;
}

/* ===================== filters (return Uint8Array keep-masks) ===================== */
/** Refractory filter: drop events at a pixel within tr seconds of that pixel's last kept event. */
function refractoryFilter(ev, W, H, tr) { const last = new Float64Array(W * H).fill(-1e18), m = new Uint8Array(ev.n); for (let i = 0; i < ev.n; i++) { const k = ev.y[i] * W + ev.x[i]; if (ev.t[i] - last[k] >= tr) { m[i] = 1; last[k] = ev.t[i]; } } return m; }
/** Background-activity filter (nearest-neighbour support): keep an event if a neighbour (not itself) fired within dt before it. */
function baFilter(ev, W, H, dt, radius = 1) {
  const sup = new Float64Array(W * H).fill(-1e18), m = new Uint8Array(ev.n);
  for (let i = 0; i < ev.n; i++) {
    const x = ev.x[i], y = ev.y[i], t = ev.t[i], k = y * W + x;
    if (t - sup[k] <= dt) m[i] = 1;
    for (let dy = -radius; dy <= radius; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -radius; dx <= radius; dx++) { if (!dx && !dy) continue; const xx = x + dx; if (xx < 0 || xx >= W) continue; sup[yy * W + xx] = t; } }
  }
  return m;
}
/** Hot-pixel filter: drop pixels whose event count exceeds k times the mean count of active pixels. */
function hotPixelFilter(ev, W, H, k = 8) {
  const c = new Uint32Array(W * H); for (let i = 0; i < ev.n; i++) c[ev.y[i] * W + ev.x[i]]++;
  let s = 0, n = 0; for (let i = 0; i < c.length; i++) if (c[i]) { s += c[i]; n++; } const thr = n ? k * s / n : Infinity;
  const m = new Uint8Array(ev.n); for (let i = 0; i < ev.n; i++) m[i] = c[ev.y[i] * W + ev.x[i]] <= thr ? 1 : 0; return m;
}
/** Combine masks with AND */
function andMasks(...ms) { const n = ms[0].length, o = new Uint8Array(n); for (let i = 0; i < n; i++) { let v = 1; for (const m of ms) if (!m[i]) { v = 0; break; } o[i] = v; } return o; }
/** Score a mask against labels (1 = signal, other = noise). */
function scoreMask(ev, m) { let sT = 0, sK = 0, nT = 0, nK = 0; for (let i = 0; i < ev.n; i++) { if (ev.l[i] === 1) { sT++; if (m[i]) sK++; } else { nT++; if (m[i]) nK++; } } return { signalKept: sT ? sK / sT : 1, noiseRemoved: nT ? 1 - nK / nT : 1, signal: sT, noise: nT, kept: sK + nK }; }

/* ===================== representations ===================== */
function _range(ev, t0, t1) { return [ev.lb(t0), ev.lb(t1)]; }
/** Signed event frame: sum of polarities (+1/-1) per pixel. */
function eventFrame(ev, W, H, t0, t1) { const o = new Float32Array(W * H), [a, b] = _range(ev, t0, t1); for (let i = a; i < b; i++) o[ev.y[i] * W + ev.x[i]] += ev.p[i] ? 1 : -1; return o; }
/** Two-channel count image [ON, OFF], shape 2×H×W. */
function countImage(ev, W, H, t0, t1) { const N = W * H, o = new Float32Array(2 * N), [a, b] = _range(ev, t0, t1); for (let i = a; i < b; i++) o[(ev.p[i] ? 0 : N) + ev.y[i] * W + ev.x[i]]++; return o; }
/** Exponential time surface per polarity, shape 2×H×W, value exp(-(t1 - t_last)/tau). */
function timeSurface(ev, W, H, t0, t1, tau) { const N = W * H, last = new Float64Array(2 * N).fill(-Infinity), [a, b] = _range(ev, t0, t1); for (let i = a; i < b; i++) last[(ev.p[i] ? 0 : N) + ev.y[i] * W + ev.x[i]] = ev.t[i]; const o = new Float32Array(2 * N); for (let i = 0; i < 2 * N; i++) o[i] = last[i] === -Infinity ? 0 : Math.exp(-(t1 - last[i]) / tau); return o; }
/** Voxel grid with B temporal bins and bilinear weighting in time, signed polarity. shape B×H×W. */
function voxelGrid(ev, W, H, t0, t1, B) { const N = W * H, o = new Float32Array(B * N), [a, b] = _range(ev, t0, t1), span = t1 - t0 || 1; for (let i = a; i < b; i++) { const tn = (ev.t[i] - t0) / span * (B - 1), k = Math.floor(tn), f = tn - k, v = ev.p[i] ? 1 : -1, px = ev.y[i] * W + ev.x[i]; if (k >= 0 && k < B) o[k * N + px] += v * (1 - f); if (k + 1 < B) o[(k + 1) * N + px] += v * f; } return o; }

/* ===================== contrast maximisation ===================== */
/** Image of warped events (IWE) for constant optical flow (vx, vy) px/s, warped to tref. Returns {img, variance}. */
function iwe(ev, W, H, a, b, vx, vy, tref, img) {
  img = img && img.length === W * H ? img : new Float32Array(W * H); img.fill(0); let n = 0;
  for (let i = a; i < b; i++) {
    const dt = ev.t[i] - tref, x = ev.x[i] - vx * dt, y = ev.y[i] - vy * dt, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) continue; const k = y0 * W + x0;
    img[k] += (1 - fx) * (1 - fy); img[k + 1] += fx * (1 - fy); img[k + W] += (1 - fx) * fy; img[k + W + 1] += fx * fy; n++;
  }
  let s = 0, s2 = 0; const N = W * H; for (let i = 0; i < N; i++) { s += img[i]; s2 += img[i] * img[i]; } const mean = s / N;
  return { img, variance: s2 / N - mean * mean, used: n };
}
/** Grid search then coordinate refinement for the flow maximising IWE variance. */
function cmaxSolve(ev, W, H, a, b, tref, range = 200, steps = 21) {
  let best = { vx: 0, vy: 0, v: -1 }; const img = new Float32Array(W * H);
  for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) { const vx = -range + 2 * range * i / (steps - 1), vy = -range + 2 * range * j / (steps - 1), v = iwe(ev, W, H, a, b, vx, vy, tref, img).variance; if (v > best.v) best = { vx, vy, v }; }
  let h = 2 * range / (steps - 1);
  for (let it = 0; it < 30 && h > 0.05; it++) { let moved = false; for (const [dx, dy] of [[h, 0], [-h, 0], [0, h], [0, -h]]) { const v = iwe(ev, W, H, a, b, best.vx + dx, best.vy + dy, tref, img).variance; if (v > best.v) { best = { vx: best.vx + dx, vy: best.vy + dy, v }; moved = true; } } if (!moved) h /= 2; }
  return best;
}

/* ===================== flicker & light communication ===================== */
/** Per-pixel dominant flicker frequency from median interval between ON events (Hz, 0 where < minEvents). */
function frequencyMap(ev, W, H, t0, t1, minEvents = 4) {
  const N = W * H, lists = new Map(), [a, b] = [ev.lb(t0), ev.lb(t1)];
  for (let i = a; i < b; i++) { if (!ev.p[i]) continue; const k = ev.y[i] * W + ev.x[i]; let L = lists.get(k); if (!L) { L = []; lists.set(k, L); } L.push(ev.t[i]); }
  const f = new Float32Array(N);
  for (const [k, L] of lists) { if (L.length < minEvents) continue; const firsts = [L[0]]; for (let i = 1; i < L.length; i++) if (L[i] - L[i - 1] > 2e-4) firsts.push(L[i]); if (firsts.length < 3) continue; const d = []; for (let i = 1; i < firsts.length; i++) d.push(firsts[i] - firsts[i - 1]); d.sort((x, y) => x - y); const med = d[d.length >> 1]; if (med > 0) f[k] = 1 / med; }
  return f;
}
/** Manchester encoding: bit 1 → low→high, bit 0 → high→low. Returns level per half-bit. */
function manchester(bits) { const o = []; for (const b of bits) { o.push(b ? 0 : 1, b ? 1 : 0); } return o; }
function textToBits(s) { const o = []; for (const ch of new TextEncoder().encode(s)) for (let k = 7; k >= 0; k--) o.push((ch >> k) & 1); return o; }
function bitsToText(bits) { const bytes = []; for (let i = 0; i + 7 < bits.length; i += 8) { let v = 0; for (let k = 0; k < 8; k++) v = (v << 1) | bits[i + k]; bytes.push(v); } try { return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes)); } catch (e) { return ''; } }
/** Decode Manchester bits from events inside a region: polarity majority at each mid-bit edge. */
function decodeManchester(ev, roi, tStart, T, nBits) {
  const bits = [], conf = [];
  for (let k = 0; k < nBits; k++) {
    const tm = tStart + (k + 0.5) * T, a = ev.lb(tm - T * 0.25), b = ev.lb(tm + T * 0.25); let on = 0, off = 0;
    for (let i = a; i < b; i++) { const x = ev.x[i], y = ev.y[i]; if (x < roi.x0 || x > roi.x1 || y < roi.y0 || y > roi.y1) continue; if (ev.p[i]) on++; else off++; }
    bits.push(on >= off ? 1 : 0); conf.push((on + off) ? Math.abs(on - off) / (on + off) : 0);
  }
  return { bits, conf };
}

/* ===================== exporters ===================== */
const _enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** NumPy .npy v1.0 bytes for a 1-D typed array. */
function npy(arr, descr) {
  let hdr = `{'descr': '${descr}', 'fortran_order': False, 'shape': (${arr.length},), }`; const pad = (64 - ((10 + hdr.length + 1) % 64)) % 64; hdr += ' '.repeat(pad) + '\n';
  const out = new Uint8Array(10 + hdr.length + arr.byteLength); out.set([0x93, 78, 85, 77, 80, 89, 1, 0]); out[8] = hdr.length & 255; out[9] = hdr.length >> 8; out.set(_enc.encode(hdr), 10);
  out.set(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), 10 + hdr.length); return out;
}
/** Uncompressed ZIP archive from [{name, data: Uint8Array}] → Uint8Array. */
function zip(files) {
  const parts = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = _enc.encode(f.name), d = f.data, crc = crc32(d), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 33, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, d);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 33, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + d.length;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const all = [...parts, ...cen, new Uint8Array(e.buffer)], total = all.reduce((a, b) => a + b.length, 0), out = new Uint8Array(total); let o = 0; for (const p of all) { out.set(p, o); o += p.length; } return out;
}
/** Event arrays: x,y uint16; t uint32 µs; p uint8. */
function arrays(ev) { const n = ev.n, t = new Uint32Array(n); for (let i = 0; i < n; i++) t[i] = Math.round(ev.t[i] * 1e6); return { x: ev.x.slice(0, n), y: ev.y.slice(0, n), t, p: ev.p.slice(0, n), l: ev.l.slice(0, n) }; }
/** NumPy .npz (x, y, t, p [, label]) — loadable with numpy.load. */
function toNPZ(ev, withLabel = false) { const a = arrays(ev), f = [{ name: 'x.npy', data: npy(a.x, '<u2') }, { name: 'y.npy', data: npy(a.y, '<u2') }, { name: 't.npy', data: npy(a.t, '<u4') }, { name: 'p.npy', data: npy(a.p, '|u1') }]; if (withLabel) f.push({ name: 'label.npy', data: npy(a.l, '|u1') }); return zip(f); }
/** Prophesee-style DAT (CD events, v2). */
function toDAT(ev, W, H, note = 'EventLens Lab (synthetic)') {
  const n = ev.n, head = _enc.encode(`% Data file containing CD events.\n% Version 2\n% Height ${H}\n% Width ${W}\n% Generator ${note}\n`), out = new Uint8Array(head.length + 2 + n * 8);
  out.set(head); out[head.length] = 0x0C; out[head.length + 1] = 8; const dv = new DataView(out.buffer, head.length + 2);
  for (let i = 0; i < n; i++) { dv.setUint32(i * 8, Math.round(ev.t[i] * 1e6), true); dv.setUint32(i * 8 + 4, (ev.x[i] & 0x3FFF) | ((ev.y[i] & 0x3FFF) << 14) | ((ev.p[i] & 0xF) << 28), true); }
  return out;
}
/** CSV text (t_us,x,y,p[,label]). */
function toCSV(ev, withLabel = false) { const rows = ['t_us,x,y,p' + (withLabel ? ',label' : '')]; for (let i = 0; i < ev.n; i++) rows.push(Math.round(ev.t[i] * 1e6) + ',' + ev.x[i] + ',' + ev.y[i] + ',' + ev.p[i] + (withLabel ? ',' + ev.l[i] : '')); return rows.join('\n') + '\n'; }

return { VERSION, rng, gauss, poisson, Events, Sensor, PRESETS, lut8, grayLog, addHotPixels, refractoryFilter, baFilter, hotPixelFilter, andMasks, scoreMask,
  eventFrame, countImage, timeSurface, voxelGrid, iwe, cmaxSolve, frequencyMap, manchester, textToBits, bitsToText, decodeManchester, crc32, npy, zip, arrays, toNPZ, toDAT, toCSV };
});
