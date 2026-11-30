// replay810.js -- Claude 2026-11-30: one PAL 810 route of s37 (the GPU search) played update by update for the page's 3D viewer.
// The same float math as s37.cu (moveseq, twyaw, cfyaw, camnext), so every update lands on the same bits as the search.
//   node replay810.js <anchors file> "<route line from -hits.txt: ANCHOR | moves || final -> crack ...>" [out.json]
// Output: { trace: [[x, y, z, facing, state, vy, frames, phase], ...], stateNames, phases, end: {x, z, facing}, same: true|false }
// y is not modelled by the search (the floor there is flat): the page puts Banjo on the floor.
'use strict';
const fs = require('fs');
const F = Math.fround; const dv = new DataView(new ArrayBuffer(8));
const fbit = f => { dv.setFloat32(0, f); return dv.getUint32(0); }, bitf = u => { dv.setUint32(0, u >>> 0); return dv.getFloat32(0); };
const n64d = (h, l) => { dv.setUint32(0, h >>> 0); dv.setUint32(4, l >>> 0); return dv.getFloat64(0); };
const NP = [n64d(0x3ff00000, 0), n64d(0xbfc55554, 0xbc83656d), n64d(0x3f8110ed, 0x3804c2a0), n64d(0xbf29f6ff, 0xeea56814), n64d(0x3ec5dbdf, 0x0e314bfe)];
const NRPI = n64d(0x3fd45f30, 0x6dc9c883), NPIHI = n64d(0x400921fb, 0x50000000), NPILO = n64d(0x3e6110b4, 0x611a6263);
const DT = F(0.04), SC = F(F(0.04) / F(0.0333333)), K29 = F(0.29), CAMX = F(355.620117), CAMZ = F(-357.104492);
const ANGD = [90, 45, 0.009, 315, 270, 225, 179.991, 135].map(F), DN = ['U', 'UR', 'R', 'DR', 'D', 'DL', 'L', 'UL'];
const NROUND = d => d >= 0 ? Math.trunc(d + 0.5) : Math.trunc(d - 0.5);
function n64sinf(x) { const ix = fbit(x) | 0, xpt = (ix >> 22) & 0x1ff; let dx, xsq, poly, r, dn, n;
  if (xpt < 0xff) { dx = x; if (xpt >= 0xe6) { xsq = dx * dx; poly = ((NP[4] * xsq + NP[3]) * xsq + NP[2]) * xsq + NP[1]; r = dx + (dx * xsq) * poly; return F(r); } return x; }
  if (xpt < 0x136) { dx = x; dn = dx * NRPI; n = NROUND(dn); dn = n; dx = dx - dn * NPIHI; dx = dx - dn * NPILO; xsq = dx * dx; poly = ((NP[4] * xsq + NP[3]) * xsq + NP[2]) * xsq + NP[1]; r = dx + (dx * xsq) * poly;
    return (n & 1) === 0 ? F(r) : -F(r); } return 0; }
function n64cosf(x) { const ix = fbit(x) | 0, xpt = (ix >> 22) & 0x1ff; let dx, xsq, poly, r, dn, n;
  if (xpt < 0x136) { const ax = x < 0 ? -x : x; dx = ax; dn = dx * NRPI + 0.5; n = NROUND(dn); dn = n; dn -= 0.5; dx = dx - dn * NPIHI; dx = dx - dn * NPILO; xsq = dx * dx; poly = ((NP[4] * xsq + NP[3]) * xsq + NP[2]) * xsq + NP[1]; r = dx + (dx * xsq) * poly;
    return (n & 1) === 0 ? F(r) : -F(r); } return 0; }
const gdeg = yaw => F(yaw * (3.141592654 / 180.0));
const upd = (v, t) => { const d = F(F(t * K29) - F(v * K29)); return F(v + F(d * SC)); };
const ATAB = new Uint16Array(10001); for (let i = 0; i <= 10000; i++) { const a = F(i * 90.0 / 10000 * Math.PI / 180); ATAB[i] = Math.trunc(F(F(Math.sin(a)) * F(65535))); }
function ml_acosf(x) { let lo = 0, up = 10000, idx = 10000; const xa = x >= 0 ? x : -x; const t = Math.trunc(xa * 65535.0) & 0xffff;
  while (up - lo >= 2 && t !== ATAB[idx]) { idx = (up + lo) >> 1; if (t < ATAB[idx]) up = idx; else lo = idx; } return F(idx * 90.0 / 10000.0); }
