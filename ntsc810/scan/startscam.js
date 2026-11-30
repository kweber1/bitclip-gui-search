// startscam.js -- Claude 2026-11-25: add the exact camera state after the turn + full punch to a starts file (for route810d search2)
//   node startscam.js starts81.txt starts81cam.txt      (set C810_START for a start other than state 18)
'use strict';
const R = require('./routesim.js'); const C = require('./camsim.js'); const { bf } = C; const fs = require('fs');
const pretok = (p) => p.startsWith('TOK:') ? p.slice(4).replace(/,/g, ' ') : p.split('_+_').map(s => { const w = s.split('_'); return w[0] === 'twirl' ? 'tw' + (w[1] === 'left' ? '+' : '-') + w[2] : w[0] === 'crouch' ? 'cr' + w[2] : w[0] === 'barge' ? (w[1] === 'lag' ? 'bg' : 'bgn') : w[0] === 'punch' ? (w[1] === 'lag' ? 'fp' : 'fpn') : ''; }).filter(Boolean).join(' ');
const out = []; let diff = 0;
for (const l of fs.readFileSync(process.argv[2], 'utf8').trim().split('\n')) { const a = l.split(/\s+/); const r = R.sim(pretok(a[5]), ''); const { p, cam } = r;
  if (bf(p.pos[0]) !== +a[0] || bf(p.pos[2]) !== +a[1] || bf(p.yaw) !== +a[2]) { diff++; a[0] = bf(p.pos[0]); a[1] = bf(p.pos[2]); a[2] = bf(p.yaw); }
  out.push([...a, ...[cam.rot[1], cam.D9C8[1], cam.pos[0], cam.pos[2], cam.D9E0[0], cam.D9E0[2]].map(bf)].join(' ')); }
fs.writeFileSync(process.argv[3], out.join('\n') + '\n'); console.log(out.length, 'starts,', diff, 'where the exact route sim ends the punch somewhere else than the starts file (replaced)');
