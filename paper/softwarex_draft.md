# EventLens Lab: a browser-native teaching suite and simulation engine for neuromorphic event cameras

**Authors:** TODO Firstname Lastname¹ *, TODO Firstname Lastname¹
¹ TODO Affiliation, City, Norway
\* Corresponding author: TODO email

> Draft prepared in the SoftwareX Original Software Publication (OSP) structure. Before
> submission, transfer the text into the current official SoftwareX template (Word or LaTeX)
> from the Guide for Authors, check the current word and figure limits, and verify every
> reference marked [verify].

## Abstract

Event cameras report per-pixel changes in log brightness as asynchronous events rather than
frames. They offer microsecond latency, high dynamic range and low data rates, but the
hardware is expensive and the sensing principle is unfamiliar to most students and
engineers. EventLens Lab is an open-source, dependency-free suite that teaches how event
cameras work, entirely in a web browser on phones and laptops. It consists of a JavaScript
engine, el-core.js, implementing a frame-driven dynamic-vision-sensor model with threshold
mismatch, refractory period, shot noise and leak, together with noise filters, standard event
representations, contrast maximisation, flicker analysis and exporters to NumPy and
Prophesee-style formats. Nine interactive modules built on this engine cover the pixel
principle, temporal resolution, dynamic range, noise, representations, motion estimation and
optical communication. They include a phone app that converts the user's own video into events.
A verification suite compares the engine with analytic expectations. EventLens Lab
needs no installation or hardware and can be used in classrooms, outreach and early research
prototyping.

**Keywords:** event camera; dynamic vision sensor; neuromorphic vision; engineering education; simulation; JavaScript

## Code metadata

| Nr. | Code metadata description | Value |
|---|---|---|
| C1 | Current code version | v1.0.0 |
| C2 | Permanent link to code/repository used for this code version | https://github.com/AIBCRG/eventlens |
| C3 | Permanent link to reproducible capsule | Live version: https://aibcrg.github.io/eventlens/ (TODO: add Zenodo DOI of the v1.0.0 release) |
| C4 | Legal code licence | MIT |
| C5 | Code versioning system used | git |
| C6 | Software code languages, tools and services used | JavaScript (ES2020), HTML5 Canvas, CSS; Node.js (tests); Python + NumPy (export verification); GitHub Actions; GitHub Pages |
| C7 | Compilation requirements, operating environments and dependencies | None for use: any modern browser (Chrome, Edge, Firefox, Safari; desktop or mobile). Tests: Node.js ≥ 18; Python 3 with NumPy |
| C8 | Link to developer documentation/manual | https://github.com/AIBCRG/eventlens/blob/main/docs/API.md |
| C9 | Support email for questions | TODO |

## 1. Motivation and significance

Event cameras, also called dynamic vision sensors (DVS), are bio-inspired sensors in which
every pixel independently signals a change in log brightness by emitting an event
(x, y, t, p) with a microsecond timestamp and a polarity [1, 2]. Compared with frame cameras
they offer very low latency, high dynamic range and reduced redundancy. These properties
have driven applications in robotics, automotive sensing, industrial inspection and
optical communication [2]. Teaching this sensing principle is difficult for two reasons.
First, the hardware typically costs several thousand euros per unit, so few students get
hands-on access. Second, the output is not an image, so intuitions from frame-based vision
can mislead. Common misconceptions are that an event camera is "a very fast frame camera"
or that events encode brightness.

Software exists for processing event data and for simulation. Event simulators such as
ESIM [3] and v2e [4] generate events from rendered scenes or video. Libraries such as Tonic [5]
and the recent EventCV [6] provide I/O, filtering, representations and learning pipelines in
Python, and EventCV includes a v2e-style video-to-events simulator. These tools target
researchers who already understand the sensor and work in Python environments. None of them
is designed to teach the underlying principles interactively, to run without installation
on students' own phones, or to come with structured learning material.

EventLens Lab fills this gap. It provides:

1. **el-core.js**, a small, dependency-free event-camera engine that runs both in the
   browser and in Node.js.
2. **Nine interactive modules**, each centred on one concept, with guided activities,
   an explanation and an explicit statement of the model's limits.
3. **A teaching kit** (worksheets, instructor guide with lesson plans, answers and
   misconceptions, and a quiz).