function yawTowards(vx, vz) { const h = F(Math.sqrt(F(F(vz * vz) + F(vx * vx)))); if (h < 0.01) return null; let a = ml_acosf(F(vx / h)); if (vz < 0) a = F(180 - a); if (vx < 0) a = F(360 - a); return a; }
const nrmA = a => { if (a >= 360) a = F(a - 360); if (a < 0) a = F(a + 360); return a; };
const camyaw = (x, z) => { const y = yawTowards(F(CAMX - x), F(CAMZ - z)); return y === null ? 0 : y; };
function camnext(prev, x, z) { const t = camyaw(x, z); const d = (fbit(t) | 0) - (fbit(prev) | 0); if (d >= -2 && d <= 2) return prev; let u = fbit(t); u = t > prev ? u - 2 : u + 2; return bitf(u); }
const cfyaw = (cam, d) => nrmA(F(F(cam + ANGD[d]) + 90.0));
function twyaw(y, t) { let e = nrmA(F(y + 180)); const d = F(t > 0 ? 3.6 : -3.6); for (let i = 0; i < Math.abs(t); i++) e = nrmA(F(e + d)); return nrmA(F(e + 180)); }
const MV = { P: 0, C1: 1, PZ: 2, BT: 3, BR: 4, BH: 5, Plag: 6, C1lag: 7, PZlag: 8, BTlag: 9, BRlag: 10, BHlag: 11 }, MVN0 = ['Punch', 'Punch cancel', 'Punch + Z', 'Tapped barge', 'Barge-release', 'Barge, B held'], MVN = MVN0.concat(MVN0.map(n => n + ' (all in lag)'));
// per-update displacement of one move (s37.cu moveseq); also returns the state of each update for the viewer
function moveseq(yaw, mv) { const DX = [], DZ = [], ST = []; let vx = 0, vz = 0; const lag = mv >= 6; if (lag) mv -= 6; const dt = lag ? F(0.06) : DT, sc = lag ? F(F(0.06) / F(0.0333333)) : SC; const NP = lag ? 13 : 19;   // s37.cu: lag moves 2026-11-30
  const updS = (v, t) => F(v + F(F(F(t * K29) - F(v * K29)) * sc)); const a = gdeg(yaw); const sn = n64sinf(a), cs = n64cosf(a); const tx = F(160 * sn), tz = F(160 * cs);
  const STP = (TX, TZ, s) => { vx = updS(vx, TX); vz = updS(vz, TZ); DX.push(F(vx * dt)); DZ.push(F(vz * dt)); ST.push(s); if (Math.abs(vx) < 1e-4) vx = 0; if (Math.abs(vz) < 1e-4) vz = 0; };
  if (mv === 0 || mv === 1) { const N = mv === 1 ? 1 : (lag ? 40 : 60); for (let i = 1; i <= N; i++) { if (i <= NP) STP(tx, tz, 'PUNCH'); else STP(0, 0, 'PUNCH'); } return { DX, DZ, ST }; }
  let crouch = 1;
  if (mv === 2) { for (let i = 0; i < NP; i++) STP(tx, tz, 'PUNCH'); for (let i = 0; i < (lag ? 9 : 14); i++) STP(0, 0, 'PUNCH'); }
  else { const BT = [500, 500, 500, 500, 500, 500, 420, 340, 260, 180, 180, 180, 180, 0, 0, 0, 0, 0, 0, 0, 0], BH = [850, 850, 850, 850, 850, 850, 850, 850, 770, 690, 610, 530, 450, 370, 290, 210, 130, 130, 130, 130, 0, 0, 0, 0, 0, 0, 0, 0];
    const BTL = [500, 500, 500, 500, 500, 420, 340, 260, 180, 180, 180, 0, 0, 0, 0, 0], BHL = [850, 850, 850, 850, 850, 850, 770, 690, 610, 530, 450, 370, 290, 210, 130, 130, 130, 0, 0, 0, 0, 0];
    let S, set0, tail = 0; if (mv === 5) { S = lag ? BHL : BH; set0 = 850; } else { S = lag ? BTL : BT; set0 = 500; } if (mv === 4) { crouch = 0; tail = lag ? 40 : 60; }
    vx = F(F(set0) * sn); vz = F(F(set0) * cs); for (const T0 of S) { const T = F(T0); STP(F(T * sn), F(T * cs), 'BEAK_BARGE'); } for (let i = 0; i < tail; i++) STP(0, 0, 'BEAK_BARGE'); }
  if (crouch) { STP(0, 0, 'CROUCH'); const V0 = F(Math.sqrt(F(F(vx * vx) + F(vz * vz)))); const ty = yawTowards(vx, vz);
    STP(0, 0, 'CROUCH'); let s2 = 0, c2 = 0; if (ty !== null) { const b = gdeg(ty); s2 = n64sinf(b); c2 = n64cosf(b); }
    let tm = F(0.7); for (let k = 0; k < 80; k++) { tm = F(tm - dt); if (tm < 0) tm = 0; let T = ty !== null ? F(F(tm / F(0.3)) * V0) : 0; if (T > V0) T = V0; STP(F(T * s2), F(T * c2), 'CROUCH'); } }
  return { DX, DZ, ST }; }
