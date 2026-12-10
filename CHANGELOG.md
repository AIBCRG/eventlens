# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-01
### Added
- `el-core.js` engine: event store, frame-driven DVS pixel model (threshold mismatch,
  refractory period, shot noise, leak), noise injection, refractory / background-activity /
  hot-pixel filters with labelled scoring, event frame, count image, time surface, voxel
  grid, contrast maximisation, flicker frequency map, Manchester encode/decode, exporters
  (NumPy .npy/.npz, Prophesee-style .dat, CSV, ZIP).
- Teaching modules: EventLens, Pixel Lab, Live Camera, Frame vs Event, HDR Room,
  Noise & Filters, Representations, Motion from Events, Flicker & Light Link.
- Teaching kit: worksheets, instructor guide, self-check quiz.
- Verification suite (Node) and NumPy export round-trip check (Python); GitHub Actions CI.
