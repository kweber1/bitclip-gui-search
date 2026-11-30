// palscan.js -- Claude 2026-11-29: PAL 810 clip scan in the simulator (bkuni engine, holdscan_pal.js). For every crack: final punch cancel with A held K updates (4..10)
// and ONE lag update (3 frames) on update k (none, 1..30). node palscan.js cracks.txt OUTPREFIX part parts   -> OUTPREFIX-part.txt lines: xb zb x z K k type at holds
'use strict';
const H = require('./holdscan_pal.js'); const fs = require('fs'); const fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); };
const L = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n'); const part = +process.argv[4], parts = +process.argv[5]; const out = fs.openSync(`${process.argv[3]}-${part}.txt`, 'w');
let n = 0, nc = 0, runs = 0; const t0 = Date.now();
for (let li = part; li < L.length; li += parts) { const a = L[li].trim().split(/\s+/); const x = fb(+a[0]), z = fb(+a[1]); n++;
  for (let K = 4; K <= 10; K++) { const base = H.run(x, z, 0, 1000 + K * 40); runs++;
    if (base.clip) { fs.writeSync(out, `${a[0]} ${a[1]} ${x} ${z} ${K} -1 ${base.type} ${base.at} ${base.holds}\n`); nc++; }
    const km = Math.min(30, (base.at === 99 ? 30 : base.at + 1));
    for (let k = 1; k <= km; k++) { const r = H.run(x, z, 0, 1000 + K * 40 + k + 1); runs++; if (r.clip) { fs.writeSync(out, `${a[0]} ${a[1]} ${x} ${z} ${K} ${k} ${r.type} ${r.at} ${r.holds}\n`); nc++; } } }
  if (n % 500 === 0) console.log(n, 'cracks', nc, 'clip lines', runs, 'runs', ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
console.log('DONE', n, 'cracks', nc, 'clip lines', runs, 'runs', ((Date.now() - t0) / 1000).toFixed(0) + 's'); fs.closeSync(out);
