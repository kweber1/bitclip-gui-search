// camcases.js -- Claude 2026-11-25: test cases for the C port of the state-0x11 camera (route810d.c camtest): each line is one lag punch cancel on the exact engine:
//   camera state (rot rv posx posz velx velz bits) oldx oldz newx newz -> camera state (after the cancel and its waits, as routesim.js does them)
'use strict';
const R = require('./routesim.js'); const C = require('./camsim.js'); const { bf } = C; const fs = require('fs'); const out = [];
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (const pre of ['tw-12', 'tw-11', 'tw-14', 'crU tw+19', '']) { const r = R.sim(pre, ''); const { p, cam, st, wait } = r;
  for (let k = 0; k < 30; k++) { const kind = rnd(); if (kind < 0.6) { st({ face: R.twirl(p.yaw, Math.floor(rnd() * 119) - 59 || 1) }, 2); wait(200); } else if (kind < 0.8) { wait(70); st({ face: R.nrm(Math.fround(Math.fround(p.cam + Math.fround(Object.values(R.ANGD)[Math.floor(rnd() * 8)])) + 90.0)) }, 2); wait(150); }
    const cs = () => [cam.rot[1], cam.D9C8[1], cam.pos[0], cam.pos[2], cam.D9E0[0], cam.D9E0[2]].map(bf); const a = [...cs(), bf(p.pos[0]), bf(p.pos[2])];
    wait(10, 3); st({ B: true }, 3); for (let i = 0; i < 3; i++) st({ A: true }, 3); wait(50, 3); wait(100);
    if (Math.hypot(p.pos[0] + 44.8, p.pos[2] - 658.2) > 120) break;
    out.push([...a, bf(p.pos[0]), bf(p.pos[2]), ...cs()].join(' ')); } }
fs.writeFileSync('camcases.txt', out.join('\n') + '\n'); console.log(out.length, 'cases');
