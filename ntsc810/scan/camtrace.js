// camtrace.js -- Claude 2026-11-25: per-update trace of one lag punch cancel (Banjo x,z and the camera's inner values) for porting the state-0x11 camera to C
'use strict';
const R = require('./routesim.js'); const C = require('./camsim.js'); const { bf } = C;
const r = R.sim('tw-12', 'tw-20'); const { p, cam, st } = r; const show = (l) => console.log(l, bf(p.pos[0]), bf(p.pos[2]), p.pos[1].toFixed(3), '| cam pos', bf(cam.pos[0]), bf(cam.pos[2]), 'vel', cam.D9E0[0], cam.D9E0[2], 'rot', bf(cam.rot[1]), 'rv', cam.D9C8[1], 'st', cam.state, 'DB40', cam.DB40, 'DAE4', cam.DAE4, 'DAE5', cam.DAE5, 'vb', cam.vb && cam.vb.st, 'vp', bf(cam.vpYaw));
show('settled'); console.log('DAC0', cam.DAC0, 'DADC', cam.DADC, cam.DAE0, 'D9EC', cam.D9EC, cam.D9F0, 'D9D4', cam.D9D4, cam.D9D8);
for (let i = 0; i < 3; i++) { st({}, 3); show('wait3'); } st({ B: true }, 3); show('B'); for (let i = 0; i < 3; i++) { st({ A: true }, 3); show('A'); } for (let i = 0; i < 12; i++) { st({}, 3); show('w3 ' + i); }
let last = ''; for (let i = 0; i < 400; i++) { st({}, i < 38 ? 3 : 2); const k = [bf(cam.pos[0]), bf(cam.pos[2]), cam.D9E0[0], cam.D9E0[2], bf(cam.rot[1]), cam.D9C8[1]].join(' '); if (k !== last) { last = k; if (i % 20 === 0 || i > 150) show('u' + i); } }
show('end');