4. **Interoperability** with the Python ecosystem through NumPy and Prophesee-style exports.

Because all scenes are synthetic, every event can carry a ground-truth label. This
allows quantitative exercises that are impossible with a real sensor, such as scoring
a denoising filter against known signal and noise. The labelled exports can also be used in
research to prototype and benchmark algorithms.

## 2. Software description

### 2.1 Software architecture

EventLens Lab is a static web application with three layers and no build step (Fig. 1).

- **Engine (el-core.js).** A Universal Module Definition (UMD) file with no DOM
  dependencies. It exposes an event store, the sensor model, noise injection, filters,
  representations, contrast maximisation, flicker and Manchester-code functions, and
  exporters. Because it has no DOM access, the same file is used by the web pages, by
  the Node.js verification tests and by third-party scripts.
- **UI layer (suite.js, suite.css).** Shared navigation, theme-aware colour palettes
  (light and dark), rendering of events to canvas images, a small charting function,
  slider controls and file saving. It merges the engine into a single global object
  used by the pages.
- **Applications.** One HTML file per module, plus a hub page and the teaching kit. Each module
  follows the same structure: learning goals → interactive instrument → "Try this"
  activities → explanation → model limits.

The suite is served as static files (e.g. GitHub Pages) or opened locally. No data leaves
the user's device. Camera frames and videos are processed in the browser, and exports are
written only on explicit request.

*Fig. 1. Architecture of EventLens Lab.* (paper/figures/fig1_architecture.png)

### 2.2 Sensor model

The `Sensor` class implements a frame-driven DVS model in the spirit of [3, 4]. For pixel
*i* the log intensity L = ln(I + ε) is interpolated linearly between consecutive frames at
times t<sub>a</sub> and t<sub>b</sub>. Each pixel keeps a reference level L<sub>ref</sub>.
Whenever |L − L<sub>ref</sub>| reaches a multiple of the contrast threshold θ (θ<sub>ON</sub>
or θ<sub>OFF</sub>), an event is emitted at the interpolated crossing time, and
L<sub>ref</sub> moves by θ. Per-pixel thresholds are drawn from a normal distribution with
standard deviation σ (mismatch). A refractory period suppresses events closer than
t<sub>r</sub> at the same pixel. Shot noise is added as a Poisson process at a given rate per
pixel, and leak is modelled as a slow drift of the reference that produces occasional ON
events. Events are kept sorted by time within each step. Four presets ("EVK4-like",
"DAVIS346-like", "ideal", "low light") are provided as rough, uncalibrated starting points.

### 2.3 Software functionalities

| Area | Functions |
|---|---|
| Data | `Events` store (struct of arrays with labels), sorting, masking, rolling buffers |
| Simulation | `Sensor`, `PRESETS`, `addHotPixels`, log lookup helpers |
| Filtering | `refractoryFilter`, `baFilter` (background activity [7]), `hotPixelFilter`, `scoreMask` (signal kept / noise removed against labels) |
| Representations | `eventFrame`, `countImage`, `timeSurface` [8], `voxelGrid` [9] |
| Motion | `iwe` (image of warped events), `cmaxSolve` (contrast maximisation [10]) |
| Flicker & communication | `frequencyMap`, `manchester`, `decodeManchester`, text/bit conversion |
| Export | `toNPZ`, `npy`, `toDAT` (Prophesee-style CD v2), `toCSV`, `zip` |

The modules (Fig. 2, Fig. 3) use these functions as follows:

- **EventLens** converts a recorded or selected phone video into events, with live
  re-conversion when sensor parameters change, four views (polarity, time surface, overlay,
  count) and a 3D x-y-t view. It also estimates bandwidth relative to frames and exports a
  research bundle.
- **Pixel Lab** shows one pixel's log signal, reference, threshold band and events for
  preset or hand-drawn brightness signals.
- **Live Camera** converts webcam or phone-camera frames to events in real time.
- **Frame vs Event** contrasts a frame camera (frame rate, exposure, motion blur, aliasing)
  with the event model, and includes a latency experiment.
- **HDR Room** places a dark room and a bright window side by side, comparing an 8-bit
  exposure with the log pixel and showing a brightness histogram.
- **Noise & Filters** injects labelled shot noise, hot pixels and leak events, applies
  filters and plots the signal-kept versus noise-removed trade-off.
