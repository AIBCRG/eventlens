// Writes sample exports from el-core.js into the directory given as argv[2].
'use strict';
const fs = require('fs'), path = require('path');
const C = require('../assets/el-core.js');
const out = process.argv[2];
const W = 40, H = 30, S = new C.Sensor(W, H, { thrOn: 0.2, thrOff: 0.2, shot: 1 }), ev = new C.Events(), L = new Float32Array(W * H);
for (let k = 0; k <= 60; k++) { const t = k / 120, xc = 5 + 60 * t; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L[y * W + x] = Math.log(Math.abs(x - xc) < 3 ? 200 : 20); S.step(L, (k - 1) / 120, t, ev); }
fs.writeFileSync(path.join(out, 'events.npz'), C.toNPZ(ev, true));
fs.writeFileSync(path.join(out, 'events.dat'), C.toDAT(ev, W, H));
fs.writeFileSync(path.join(out, 'events.csv'), C.toCSV(ev, true));
const a = C.arrays(ev);
fs.writeFileSync(path.join(out, 'reference.json'), JSON.stringify({ n: ev.n, x: [...a.x], y: [...a.y], t: [...a.t], p: [...a.p], l: [...a.l] }));
