// startdoor.js -- Claude 2026-11-27: start already at the door (no full punch). node startdoor.js out.txt   (env C810_START, C810_NOFP=1)
'use strict';
const R = require('./routesim.js'); const C = require('./camsim.js'); const { bf } = C; const fs = require('fs');
const r = R.sim('', ''); const { p, cam } = r;
console.log('pos', p.pos[0], p.pos[1], p.pos[2], 'facing', p.yaw, 'cam yaw', p.cam, bf(p.cam), 'cam pos', Array.from(cam.pos).map(v => v.toFixed(6)).join(' '));
const d = Math.hypot(p.pos[0] + 44.8, p.pos[2] - 658.23);
fs.writeFileSync(process.argv[2], [bf(p.pos[0]), bf(p.pos[2]), bf(p.yaw), 0, d.toFixed(2), 'start', ...[cam.rot[1], cam.D9C8[1], cam.pos[0], cam.pos[2], cam.D9E0[0], cam.D9E0[2]].map(bf)].join(' ') + '\n');
