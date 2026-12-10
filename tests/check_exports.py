"""Round-trip check of el-core.js exporters with NumPy.

Generates exports with Node (tests/make_exports.js) and verifies that NumPy reads the
.npz, the Prophesee-style .dat and the CSV back to exactly the same events.
Run from the repository root:  python3 tests/check_exports.py
"""
import json, os, subprocess, sys, tempfile
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
with tempfile.TemporaryDirectory() as d:
    subprocess.run(["node", os.path.join(here, "make_exports.js"), d], check=True)
    ref = json.load(open(os.path.join(d, "reference.json")))
    R = {k: np.array(ref[k]) for k in "xytpl"}
    assert ref["n"] > 100, "too few events generated"

    z = np.load(os.path.join(d, "events.npz"))
    assert z["x"].dtype == np.uint16 and z["t"].dtype == np.uint32 and z["p"].dtype == np.uint8
    for k, f in [("x", "x"), ("y", "y"), ("t", "t"), ("p", "p"), ("l", "label")]:
        assert np.array_equal(z[f], R[k]), f"npz field {f} differs"
    assert np.all(np.diff(z["t"].astype(np.int64)) >= 0), "timestamps not sorted"

    raw = open(os.path.join(d, "events.dat"), "rb").read()
    i = 0
    while raw[i:i + 1] == b"%":
        i = raw.index(b"\n", i) + 1
    assert raw[i] == 0x0C and raw[i + 1] == 8, "bad DAT event type/size"
    ev = np.frombuffer(raw[i + 2:], dtype=[("t", "<u4"), ("d", "<u4")])
    assert np.array_equal(ev["t"], R["t"])
    assert np.array_equal(ev["d"] & 0x3FFF, R["x"]) and np.array_equal((ev["d"] >> 14) & 0x3FFF, R["y"])
    assert np.array_equal(ev["d"] >> 28, R["p"])

    c = np.loadtxt(os.path.join(d, "events.csv"), delimiter=",", skiprows=1, dtype=np.int64)
    assert np.array_equal(c[:, 0], R["t"]) and np.array_equal(c[:, 3], R["p"])

print(f"exports OK: {ref['n']} events round-tripped through .npz, .dat and .csv")