- **Representations** shows six representations of the same window with tensor shapes and
  memory.
- **Motion from Events** turns contrast maximisation into a guided task, with a sharpness
  landscape and an automatic solver.
- **Flicker & Light Link** measures LED frequencies and transmits Manchester-coded text,
  reporting the bit error rate.

*Fig. 2. Hub page (left) and EventLens running on a phone (right).* (paper/figures/fig2_hub_and_eventlens.png)

*Fig. 3. Six of the interactive modules.* (paper/figures/fig3_modules.png)

### 2.4 Verification

The repository contains a Node.js test suite (14 tests, `npm test`) and a NumPy round-trip
check (`tests/check_exports.py`), both run by continuous integration. The tests compare the
engine with analytic expectations (Fig. 4):

- A log step Δ yields exactly ⌊Δ/θ⌋ events, timestamped at fractions kθ/Δ of the step
  interval (Fig. 4a).
- A linear log ramp yields equally spaced events with interval θ divided by the slope.
- Equal relative changes produce identical events at absolute brightness differing by
  four orders of magnitude.
- The refractory period, the mismatch statistics and the shot-noise rate match their
  parameters (shot-noise count within 3 %).
- Up and down steps produce symmetric ON and OFF counts. This is a regression test for
  float32 rounding at threshold multiples.
- Flicker frequency is recovered within 2 %. Over 10–2000 Hz the error stays below 0.02 %
  (Fig. 4b).
- Contrast maximisation recovers a known optical flow (Fig. 4c). With a 150 ms window the
  estimate is (60.8, −22.9) px/s against a true (60, −25) px/s.
- Background-activity plus hot-pixel filtering removes more than 90 % of labelled noise
  while keeping more than 85 % of signal. Fig. 4d shows the full trade-off at three noise
  levels.
- Manchester-coded text survives the sensor model with shot noise.
- Exporters produce correctly aligned .npy headers, valid ZIP CRCs and the documented DAT
  bit layout, and the NumPy check reads .npz, .dat and .csv back to identical arrays.

*Fig. 4. Verification of el-core.js: (a) events per log step versus ⌊Δ/θ⌋; (b) flicker
frequency estimation error; (c) contrast-maximisation landscape with true and estimated
flow; (d) background-activity filter trade-off at three shot-noise levels.*
(paper/figures/fig4_verification.png)

## 3. Illustrative examples

**Example 1: the pixel principle (Pixel Lab).** With θ = 0.2 a doubling of brightness gives
ln 2 / 0.2 ≈ 3.47, hence three ON events. Halving it again gives three OFF events. Raising
the overall brightness tenfold leaves the events unchanged, which demonstrates contrast
invariance. A linear brightness ramp produces events whose spacing grows over time, because
the log signal flattens. Students record predictions on the worksheet before checking them
in the module.

**Example 2: why a frame rate does not fix aliasing (Frame vs Event).** With six spokes at
300 rpm the spoke frequency is 30 Hz. At 30 fps and a short exposure the wheel appears
frozen, while the event view shows it rotating. In the latency experiment (400 random light
onsets at 30 fps, exposure 50 % of the frame period) the median frame delay is about
19 ms, against about 0.1 ms for the event pixel model.

**Example 3: quantitative denoising (Noise & Filters).** With 1 Hz/px shot noise, eight hot
pixels and 0.3 Hz/px leak, 15 % of raw events are noise. A 5 ms background-activity filter
combined with a hot-pixel filter keeps 94.5 % of signal events and removes 92.5 % of
noise events. The exported labelled data can be loaded in Python for further experiments:

```python
import numpy as np
d = np.load("noise_labelled_160x120.npz")
signal = d["label"] == 1
```

**Example 4: programmatic use of the engine (Node.js).**

```js
const EL = require('./assets/el-core.js');
const W = 64, H = 48, S = new EL.Sensor(W, H, EL.PRESETS[0].p), ev = new EL.Events();
const L = new Float32Array(W * H);
for (let k = 0; k <= 100; k++) {             // a bar moving at 60 px/s, 1 kHz frames
  const t = k / 1000;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    L[y * W + x] = Math.log(Math.abs(x - 10 - 60 * t) < 3 ? 200 : 20);
  S.step(L, (k - 1) / 1000, t, ev);
}
require('fs').writeFileSync('bar.npz', EL.toNPZ(ev));
```

