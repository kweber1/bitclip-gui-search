// holdscan_pal.js -- Claude 2026-11-29: PAL copy of holdscan.js (50 Hz: normal update 2 frames = 0.04 s, one lag update 3 frames = 0.06 s at kk)
// holdscan.js -- Claude 2026-11-25: which crack spots near the 810 door clip with the egg-lag punch cancel (A HELD THE WHOLE JUMP)?
//   node holdscan.js cracks.txt out.txt [part] [parts]
// For every crack: Banjo's claw update lands on it (3-frame update) from a floor of height y0 (every height found 3.5 units around it),
// A is held from the next update on and never let go, every update is 3 frames, and one update k (none, or 1..KMAX) is 2 frames (the pause).
// Runs the exact engine (bkuni Player, checked against BizHawk). Output: xbits zbits x z y0 k type endUpdate holds
'use strict';
const S = require('./sim810.js'); const fs = require('fs'); const path = require('path'); const BK = S.BK, BM = S.BM; const w = S.mkWorld();
const BSR = require(path.join(__dirname, '..', '..', 'engine', 'bksearch.js')); const clone = BSR.clone || null;
const F = Math.fround; const fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); };
const KMAX = +(process.env.KMAX || 30), YQ = 0.004, AH = +(process.env.AHOLD || 99);
function cl(P) { const Q = Object.assign(Object.create(Object.getPrototypeOf(P)), P); Q.pos = P.pos.slice(); Q.vel = P.vel.slice(); Q.zones = P.zones.slice(); Q.yawB = P.yawB.slice(); Q.keys = {}; for (const k in P.keys) Q.keys[k] = P.keys[k].slice(); Q.pk = Object.assign({}, P.pk); Q.timers = P.timers.slice(); Q.timersLast = P.timersLast.slice();
  Q.anim = Object.assign(Object.create(Object.getPrototypeOf(P.anim)), P.anim); Q.v = Object.assign({}, P.v); Q.flags = Object.assign({}, P.flags); Q.stick = Object.assign({}, P.stick); const t = P.tracker; Q.tracker = Object.assign(Object.create(Object.getPrototypeOf(t)), t); Q.tracker.unk1C = t.unk1C.slice(); Q.tracker.norm = t.norm.slice(); if (t.unk28) Q.tracker.unk28 = t.unk28.slice();
  Q.fallStart = P.fallStart.slice(); Q.dpos = P.dpos.slice(); if (P.wallN) Q.wallN = P.wallN.slice(); if (P.tvel) Q.tvel = P.tvel.slice(); return Q; }
const ahOf = (k) => (k >= 1000 ? Math.floor((k - 1000) / 40) : AH);   // k >= 1000: A held K = floor((k-1000)/40) updates, one 2-frame update at kk = (k-1000)%40 - 1 (-1 = none)
const fr = (k, i) => (k >= 1000 ? (i === ((k - 1000) % 40) - 1 ? 3 : 2) : k >= 200 ? ((i >= Math.floor((k - 201) / 25) + 1 && i < Math.floor((k - 201) / 25) + 1 + ((k - 201) % 25) + 1) ? 2 : 3) : k >= 100 ? (i < k - 100 ? 2 : 3) : (i === k ? 2 : 3));   // k >= 200: B in lag (3-frame claw), then A + Start: kk = k-200 = (s-1)*25 + N: N updates starting at update s are 2 frames (s = 1: the A update itself)   // k >= 100: the first k-100 updates (from the B / claw update) are 2 frames = unpause right before B
// free flight up to the last update whose result is still well above the floor: the same at every crack
const snaps = new Map();
// origin from which a 2-frame claw (facing 45) lands exactly on the known crack (-44.9949608, 658.092285)
let _o2 = null; function origin2() { if (_o2) return _o2; const cx = F(-44.9949608), cz = F(658.092285); const bf = f => { const b = Buffer.alloc(4); b.writeFloatBE(f); return b.readUInt32BE(0); }, fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); };
  const land = (ox, oz) => { const p = new BM.Player(w, { map: 0x93, pos: [ox, 0, oz], yaw: 45, version: 'PAL', cam: 0 }); p.step({}, 2); const r = p.step({ B: true }, 2); return [r.pos[0], r.pos[2], r.tag]; };
  let l = land(F(cx - 1.094), F(cz - 1.094)); const dx = l[0] - F(cx - 1.094), dz = l[1] - F(cz - 1.094); const x0 = bf(F(cx - dx)), z0 = bf(F(cz - dz));
  for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const ox = fb(x0 + a), oz = fb(z0 + b); l = land(ox, oz); if (l[0] === cx && l[1] === cz) { _o2 = [ox, oz]; return _o2; } }
  throw new Error('no 2-frame origin'); }
