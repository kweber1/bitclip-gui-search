// ledge.js -- ledge moves for the water launch search, played in the simulator (no emulator), PAL and NTSC.
//   node ledge.js <pal|ntsc> <template start csv> <out csv | -> <x> <y> <z> <facing> <camera angle> "<moves>" [trot=1]
// The typed values are Banjo STANDING still on the ledge (not in Talon Trot) and the camera's yaw. Moves are the page's tokens joined with _ :
//   P punch, J jump, JH jump with A held, B barge, BH barge with B held, F<dir> crouch-face, G<dir> sideways barge, GH<dir> the same with B held
//   (<dir> = U UR R DR D DL L UL). Each move is played with the same button timings as the emulator script (bk_ledge_moves.lua), then he is
// left alone until he stands still. Last comes the Talon Trot entry (Z, Z + C-Left, Z). Prints one JSON line: where he ends and whether he still
// stands on the ledge; with an out file it writes the search's start file for that end state.
'use strict';
const fs = require('fs'), path = require('path'); const [ver, tpl, out, X, Y, Z, FAC, CAMY, MOVES] = process.argv.slice(2); const F = Math.fround;
const D = path.join(__dirname, ver === 'ntsc' ? 'ntsc' : 'pal'); const SIM = require(path.join(D, 'tools', 'port76', 'sim76.js')), STP = require(path.join(D, 'tools', 'port76', 'stops76.js'));
const BM = require(path.join(D, 'bkmove.js')); const { Cam76, camFromHex } = require(path.join(D, 'tools', 'port76', 'cam76.js'));
const hx = v => { const b = Buffer.alloc(4); b.writeFloatBE(F(+v)); return b.toString('hex'); }, fh = h => Buffer.from(h, 'hex').readFloatBE(0);
const L = fs.readFileSync(tpl, 'utf8').replace(/\r/g, '').split('\n').filter(Boolean).slice(0, 12); const H = L[0].split(','); const ci = k => H.indexOf(k);
const BASE = 0x8037E310, A = { D948: 0x8037E318, pos: 0x8037E328, rot: 0x8037E338, D9A8: 0x8037E378, D9B8: 0x8037E388, D9C8: 0x8037E398, D9E0: 0x8037E3B0, DB78: 0x8037E548, DB84: 0x8037E554, DB90: 0x8037E560 };
const r0 = L[1].split(','); const B0 = ['x', 'y', 'z'].map(k => fh(r0[ci(k)])); const cm0 = r0[ci('cammod')];
const rd = (cm, a, i) => fh(cm.substr((a - BASE + 4 * i) * 2, 8)), wr = (cm, a, i, v) => { const o = (a - BASE + 4 * i) * 2; return cm.slice(0, o) + hx(v) + cm.slice(o + 8); };
// the template's camera, moved with Banjo and turned to the typed angle, speeds zero (as mkstart.js)
const cy = ((+CAMY % 360) + 360) % 360; const d = (cy - rd(cm0, A.rot, 1)) * Math.PI / 180, cs = Math.cos(d), sn = Math.sin(d); const rot = (x, z) => [x * cs + z * sn, -x * sn + z * cs]; const B1 = [+X, +Y, +Z]; let cm = cm0;
for (const k of ['D948', 'pos', 'DB78', 'DB84', 'DB90']) { const p = [0, 1, 2].map(i => rd(cm0, A[k], i)); if (p[0] === 0 && p[1] === 0 && p[2] === 0) continue; const [rx, rz] = rot(p[0] - B0[0], p[2] - B0[2]); cm = wr(cm, A[k], 0, B1[0] + rx); cm = wr(cm, A[k], 1, B1[1] + (p[1] - B0[1])); cm = wr(cm, A[k], 2, B1[2] + rz); }
for (const k of ['D9A8', 'D9B8']) { const [rx, rz] = rot(rd(cm0, A[k], 0), rd(cm0, A[k], 2)); cm = wr(cm, A[k], 0, rx); cm = wr(cm, A[k], 2, rz); }
for (const k of ['D9C8', 'D9E0']) for (let i = 0; i < 3; i++) cm = wr(cm, A[k], i, 0);
cm = wr(cm, A.rot, 1, cy);
SIM.worlds(); const gt = +r0[ci('gt')];
const P = new BM.Player(SIM.WB, { map: 0x76, pos: B1, vel: [0, 0, 0], yaw: +FAC, yawIdeal: +FAC, version: ver === 'ntsc' ? 'NTSC' : 'PAL', grounded: true, gtimer: gt + 1, abilities: { dive: false } });
const s = { P, cam: new Cam76(SIM.WC, camFromHex(cm)), bf62: false };
const DIR = { U: [0, 127], UR: [127, 127], R: [127, 0], DR: [127, -128], D: [0, -128], DL: [-128, -128], L: [-128, 0], UL: [-128, 127] };
// the emulator script works in frames; the game updates every 2nd frame and reads the pad of the frame before
const FR = []; const rep = (n, sx, sy, keys) => { for (let i = 0; i < n; i++) FR.push([sx, sy, keys]); }; let fcount = 0; const states = new Set();
const flush = () => { for (const f of FR) { fcount++; if (fcount % 2 === 0) { STP.update(s, f); states.add(P.state); } } FR.length = 0; };
const key = () => [P.pos[0], P.pos[2], P.yaw, P.state].join(',');
const settle = () => { let last = key(), same = 0, n = 0; while (same < 75 && n < 750) { STP.update(s, [0, 0, {}]); states.add(P.state); n++; const k = key(); if (k === last) same++; else { same = 0; last = k; } } };
for (let i = 0; i < 30; i++) STP.update(s, [0, 0, {}]);   // let the camera sit
let miny = P.pos[1];
for (const tok of String(MOVES || '').split('_').filter(Boolean)) {
  if (tok === 'P') rep(3, 0, 0, { B: 1 }); else if (tok === 'J') rep(3, 0, 0, { A: 1 }); else if (tok === 'JH') rep(30, 0, 0, { A: 1 });
  else if (tok === 'B') { rep(20, 0, 0, { Z: 1 }); rep(3, 0, 0, { Z: 1, B: 1 }); } else if (tok === 'BH') { rep(20, 0, 0, { Z: 1 }); rep(40, 0, 0, { Z: 1, B: 1 }); }
  else { const m = /^(GH|G|F)(U|UR|R|DR|D|DL|L|UL)$/.exec(tok); if (!m) { console.log(JSON.stringify({ error: 'bad move ' + tok })); process.exit(1); } const v = DIR[m[2]];
    rep(20, 0, 0, { Z: 1 }); rep(20, v[0], v[1], { Z: 1 }); rep(10, 0, 0, { Z: 1 }); if (m[1] === 'GH') rep(40, 0, 0, { Z: 1, B: 1 }); else if (m[1] === 'G') rep(3, 0, 0, { Z: 1, B: 1 }); }
  flush(); settle(); if (P.pos[1] < miny) miny = P.pos[1]; }
