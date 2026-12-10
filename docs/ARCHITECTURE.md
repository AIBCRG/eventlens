# Architecture

EventLens Lab is a static web application with three layers. There is no build step and
no server: every file is served as-is (e.g. GitHub Pages) or opened locally.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Applications (one HTML file each)                                    │
│ eventlens · pixel · live · race · hdr · noise · repr · motion ·      │
│ flicker · worksheets · guide · quiz · index (hub)                    │
├──────────────────────────────────────────────────────────────────────┤
│ UI layer: assets/suite.js + assets/suite.css                         │
│ navigation, theme-aware palettes, event rendering to ImageData,      │
│ charts, slider controls, file saving                                 │
├──────────────────────────────────────────────────────────────────────┤
│ Engine: assets/el-core.js (UMD, no DOM, runs in browser and Node)    │
│ Events · Sensor · noise · filters · representations · contrast       │
│ maximisation · flicker/Manchester · exporters                        │
└──────────────────────────────────────────────────────────────────────┘
```

- **Engine** (`el-core.js`) holds all algorithms and has no DOM access, so it can be tested
  in Node and reused in other projects (web workers, Node scripts, other teaching sites).
- **UI layer** (`suite.js`) merges the engine with presentation helpers into the global
  `EL` object used by the pages.
- **Applications** are single HTML files. Each module follows the same pedagogical
  structure: learning goals → interactive instrument → "Try this" activities →
  explanation → model limits.

EventLens (`eventlens.html`) predates the shared engine and is fully self-contained so it
can also be distributed on its own (for example inside the Android wrapper). Its converter
implements the same pixel model as `Sensor`.

## Data flow in a module

1. A scene function (analytic, a camera frame or a decoded video frame) produces an
   intensity image.
2. It is converted to log intensity (`grayLog` / `Math.log(I + ε)`).
3. `Sensor.step` turns consecutive log frames into time-sorted events in an `Events` store.
4. Optional processing: filters, representations, contrast maximisation, decoding.
5. `renderEvents` or `plot` draws the result; exporters write files.

## Adding a module

1. Copy an existing module (e.g. `pixel.html`) and change the text and the script.
2. Add an entry to `MODULES` in `assets/suite.js` (id, file, title, level, minutes,
   concept) so it appears in the navigation and on the hub.
3. Keep algorithms in `el-core.js` and add a test to `tests/core.test.js` with an analytic
   expectation where possible.
4. Add a worksheet entry in `worksheets.html` and answers in `guide.html`.

## Design decisions

- **Browser-native and dependency-free**, so the suite works on school and lab computers
  where installing software is not allowed, and on students' phones.
- **Simulation with ground truth.** Because scenes are synthetic, every event can carry a
  label, which makes quantitative exercises possible (e.g. filter scoring).
- **Honest models.** Each module states its model limits. Presets are labelled as rough
  starting points.
- **Interoperability.** Exports use NumPy and Prophesee-style formats so data moves to
  Python tools (e.g. EventCV, Tonic) for further analysis.
