// start81.js -- Claude 2026-11-25: new start (81.467071, 620.984802) facing 321.623992, camera yaw 164.339950 (from the user's console screenshot).
// Moves Banjo there from the state-18 savestate and lets the exact camera settle; prints the camera it settles to.
'use strict';
const C = require('./camsim.js'); const path = require('path'); const F = Math.fround; const { bf, fb } = C;
const A = C.load(path.join(__dirname, '..', '..', 'research', 'ntsc', 's38check', 'c810-state18.State')); const { p, cam } = A;
const st = (u, fr) => { const r = p.step(u, fr); p.cam = cam.update(p.camView(u), fr); return r; };
console.log('keys', Object.keys(p).join(' ')); console.log('cam keys', Object.keys(cam).join(' '));
for (let i = 0; i < 30; i++) st({}, 2); console.log('state 18:', p.pos, p.yaw, p.cam, bf(p.cam), 'campos', cam.pos);
p.pos[0] = F(81.467071); p.pos[2] = F(620.984802); st({ face: F(321.623992) }, 2);
for (let k = 0; k < 8; k++) { for (let i = 0; i < 100; i++) st({}, 2); console.log('new:', p.pos[0], p.pos[1], p.pos[2], p.yaw, 'cam', p.cam, bf(p.cam), 'campos', cam.pos && Array.from(cam.pos).map(v => v.toFixed(6)).join(' ')); }
console.log('wanted cam', bf(F(164.339950)), 'campos 351.360076 432.560729 -341.905456');
