// pat5.js -- Claude 2026-11-25: input patterns for the GPU scan + their fall-speed sequences from the exact engine (no collision after the claw).
//   node pat5.js flutter            -> pat.txt (id n vybits:frames ...), pat-desc.txt
//   node pat5.js check gpuout.txt   -> replays a sample of the GPU's clip lines on the full engine (with collision)
'use strict';
const S = require('./sim810.js'); const fs = require('fs'); const BM = S.BM; const w = S.mkWorld(); const F = Math.fround;
const bf = f => { const b = Buffer.alloc(4); b.writeFloatBE(f); return b.readUInt32BE(0); }, fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); };
const NUP = 44;
function patterns(kind) { const P = [];
  if (kind === 'flutter') { for (let K = 1; K <= 10; K++) P.push({ desc: `A held ${K === 10 ? 'the whole jump' : K + ' updates'}, no flutter`, inp: i => i === 0 ? { B: true } : (K === 10 || i <= K) ? { A: true } : {}, fr: i => 3 });
    for (const K of [1, 2, 3, 4, 6, 8]) for (let j = K + 2; j <= 16; j++) for (const H of [1, 2, 4, 8, 30]) P.push({ desc: `A held ${K}, flutter: A again on update ${j} held ${H === 30 ? 'to the end' : H}`, inp: i => i === 0 ? { B: true } : (i <= K || (i >= j && i < j + H)) ? { A: true } : {}, fr: i => 3 }); }
  if (kind === 'flutter') P.push({ desc: 'CONTROL: A held the whole jump, pause on update 20 (the known 177 spots)', inp: i => i === 0 ? { B: true } : { A: true }, fr: i => (i === 20 ? 2 : 3) });
  return P; }
function start(y0) { const p = new BM.Player(w, { map: 0x93, pos: [-47.468456, 0, 655.618774], yaw: 45, version: 'NTSC', cam: 0 }); p.step({}, 2); p.pos[1] = F(y0); return p; }
const kind = process.argv[2] === 'check' ? (process.argv[4] || 'flutter') : process.argv[2]; const P = patterns(kind);
if (process.argv[2] !== 'check') { const out = [], desc = [];
  P.forEach((pt, id) => { const p = start(-0.0869); const seq = []; for (let i = 0; i < NUP; i++) { const r = p.step(pt.inp(i), pt.fr(i)); if (i === 0) { if (r.tag !== 'AIR') throw new Error('claw did not land on the crack'); p.ghost = true; } seq.push(bf(r.vel[1]) + ':' + pt.fr(i)); }
    out.push(id + ' ' + NUP + ' ' + seq.join(' ')); desc.push(id + '\t' + pt.desc); });
  fs.writeFileSync('pat.txt', out.join('\n') + '\n'); fs.writeFileSync('pat-desc.txt', desc.join('\n') + '\n'); console.log(P.length, 'patterns'); }
else { // full engine with collision at the crack: claw onto the known crack, move to the crack under test (free flight is the same anywhere), then real steps
  const L = fs.readFileSync(process.argv[3], 'utf8').replace(/\r/g, '').trim().split('\n').filter(l => l[0] === 'C'); const step = Math.max(1, Math.floor(L.length / 80)); let n = 0, ok = 0;
  const runOne = (x, z, y0, pt) => { const p = start(y0); let res = 'none';
    for (let i = 0; i < NUP; i++) { const r = p.step(pt.inp(i), pt.fr(i)); if (i === 0) { p.pos[0] = x; p.pos[2] = z; p.tracker.unk1C[0] = x; p.tracker.unk1C[2] = z; if (p.tracker.unk28) { p.tracker.unk28[0] = x; p.tracker.unk28[2] = z; } p.fallStart[0] = x; p.fallStart[2] = z; continue; }
      if (r.held) continue; if (r.pos[0] !== x || r.pos[2] !== z) return 'none'; if (r.grounded) return r.pos[1] < -100 ? 'L' : 'none'; if (r.pos[1] < -125) return 'F'; } return res; };
  for (let i = 0; i < L.length; i += step) { const a = L[i].split(' '); const q = +a[5]; const got = runOne(fb(+a[1]), fb(+a[2]), q === 0 ? 0 : q * 0.004, P[+a[6]]); n++; if (got === a[7]) ok++; else if (n - ok < 5) console.log('differs', L[i], got); }
  console.log('checked', n, 'same in the full engine', ok); }
