# el-core.js API reference (v1.0.0)

`el-core.js` has no dependencies. In a browser it defines the global `ELcore`; in Node.js
`require('./assets/el-core.js')` returns the same object. Units: time in **seconds**,
coordinates in pixels (origin top-left), polarity `p = 1` (ON) or `0` (OFF).

## Event store

### `new Events(capacity = 65536)`
Growable struct-of-arrays buffer.

| Field | Type | Meaning |
|---|---|---|
| `n` | number | number of events |
| `x`, `y` | `Uint16Array` | pixel coordinates |
| `t` | `Float64Array` | timestamp (s) |
| `p` | `Uint8Array` | polarity, 1 = ON, 0 = OFF |
| `l` | `Uint8Array` | label: 1 signal, 2 shot noise, 3 hot pixel, 4 leak, 0 unknown |

Methods: `push(x, y, t, p, l = 1)`, `clear()`, `lb(t)` (first index with time ≥ t; requires
sorted events), `dropBefore(tmin)` (rolling buffers), `sort()` (stable time sort),
`filter(mask)` (new `Events` with entries where `mask[i]` is truthy).

## Sensor model

### `new Sensor(W, H, params)`
Frame-driven DVS pixel model. For each pixel the log intensity is interpolated linearly
between consecutive frames; an event is emitted at every crossing of `ref ± θ`,
timestamped at the crossing, and the reference moves by θ per event.

| Param | Default | Meaning |
|---|---|---|
| `thrOn`, `thrOff` | 0.2 | contrast thresholds θ (log units) |
| `sigma` | 0 | per-pixel threshold mismatch (std. dev., log units) |
| `refr` | 0 | refractory period (s) |
| `shot` | 0 | shot-noise rate (Hz per pixel), events labelled 2 |
| `leak` | 0 | leak rate (Hz per pixel), modelled as reference drift |
| `seed` | 1234 | seed for mismatch and noise |
| `maxPer` | 60 | cap on events per pixel per step |

Methods:
- `step(L, ta, tb, ev)` — advance from `ta` to `tb` with log frame `L`
  (`Float32Array(W*H)`); appends time-sorted events to `ev`; returns the count. The first
  call only initialises the reference.
- `reset(L)` — set reference and previous frame to `L`.
- `set(params)` — change parameters (re-draws mismatch).

### `PRESETS`
Array of `{id, name, sub, p}` starting points: `evk4` (EVK4-like), `davis`
(DAVIS346-like), `ideal`, `dark` (low light). Not calibrated to datasheets.

### Helpers
- `lut8(eps = 5)` — `Float32Array(256)` lookup of `ln(v + eps)` for 8-bit grey values.
- `grayLog(rgba, out, lut)` — RGBA bytes to log intensity using a lookup table.

## Noise and filters

- `addHotPixels(ev, W, H, count, rate, t0, t1, seed)` — appends hot-pixel events (label 3);
  call `ev.sort()` afterwards.
- `refractoryFilter(ev, W, H, tr)` → `Uint8Array` keep-mask.
- `baFilter(ev, W, H, dt, radius = 1)` → keep-mask; background-activity filter
  (nearest-neighbour support within `dt`).
- `hotPixelFilter(ev, W, H, k = 8)` → keep-mask; drops pixels with more than `k` × the mean
  count of active pixels.
- `andMasks(...masks)` → combined mask.
- `scoreMask(ev, mask)` → `{signalKept, noiseRemoved, signal, noise, kept}` using labels.

## Representations
All take a time window `[t0, t1)` and return a `Float32Array` in channel-major order.

| Function | Shape | Definition |
|---|---|---|
| `eventFrame(ev, W, H, t0, t1)` | H×W | Σ (±1) per pixel |
| `countImage(ev, W, H, t0, t1)` | 2×H×W | ON counts, OFF counts |
| `timeSurface(ev, W, H, t0, t1, tau)` | 2×H×W | exp(−(t1 − t_last)/τ) per polarity |
| `voxelGrid(ev, W, H, t0, t1, B)` | B×H×W | signed polarity, bilinear in time |

## Motion

- `iwe(ev, W, H, a, b, vx, vy, tref, img?)` → `{img, variance, used}`: image of warped
  events for constant flow (px/s) using events with indices `[a, b)`.
- `cmaxSolve(ev, W, H, a, b, tref, range = 200, steps = 21)` → `{vx, vy, v}`: grid search
  plus pattern-search refinement maximising IWE variance.

## Flicker and optical communication

- `frequencyMap(ev, W, H, t0, t1, minEvents = 4)` → `Float32Array(W*H)` of dominant
  frequency (Hz) from the median interval between ON-event bursts.
- `manchester(bits)` → half-bit levels (1: low→high, 0: high→low).
- `textToBits(str)`, `bitsToText(bits)` — UTF-8 conversion.
- `decodeManchester(ev, roi, tStart, T, nBits)` → `{bits, conf}` by majority polarity at
  each mid-bit transition inside `roi = {x0, y0, x1, y1}`.

## Export

| Function | Output |
|---|---|
| `arrays(ev)` | `{x, y, t (uint32 µs), p, l}` typed arrays |
| `toNPZ(ev, withLabel)` | `Uint8Array` NumPy archive (`x, y, t, p[, label]`) |
| `toDAT(ev, W, H)` | `Uint8Array` Prophesee-style DAT (CD events, v2) |
| `toCSV(ev, withLabel)` | CSV string `t_us,x,y,p[,label]` |
| `npy(typedArray, descr)` | single `.npy` file bytes |
| `zip(files)` | uncompressed ZIP from `[{name, data}]` |
| `crc32(bytes)` | CRC-32 |

Reading exports in Python:

```python
import numpy as np
ev = np.load("events.npz")
x, y, t, p = ev["x"], ev["y"], ev["t"], ev["p"]   # t in microseconds
```

## Utilities
`rng(seed)` (seeded uniform PRNG), `gauss(r)`, `poisson(r, lambda)`, `VERSION`.