function snap(y0, k) { const key = y0 + '|' + k; let s = snaps.get(key); if (s) return s;
  const O = [-100.0, 600.0]; const p = new BM.Player(w, { map: 0x93, pos: [O[0], 0, O[1]], yaw: 45, version: 'PAL', cam: 0 }); p.step({}, 2); p.pos[1] = F(y0);
  let i = 0, prev = null;
  for (; i < 40; i++) { prev = cl(p); const r = p.step(i === 0 ? { B: true } : (i <= ahOf(k) ? { A: true } : {}), fr(k, i)); if (i > 3 && r.vel[1] < 0 && r.target[1] < 25) break; }
  s = { p: prev, i }; snaps.set(key, s); return s; }
function miss(x, z, y) { const t = new BK.Tracker({ mode: 2 }); t.unk1C = [x, y, z]; t.unk28 = [x, y, z]; t.update(w); return t.posX < -8000 ? null : t.posX; }
function run(x, z, y0, k) { const s = snap(y0, k); const p = cl(s.p); p.pos[0] = x; p.pos[2] = z; p.tracker.unk1C[0] = x; p.tracker.unk1C[2] = z; if (p.tracker.unk28) { p.tracker.unk28[0] = x; p.tracker.unk28[2] = z; } p.fallStart[0] = x; p.fallStart[2] = z;
  let holds = 0, maxrun = 0, runl = 0;
  for (let i = s.i; i < s.i + 14; i++) { const r = p.step(i <= ahOf(k) ? { A: true } : {}, fr(k, i));
    if (r.held) { holds++; runl++; if (runl > maxrun) maxrun = runl; continue; }
    if (r.pos[1] < -112 && r.pos[0] === x && r.pos[2] === z) { // through (or the forced standing frame just above -115: the next update decides)
      const r2 = p.step(i + 1 <= ahOf(k) ? { A: true } : {}, fr(k, i + 1)); if (r2.held || r2.pos[1] > r.pos[1]) return { clip: 0, at: i, holds };
      return { clip: 1, at: i, holds, type: (r.stateName === 'LANDING' || r2.stateName === 'LANDING' || r.grounded) ? 'L' : 'F', y: r.pos[1], vy: r2.vel[1] }; }
    if (!r.grounded && r.hits === 0 && r.pos[0] === x && r.pos[2] === z) { runl = 0; continue; }   // still falling free below the floor
    return { clip: 0, at: i, holds }; }
  return { clip: 0, at: 99, holds }; }
function heights(x, z) { const set = new Set(); for (let a = 0; a < 360; a += 4) for (const rr of [3.2, 3.5, 3.8]) { const ox = F(x - rr * Math.sin(a * Math.PI / 180)), oz = F(z - rr * Math.cos(a * Math.PI / 180)); const fy = miss(ox, oz, 5); if (fy == null || fy < -30 || fy > 30) continue; set.add(Math.round(fy / YQ)); }
  const q = [...set].sort((a, b) => a - b); if (!q.length) return []; const out = []; for (let v = q[0] - 1; v <= q[q.length - 1] + 1; v++) out.push(v); return q.length === 1 && q[0] === 0 ? [0] : out; }
if (require.main === module) {
  const L = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n'); const part = +(process.argv[4] || 0), parts = +(process.argv[5] || 1); const out = fs.openSync(process.argv[3], 'w'); let n = 0, nc = 0, t0 = Date.now(), stat = { flat: 0, slope: 0, runs: 0 };
  for (let li = part; li < L.length; li += parts) { const a = L[li].split(' '); const x = fb(+a[0]), z = fb(+a[1]); n++; const hs = heights(x, z); if (hs.length === 1) stat.flat++; else stat.slope++;
    for (const q of hs) { const y0 = q === 0 ? 0 : q * YQ; const base = run(x, z, y0, -1); stat.runs++; if (base.clip) { fs.writeSync(out, `${a[0]} ${a[1]} ${x} ${z} ${y0.toFixed(3)} -1 ${base.type} ${base.at} ${base.holds} ${base.y.toFixed(3)} ${base.vy.toFixed(1)}\n`); nc++; }
      for (let k = 1; k <= Math.min(KMAX, base.at + 1); k++) { const r = run(x, z, y0, k); stat.runs++; if (r.clip) { fs.writeSync(out, `${a[0]} ${a[1]} ${x} ${z} ${y0.toFixed(3)} ${k} ${r.type} ${r.at} ${r.holds} ${r.y.toFixed(3)} ${r.vy.toFixed(1)}\n`); nc++; } } }
    if (n % 2000 === 0) console.log(n, 'cracks', nc, 'clip lines', JSON.stringify(stat), ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
  console.log('done', n, 'cracks', nc, 'clip lines', JSON.stringify(stat), ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
module.exports = { run, snap, heights, miss };
