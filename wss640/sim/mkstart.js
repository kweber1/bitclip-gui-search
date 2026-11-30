// mkstart.js -- make a start file for the water launch search from typed values (no emulator).
//   node mkstart.js <template start csv> <out csv> <x> <y> <z> <facing> <camera angle>
// The values are Banjo standing still in Talon Trot on the ledge (where the search's inputs begin) and the camera's yaw (the practice
// ROM's camera RY). Everything else comes from the template start (a real trace): the camera is the template's camera moved with Banjo
// and turned to the typed angle, with its speeds set to zero (a settled camera). The same file serves PAL and NTSC.
'use strict';
const fs = require('fs'); const [tpl, out, X, Y, Z, FAC, CAMY] = process.argv.slice(2); const F = Math.fround;
const hx = v => { const b = Buffer.alloc(4); b.writeFloatBE(F(+v)); return b.toString('hex'); }, fh = h => Buffer.from(h, 'hex').readFloatBE(0);
const L = fs.readFileSync(tpl, 'utf8').replace(/\r/g, '').split('\n').filter(Boolean).slice(0, 12); const H = L[0].split(','); const ci = k => H.indexOf(k);
const BASE = 0x8037E310, A = { D948: 0x8037E318, pos: 0x8037E328, rot: 0x8037E338, D9A8: 0x8037E378, D9B8: 0x8037E388, D9C8: 0x8037E398, D9E0: 0x8037E3B0, DB78: 0x8037E548, DB84: 0x8037E554, DB90: 0x8037E560 };
const r0 = L[1].split(','); const B0 = ['x', 'y', 'z'].map(k => fh(r0[ci(k)])); let cm0 = r0[ci('cammod')];
const rd = (cm, a, i) => fh(cm.substr((a - BASE + 4 * i) * 2, 8)), wr = (cm, a, i, v) => { const o = (a - BASE + 4 * i) * 2; return cm.slice(0, o) + hx(v) + cm.slice(o + 8); };
const d = (+CAMY - rd(cm0, A.rot, 1)) * Math.PI / 180, cs = Math.cos(d), sn = Math.sin(d); const rot = (x, z) => [x * cs + z * sn, -x * sn + z * cs]; const B1 = [+X, +Y, +Z];
let cm = cm0;
for (const k of ['D948', 'pos', 'DB78', 'DB84', 'DB90']) { const p = [0, 1, 2].map(i => rd(cm0, A[k], i)); if (p[0] === 0 && p[1] === 0 && p[2] === 0) continue; const [rx, rz] = rot(p[0] - B0[0], p[2] - B0[2]); cm = wr(cm, A[k], 0, B1[0] + rx); cm = wr(cm, A[k], 1, B1[1] + (p[1] - B0[1])); cm = wr(cm, A[k], 2, B1[2] + rz); }
for (const k of ['D9A8', 'D9B8']) { const [rx, rz] = rot(rd(cm0, A[k], 0), rd(cm0, A[k], 2)); cm = wr(cm, A[k], 0, rx); cm = wr(cm, A[k], 2, rz); }
for (const k of ['D9C8', 'D9E0']) for (let i = 0; i < 3; i++) cm = wr(cm, A[k], i, 0);
cm = wr(cm, A.rot, 1, ((+CAMY % 360) + 360) % 360);
const same = +X === B0[0] && +Y === B0[1] && +Z === B0[2];
const rows = L.slice(1).map(l => { const r = l.split(','); if (!same) { r[ci('x')] = hx(X); r[ci('y')] = hx(Y); r[ci('z')] = hx(Z); } r[ci('yaw')] = hx(FAC); r[ci('yawI')] = hx(FAC); r[ci('vpyaw')] = hx(((+CAMY % 360) + 360) % 360); r[ci('cammod')] = cm; return r.join(','); });
fs.writeFileSync(out, [L[0]].concat(rows).join('\n') + '\n'); console.log('start file: ' + out);
