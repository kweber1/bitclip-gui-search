// camfilter.js -- Claude 2026-11-25: replay search candidates (hits2-*.txt) with the exact camera; keep the ones whose final cancel really clips.
//   node camfilter.js hits2-file out.txt [part parts]
'use strict';
const R = require('./routesim.js'); const fs = require('fs'); const C = require('./camsim.js'); const { bf } = C;
const L = fs.readFileSync(process.argv[2], 'utf8').replace(/\r/g, '').trim().split('\n'); const part = +(process.argv[4] || 0), parts = +(process.argv[5] || 1);
const pretok = (p) => p.startsWith('TOK:') ? p.slice(4).replace(/,/g, ' ') : p.split('_+_').map(s => { const w = s.split('_'); return w[0] === 'twirl' ? 'tw' + (w[1] === 'left' ? '+' : '-') + w[2] : w[0] === 'crouch' ? 'cr' + w[2] : w[0] === 'barge' ? (w[1] === 'lag' ? 'bg' : 'bgn') : w[0] === 'punch' ? (w[1] === 'lag' ? 'fp' : 'fpn') : ''; }).filter(Boolean).join(' ');
const seen = new Set(); const out = []; let n = 0, good = 0;
L.forEach((l, li) => { const p = l.split('|').map(s => s.trim()); const pre = pretok(p[1]); const toks = p[3].replace(/\(cam[+-]\d\)/g, ''); const key = pre + '|' + toks; if (seen.has(key)) return; seen.add(key); if ((seen.size - 1) % parts !== part) return; n++;
  const r = R.sim(pre, toks); const q = r.p; // final: eggs do not move Banjo; B in lag, A held, pause's normal frame on update 20
  let res = 'no clip', land = null; for (let i = 0; i < 40; i++) { const s = q.step(i === 0 ? { B: true } : { A: true }, i === 20 ? 2 : 3); if (i === 0) land = [bf(s.pos[0]), bf(s.pos[2]), s.tag, s.pos[0], s.pos[2]]; if (i > 3 && s.pos[1] < -118 && !s.held) { res = 'CLIP'; break; } if (i > 3 && s.grounded && s.pos[1] > -30) break; }
  const last = r.rows[r.rows.length - 1]; const line = `${res}\t${p[0]}\t${pre}\t${toks}\tbefore final: ${last.xb} ${last.zb} facing ${last.yb} (${last.x.toFixed(6)}, ${last.z.toFixed(6)}, ${last.yaw.toFixed(6)})\tlands ${land[0]} ${land[1]} (${land[3]}, ${land[4]}) ${land[2]}`;
  out.push(line); if (res === 'CLIP') { good++; console.log(line); } });
fs.writeFileSync(process.argv[3], out.join('\n') + '\n'); console.log('sequences', n, 'clip with the real camera', good);
