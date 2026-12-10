# EventLens Lab

**An open-source, browser-based teaching suite and simulation engine for neuromorphic event cameras.**

[![tests](https://github.com/AIBCRG/eventlens/actions/workflows/test.yml/badge.svg)](https://github.com/AIBCRG/eventlens/actions/workflows/test.yml)
![version](https://img.shields.io/badge/version-1.0.0-blue)
![licence](https://img.shields.io/badge/licence-MIT-green)

**Try it now:** https://aibcrg.github.io/eventlens/

Event cameras (dynamic vision sensors) report *changes* in brightness per pixel instead of
whole frames. EventLens Lab teaches how they work with nine interactive modules that run in
any modern browser, on a phone or a laptop. There is nothing to install, no account to create,
and no data leaves your device.

---

## Contents

- [Quick start](#quick-start)
- [The modules](#the-modules)
- [Running the modules](#running-the-modules)
  - [Option 1: online (no installation)](#option-1-online-no-installation)
  - [Option 2: on your own computer](#option-2-on-your-own-computer)
  - [Option 3: on a phone](#option-3-on-a-phone)
  - [Option 4: in a classroom](#option-4-in-a-classroom)
- [How to use each module](#how-to-use-each-module)
- [Teaching kit](#teaching-kit)
- [For developers: the el-core.js engine](#for-developers-the-el-corejs-engine)
- [Running the tests](#running-the-tests)
- [Publishing your own copy with GitHub Pages](#publishing-your-own-copy-with-github-pages)
- [Repository layout](#repository-layout)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [Citing and licence](#citing-and-licence)

---

## Quick start

1. Open **https://aibcrg.github.io/eventlens/** in Chrome, Edge, Firefox or Safari.
2. Pick a module from the hub page. Start with **Pixel Lab** if you are new to event cameras.
3. Each module has a **Try this** list of guided activities and a **How it works** explanation.

---

## The modules

| # | Module | File | What you learn | Level | Time |
|---|---|---|---|---|---|
| 1 | **EventLens** | `eventlens.html` | Convert your own phone video into event data, tune the sensor, export it | All | 20 min |
| 2 | **Pixel Lab** | `pixel.html` | Log response, contrast threshold, refractory period of one pixel | Intro | 15 min |
| 3 | **Live Camera** | `live.html` | Your webcam as an event camera in real time: change, not frames | Intro | 10 min |
| 4 | **Frame vs Event** | `race.html` | Motion blur, the wagon-wheel effect and latency | Intro | 15 min |
| 5 | **HDR Room** | `hdr.html` | Dynamic range and why log pixels see dark and bright areas together | Intermediate | 15 min |
| 6 | **Noise & Filters** | `noise.html` | Shot noise, hot pixels, leak events, and filters scored against ground truth | Intermediate | 20 min |
| 7 | **Representations** | `repr.html` | Event frames, time surfaces and voxel grids: what a neural network sees | Advanced | 20 min |
| 8 | **Motion from Events** | `motion.html` | Contrast maximisation: estimating motion by making a blurry event image sharp | Advanced | 25 min |
| 9 | **Flicker & Light Link** | `flicker.html` | Measuring LED frequencies and sending a text message with light | Intermediate | 20 min |

Plus a **teaching kit**: `worksheets.html`, `guide.html` (instructor guide) and `quiz.html`.

---

## Running the modules

### Option 1: online (no installation)

Open **https://aibcrg.github.io/eventlens/**. Every module is linked from the hub page and from
the navigation bar at the top of each page. Direct links:

- https://aibcrg.github.io/eventlens/eventlens.html
- https://aibcrg.github.io/eventlens/pixel.html
- https://aibcrg.github.io/eventlens/live.html
- https://aibcrg.github.io/eventlens/race.html
- https://aibcrg.github.io/eventlens/hdr.html
- https://aibcrg.github.io/eventlens/noise.html
- https://aibcrg.github.io/eventlens/repr.html
- https://aibcrg.github.io/eventlens/motion.html
- https://aibcrg.github.io/eventlens/flicker.html

### Option 2: on your own computer

**a) Download the files**

```bash
git clone https://github.com/AIBCRG/eventlens.git
cd eventlens
```

Or on GitHub click **Code → Download ZIP** and unzip it.

**b) Open a module directly**

Double-click `index.html` (or any module file) to open it in your browser. Every module
works this way **except Live Camera**: browsers only allow camera access from a web server.

**c) Run a local web server (needed for Live Camera)**

Pick whichever you have installed, run it inside the `eventlens` folder, then open
**http://localhost:8000** in your browser:

```bash
# Python 3 (Windows, macOS, Linux)
python -m http.server 8000          # or: python3 -m http.server 8000

# Node.js
npx serve -l 8000
```

Stop the server with `Ctrl + C`.

No build step, no package install and no internet connection are needed. Only the
web font loads from the internet; without it the pages fall back to a system font.

### Option 3: on a phone

- Open https://aibcrg.github.io/eventlens/ in the phone's browser, or scan the project QR code.
- **EventLens:** tap **Record video** to film a short clip with the camera app, or
  **Choose video** to pick one from the gallery. Clips under 20 seconds work best.
- **Live Camera:** tap **Use camera** and allow camera access. Use **Switch camera**
  for the rear camera.
- The Advanced modules (Representations, Motion) are easier on a laptop or tablet.

### Option 4: in a classroom

1. Put the QR code or the link on the projector.
2. Students open it on their own phones or laptops. Nothing to install, no accounts.
3. Hand out the worksheets (`worksheets.html` → **Print worksheets**).
4. Follow a lesson plan in the instructor guide (`guide.html`): 45 minutes, 90 minutes,
   or three 60-minute sessions.

---

## How to use each module

Every module page follows the same layout: **learning goals** at the top, the
**interactive instrument** in the middle, **controls** on the right (below it on a phone),
then **Try this** activities and **How it works**.

### 1. EventLens: `eventlens.html`
1. Tap **Record video**, **Choose video**, or **Try demo scene**.
2. Wait for the progress bar ("Reading frame …", then "Converting …").
3. Press **▶** to play. Use **Speed** for slow motion and **Window** for how much time is shown.
4. Switch views: **Side by side**, **Events**, **3D x-y-t**; and displays: **Polarity**, **Time surface**, **Overlay**, **Event count**.
5. **Sensor** tab: choose a preset (EVK4-like, DAVIS346-like, Ideal, Low light) or move the sliders; the clip re-converts automatically.
6. **Analyse** tab: event rate, quiet pixels and data size compared with frames.
7. **Export** tab: research bundle (.zip with NumPy `.npz`/`.npy`, Prophesee-style `.dat`, metadata, README), CSV, or an event video (.webm) for slides.

Tip: if your phone recorded slow motion (e.g. 240 fps saved as 30 fps playback), set
**Frames read per second** to 30 and **Slow-motion factor** to 8 so timestamps are in real time.

### 2. Pixel Lab: `pixel.html`
1. Choose a signal: **Step**, **Ramp**, **Sine**, **Flicker**, **Dim fade**, or **Draw your own**.
2. To draw, drag your finger or mouse across the top chart.
3. Watch the three panels: brightness, log brightness with the reference and threshold band, and the events.
4. Change the threshold, refractory period, noise, log floor and overall brightness on the right.

### 3. Live Camera: `live.html`
1. Open it from a web server or the online link (see Option 2c).
2. Click **Use camera** and allow access, or **Use demo scene** if you have no camera.
3. Move in front of the camera, then hold still and watch the event rate chart.
4. Choose a sensor preset, adjust thresholds, and press **Export last 3 s** to save the data.

### 4. Frame vs Event: `race.html`
1. Use the presets **Blur**, **Wagon wheel** and **Slow & sharp**, or set wheel speed, spokes, frame rate and exposure yourself.
2. Lower **Playback speed** to watch in slow motion.
3. Click **Run 400 trials** in the latency experiment to compare when each camera reports a flash.

### 5. HDR Room: `hdr.html`
1. Move **Frame camera exposure** until the person in the dark corner is visible, then until the ball outside is visible.
2. Compare with the event view, which shows both.
3. Read the histogram: the scene's brightness range against what each camera can capture.

### 6. Noise & Filters: `noise.html`
1. Set the noise sources (shot noise, hot pixels, leak).
2. Switch filters on and off and adjust their settings.
3. Compare the three views: raw, truth (signal vs noise), filtered.
4. Read **signal kept** and **noise removed**, and the trade-off curve.
5. **Export labelled events (.npz)** gives data with a ground-truth label per event for your own experiments.

### 7. Representations: `repr.html`
1. Change the **time window**, number of **voxel bins** and **time-surface decay**.
2. Compare the six representations and the tensor size table.

### 8. Motion from Events: `motion.html`
1. Move the **vₓ** and **v_y** sliders until the warped image is as sharp as possible.
2. Click **Reveal true motion** to check, **Map the landscape** to see sharpness for all velocities (tap the map to try a velocity), and **Solve automatically** for the optimiser's answer.
3. **New scene** gives a new unknown motion.

### 9. Flicker & Light Link: `flicker.html`
1. Part 1: set four LED frequencies and click **Measure again**; compare measured with set values.
2. Part 2: type a message, choose bit rate, LED contrast, refractory period and noise, then click **Send**. Read the received text and the bit error rate.

---

## Teaching kit

| File | What it contains |
|---|---|
| `worksheets.html` | One printable sheet per module: predict → observe (with a results table) → explain. Click **Print worksheets**. |
| `guide.html` | Learning outcomes, lesson plans (45 / 90 / 180 min), setup notes, answers to every "Try this" question, common misconceptions, a marking rubric, extension ideas. |
| `quiz.html` | 15 self-check questions with explanations; answer order is shuffled each time. |

---

## For developers: the el-core.js engine

All algorithms live in `assets/el-core.js`, a single dependency-free file that runs in the
browser and in Node.js.

**In a web page**

```html
<script src="assets/el-core.js"></script>
<script>
  const W = 64, H = 48;
  const sensor = new ELcore.Sensor(W, H, ELcore.PRESETS[0].p);  // EVK4-like start point
  const ev = new ELcore.Events();
  // logFrame: Float32Array(W*H) holding ln(intensity + eps) for one frame
  sensor.step(logFrame, t0, t1, ev);       // appends time-sorted events between t0 and t1
  const keep = ELcore.baFilter(ev, W, H, 5e-3);
  const vox  = ELcore.voxelGrid(ev, W, H, 0, 0.05, 5);
  const npz  = ELcore.toNPZ(ev);           // Uint8Array; open with numpy.load
</script>
```

**In Node.js**

```js
const EL = require('./assets/el-core.js');
```

**Reading exports in Python**

```python
import numpy as np
ev = np.load("events.npz")
x, y, t, p = ev["x"], ev["y"], ev["t"], ev["p"]   # t in microseconds, p: 1 = ON, 0 = OFF
```

Full reference: [docs/API.md](docs/API.md).
Architecture and how to add your own module: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Running the tests

The engine is verified against analytic expectations. For example, a log step of size Δ must
give ⌊Δ/θ⌋ events; equal relative changes must give identical events at any brightness;
contrast maximisation must recover a known motion; filters must remove labelled noise; and
exports must read back identically in NumPy.

Requirements: **Node.js 18 or newer**; for the export check also **Python 3 with NumPy**.

```bash
npm test                          # 14 engine tests, no npm install needed
python3 tests/check_exports.py    # NumPy round-trip of .npz, .dat and .csv exports
```

Both run automatically on every push through GitHub Actions (`.github/workflows/test.yml`).

To regenerate the verification figure used in the paper:

```bash
node paper/make_fig_data.js > paper/fig_data.json
```

---

## Publishing your own copy with GitHub Pages

1. Fork or upload this repository to your GitHub account.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*, **Branch** to `main` and folder `/ (root)`, then **Save**.
4. After one or two minutes the site is live at `https://<your-username>.github.io/<repository-name>/`.

---

## Repository layout

```
├── index.html            Hub page (start here)
├── eventlens.html        EventLens: phone video → events
├── pixel.html            Pixel Lab
├── live.html             Live Camera
├── race.html             Frame vs Event
├── hdr.html              HDR Room
├── noise.html            Noise & Filters
├── repr.html             Representations
├── motion.html           Motion from Events
├── flicker.html          Flicker & Light Link
├── worksheets.html       Printable worksheets
├── guide.html            Instructor guide
├── quiz.html             Self-check quiz
├── assets/
│   ├── el-core.js        Engine (simulation, filters, representations, exporters)
│   ├── suite.js          Shared UI helpers (navigation, rendering, charts)
│   └── suite.css         Shared styles (light and dark theme)
├── docs/
│   ├── API.md            Engine reference
│   └── ARCHITECTURE.md   Design and how to add a module
├── tests/
│   ├── core.test.js      Engine verification tests (Node)
│   ├── make_exports.js   Writes sample exports
│   └── check_exports.py  NumPy round-trip check
├── paper/                Manuscript draft, figures and figure-data script
├── .github/workflows/    Continuous integration
├── CITATION.cff  CHANGELOG.md  LICENSE  package.json
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **Live Camera says it cannot open a camera** | Open the page through `http://localhost:8000` or the online link, not by double-clicking the file. Allow camera access when the browser asks. Close other apps that use the camera. Use **Use demo scene** if no camera is available. |
| **EventLens: "This browser could not decode the video"** | Set the phone camera to H.264 / "Most compatible" format (iPhone: Settings → Camera → Formats). HEVC/H.265 clips do not decode in every browser. |
| **EventLens is slow or runs out of memory** | Use a shorter clip, a lower working resolution (160 or 240 px) or fewer frames per second. |
| **Downloads do not start** | Some in-app browsers (e.g. inside messaging apps) block downloads. Open the link in Chrome or Safari directly. |
| **Printing worksheets does nothing** | Open `worksheets.html` directly in the browser (not inside an embedded preview) and use the browser's print command. |
| **Pages look unstyled** | Make sure the `assets/` folder is next to the HTML files. |
| **Old version still shows after an update** | Hard-refresh: `Ctrl + Shift + R` (Windows/Linux) or `Cmd + Shift + R` (Mac). |

---

## Limitations

The sensor model is a teaching and prototyping model. It interpolates log intensity between
frames and includes threshold mismatch, refractory period, shot noise and leak, but it is
not a calibrated simulator of any specific device; presets are rough starting points.
Events converted from video inherit the video's frame rate, dynamic range, motion blur and
compression artefacts, so their timing is interpolated rather than measured. For large-scale
processing of recorded data use a dedicated library such as EventCV or Tonic. EventLens Lab
exports load directly into them.

---

## Citing and licence

If you use EventLens Lab in teaching or research, please cite it using [CITATION.cff](CITATION.cff)
(GitHub shows a **Cite this repository** button on the right of the repository page).

Released under the [MIT licence](LICENSE). Worksheets and the instructor guide may be adapted
with attribution.