for (let i = 0; i < 150; i++) STP.update(s, [0, 0, {}]);
const stand = { x: P.pos[0], y: P.pos[1], z: P.pos[2], facing: P.yaw, state: P.state, standing: P.state === BM.S.IDLE && !!P.grounded && !P.inWater && !s.bf62, cam: s.cam.rot[1] };
// Talon Trot entry, as the search's emulator script does it: Z 21 frames, Z + C-Left 5, Z 53
// (Z + C-Left starts the Talon Trot and does not turn the camera, so those updates step the player and the camera without the camera-button logic)
const trotUpd = () => { P.cam = s.cam.vpYaw !== undefined ? s.cam.vpYaw : s.cam.rot[1]; P.step({ Z: true, Cl: true, sx: 0, sy: 0 }, 2); const pl = { pos: P.pos.slice(), yaw: P.yaw, floorY: P.floorY(), inWater: s.bf62, waterY: P.tracker.unk59 ? P.tracker.posY : P.pos[1], under: false }; s.cam.trigger(pl); s.cam.update(pl, 2); s.prevKeys = { Z: 1, Cl: 1 }; };
rep(21, 0, 0, { Z: 1 }); flush(); for (let f = 0; f < 5; f++) { fcount++; if (fcount % 2 === 0) trotUpd(); } rep(53, 0, 0, { Z: 1 }); flush();
for (let i = 0; i < 80 && P.state !== BM.S.TROT_IDLE; i++) STP.update(s, [0, 0, { Z: 1 }]);   // NTSC needs a few more updates of Z before the trot stands
const c = s.cam; let o = cm; for (const k of Object.keys(A)) if (c[k]) for (let i = 0; i < 3; i++) o = wr(o, A[k], i, c[k][i]);
const SC = { D974: 0x8037E344, D978: 0x8037E348, D97C: 0x8037E34C, D980: 0x8037E350, D984: 0x8037E354, D988: 0x8037E358, D98C: 0x8037E35C, D990: 0x8037E360, D994: 0x8037E364, D998: 0x8037E368, D99C: 0x8037E36C, D9A0: 0x8037E370, D9D4: 0x8037E3A4, D9D8: 0x8037E3A8, D9EC: 0x8037E3BC, D9F0: 0x8037E3C0, DB70: 0x8037E540, DB9C: 0x8037E56C };
for (const k of Object.keys(SC)) if (typeof c[k] === 'number' && isFinite(c[k])) o = wr(o, SC[k], 0, c[k]);   // the camera's own numbers (heights, distances, timers) as they are after the moves
const res = Object.assign({}, stand, { trot: { x: P.pos[0], y: P.pos[1], z: P.pos[2], yaw: P.yaw, state: P.state, cam: c.rot[1], campos: Array.from(c.pos) }, trotOK: P.state === BM.S.TROT_IDLE });
if (out && out !== '-' && stand.standing && res.trotOK) { const rows = L.slice(1).map(l => { const r = l.split(','); r[ci('x')] = hx(P.pos[0]); r[ci('y')] = hx(P.pos[1]); r[ci('z')] = hx(P.pos[2]); r[ci('yaw')] = hx(P.yaw); r[ci('yawI')] = hx(P.ideal); r[ci('vpyaw')] = hx(c.vpYaw !== undefined ? c.vpYaw : c.rot[1]); r[ci('cammod')] = o; return r.join(','); });
  fs.writeFileSync(out, [L[0]].concat(rows).join('\n') + '\n'); res.file = out; }
console.log(JSON.stringify(res));