// ---- the route
const [anchF, line, outF] = process.argv.slice(2);
const m0 = /^\s*(\S+)\s*\|\s*(.*?)\s*->\s*crack\s+(\S+)\s+(\S+)\s+facing\s+(\S+)/.exec(line); if (!m0) { console.log(JSON.stringify({ error: 'not a route line' })); process.exit(0); }
let A = null; for (const l of fs.readFileSync(anchF, 'utf8').split('\n')) { const t = l.trim().split(/\s+/); if (t[0] === m0[1] && t.length >= 5) { A = t; break; } }
if (!A) { console.log(JSON.stringify({ error: 'start ' + m0[1] + ' is not in ' + anchF })); process.exit(0); }
let x = bitf(+A[1]), z = bitf(+A[2]), y = bitf(+A[3]), cam = bitf(+A[4]);
const names = ['IDLE', 'PUNCH', 'BEAK_BARGE', 'CROUCH', 'TWIRL', 'FALL'], sid = n => names.indexOf(n);
const tr = [], phases = ['Start: ' + m0[1]]; const rec = (s, fr = 2) => tr.push([+x.toFixed(4), null, +z.toFixed(4), +y.toFixed(3), sid(s), 0, fr, phases.length - 1]);
rec('IDLE');
const T = m0[2].split(/\s+/).filter(t => t && t !== '||' && t !== '-');
for (const tok of T) { let mt;
  if ((mt = /^tw(l?)([+-]\d+)\+pause$/.exec(tok))) { const lag = !!mt[1], t = +mt[2]; phases.push('Twirl ' + (lag ? 'in lag ' : '') + (t > 0 ? 'left ' : 'right ') + Math.abs(t) + ', then the pause buffer'); let e = nrmA(F(y + 180)); const st = lag ? F(90 * F(0.06)) : F(3.6), d = t > 0 ? st : F(-st);   // s37.cu twyaw (lag twirls 2026-11-30)
    for (let k = 0; k < Math.abs(t); k++) { e = nrmA(F(e + d)); y = nrmA(F(e + 180)); rec('TWIRL', lag ? 3 : 2); } }
  else if ((mt = /^cf(\w+)$/.exec(tok))) { phases.push('Crouch, face ' + mt[1]); y = cfyaw(cam, DN.indexOf(mt[1])); for (let k = 0; k < 6; k++) rec('CROUCH'); }
  else { const fin = /\(final\)$/.test(tok), mn = tok.replace('(final)', ''), mv = MV[mn]; if (mv === undefined) { console.log(JSON.stringify({ error: 'unknown move ' + tok })); process.exit(0); }
    phases.push((fin ? 'Final ' + MVN[mv].toLowerCase() : MVN[mv])); const q = moveseq(y, mv); for (let k = 0; k < q.DX.length; k++) { x = F(x + q.DX[k]); z = F(z + q.DZ[k]); rec(q.ST[k], mv >= 6 ? 3 : 2); } cam = camnext(cam, x, z); if (!fin) for (let k = 0; k < 4; k++) rec('IDLE'); } }
phases.push('On the crack: falls through'); for (let k = 0; k < 20; k++) tr.push([+x.toFixed(4), null, +z.toFixed(4), +y.toFixed(3), sid('FALL'), 0, 2, phases.length - 1]);
const same = x === F(+m0[3]) && z === F(+m0[4]);
const out = { trace: tr, stateNames: Object.fromEntries(names.map((n, i) => [i, n])), phases, end: { x, z, facing: y }, same, crack: [+m0[3], +m0[4]] };
if (outF) fs.writeFileSync(outF, JSON.stringify(out)); console.log(JSON.stringify({ updates: tr.length, end: out.end, same }));