## 4. Impact

- **Access without hardware.** Anyone with a browser can explore event-camera behaviour,
  including on a phone via a QR code. This lowers the barrier for students, teachers,
  outreach audiences and engineers deciding whether an event camera suits an application.
  EventLens's bandwidth comparison supports that decision directly.
- **Structured teaching material.** The modules, worksheets, lesson plans (45, 90 and
  180 minutes), answers, misconceptions and assessment rubric can be adopted as a course
  unit with little preparation. The prediction–exploration–explanation structure follows
  established active-learning practice.
- **Research prototyping.** Labelled noise data, a known-truth motion scene and the exporters
  let researchers prototype filters and algorithms quickly. Phone videos can be converted
  and loaded directly into Python libraries such as Tonic [5] or EventCV [6] for further
  analysis.
- **Reuse.** el-core.js has no dependencies and is documented, versioned and tested, so it can
  be embedded in other teaching websites, web workers or Node.js tools. New modules can be
  added by following docs/ARCHITECTURE.md.
- **Complementarity.** EventLens Lab does not replace research libraries. It covers the
  learning and early exploration stage that precedes them and hands data over through
  standard formats.

TODO (authors): add any concrete use so far, for example a course or lab session where the
suite has been used or is scheduled, without overstating it.

## 5. Limitations and future work

The sensor model is a teaching and prototyping model. It omits the photoreceptor bandwidth
limit and its dependence on illumination, temperature drift and differences between
real ON and OFF circuits. Its presets are not calibrated to specific devices. Events
simulated from video inherit the frame rate, dynamic range, motion blur and compression
artefacts of the input, so their timing is interpolated rather than measured. Planned
work includes:

- calibrating presets and validating converted phone videos against recordings from a
  real event camera;
- a photoreceptor low-pass stage;
- running the simulation in web workers for higher resolutions;
- a classroom evaluation of learning outcomes.

## 6. Conclusions

EventLens Lab provides an installation-free, open-source path from first intuition to
exportable data for neuromorphic event cameras. Its tested engine, nine concept-focused
modules and complete teaching kit make event-based sensing accessible on any device. Its
exports connect it to the research software used afterwards.

## Declaration of competing interest

The authors declare that they have no known competing financial interests or personal
relationships that could have appeared to influence the work reported in this paper.

## Acknowledgements

TODO

## References

[1] P. Lichtsteiner, C. Posch, T. Delbruck, A 128×128 120 dB 15 µs latency asynchronous temporal contrast vision sensor, IEEE J. Solid-State Circuits 43 (2) (2008) 566–576. [verify]
[2] G. Gallego et al., Event-based vision: A survey, IEEE Trans. Pattern Anal. Mach. Intell. 44 (1) (2022) 154–180. [verify]
[3] H. Rebecq, D. Gehrig, D. Scaramuzza, ESIM: an open event camera simulator, Conf. on Robot Learning (CoRL), 2018. [verify]
[4] Y. Hu, S.-C. Liu, T. Delbruck, v2e: From video frames to realistic DVS events, CVPR Workshops, 2021. [verify]
[5] G. Lenz, K. Chaney, S. B. Shrestha et al., Tonic: event-based datasets and transformations, Zenodo, 2021. [verify]
[6] EventCV: The EventCV library for event-based robotic vision, arXiv:2609.21330, 2026. [verify authors]
[7] T. Delbruck, Frame-free dynamic digital vision, Proc. Int. Symp. Secure-Life Electronics, 2008. [verify]
[8] X. Lagorce, G. Orchard, F. Galluppi, B. E. Shi, R. B. Benosman, HOTS: A hierarchy of event-based time-surfaces for pattern recognition, IEEE Trans. Pattern Anal. Mach. Intell. 39 (7) (2017) 1346–1359. [verify]
[9] A. Z. Zhu, L. Yuan, K. Chaney, K. Daniilidis, Unsupervised event-based learning of optical flow, depth, and egomotion, CVPR, 2019. [verify]
[10] G. Gallego, H. Rebecq, D. Scaramuzza, A unifying contrast maximization framework for event cameras, with applications to motion, depth, and optical flow estimation, CVPR, 2018. [verify]
