// verify.js -- Claude 2026-11-25: replay a route on the exact engine (bkuni Player) and try the final egg-lag punch cancel.
//   node verify.js xbits zbits yawbits  yawbits:n [yawbits:n ...]  final:yawbits  [k list, default 20]
'use strict';
const S = require('./sim810.js'); const BM = S.BM; const w = S.mkWorld();
const fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); }, bf = f => { const b = Buffer.alloc(4); b.writeFloatBE(f); return b.readUInt32BE(0); };
const a = process.argv.slice(2); const x = fb(+a[0]), z = fb(+a[1]), yaw = fb(+a[2]); const runs = a.slice(3).filter(s => /^\d+:\d+$/.test(s)).map(s => s.split(':').map(Number)); const fin = +a.find(s => s.startsWith('final:')).slice(6);
const LAG = !!process.env.LAGC;
const ks = a.filter(s => /^k/.test(s)).map(s => +s.slice(1)); if (!ks.length) ks.push(20);
function clone(P) { return require('./holdscan.js'); }
const p = new BM.Player(w, { map: 0x93, pos: [x, 0, z], yaw, version: 'NTSC', cam: 0 }); for (let i = 0; i < 5; i++) p.step({}, 2);
console.log(`start (${p.pos[0].toFixed(6)}, ${p.pos[1].toFixed(6)}, ${p.pos[2].toFixed(6)}) bits ${bf(p.pos[0])} ${bf(p.pos[2])}`);
let ok = true;
runs.forEach(([yb, n], ri) => { p.step({ face: fb(yb) }, 2); p.step({}, 2);
  for (let c = 0; c < n; c++) { const r = p.step({ B: true }, LAG ? 3 : 2); if (r.tag !== 'GROUND') { console.log(`  run ${ri + 1} cancel ${c + 1}: claw update is ${r.tag} at (${r.pos[0]}, ${r.pos[2]})`); ok = false; }
    for (let i = 0; i < 3; i++) p.step({ A: true }, LAG ? 3 : 2); let still = 0, g = 0; while (still < 12 && g++ < 200) { const q = p.step({}, 2); still = (q.state === 1 && q.grounded) ? still + 1 : 0; } }
  console.log(`run ${ri + 1}: facing ${p.yaw.toFixed(6)} (${bf(p.yaw)}), ${n} cancel${n > 1 ? 's' : ''} -> (${p.pos[0].toFixed(6)}, ${p.pos[1].toFixed(6)}, ${p.pos[2].toFixed(6)}) bits ${bf(p.pos[0])} ${bf(p.pos[2])} state ${p.state}`); });
p.step({ face: fb(fin) }, 2); p.step({}, 2);
const H = require('./holdscan.js'); const BS = require('path'); 
// final: B (3 frames), A held the whole time, all 3-frame updates, one 2-frame update at k
const snapshot = JSON.stringify; const base = p;
for (const k of ks) { const q = Object.assign(Object.create(Object.getPrototypeOf(base)), base); // fresh copy through the scan's cloner
  const P2 = require('./holdscan.js'); const cl = require('../../engine/bksearch.js').clone; const pp = cl ? cl(base) : q; const dep = []; let res = 'no clip';
  for (let i = 0; i < 40; i++) { const r = pp.step(i === 0 ? { B: true } : { A: true }, i === k ? 2 : 3); if (i === 0) console.log(`final claw (k ${k}): lands (${r.pos[0]}, ${r.pos[1].toFixed(6)}, ${r.pos[2]}) bits ${bf(r.pos[0])} ${bf(r.pos[2])} ${r.tag}`);
    if (r.held || r.pos[1] < -60) dep.push(`${i}:${r.held ? 'held' : r.tag}@${r.target[1].toFixed(2)}`);
    if (i > 3 && r.pos[1] < -118 && !r.held) { res = `CLIP at update ${i}, state ${r.stateName}, y ${r.pos[1].toFixed(3)}`; break; } if (i > 3 && r.grounded && r.pos[1] > -30) { res = `no clip (back on the floor at update ${i})`; break; } }
  console.log(`  pause on update ${k}: ${res}   [${dep.join(' ')}]`); }
