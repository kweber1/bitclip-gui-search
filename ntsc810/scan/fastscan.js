// fastscan.js -- Claude 2026-11-25: quick pass over every crack (collision resolver called directly, results kept per crack), then the
// full Player (holdscan.run) confirms every hit.   node fastscan.js cracks.txt out.txt part parts
'use strict';
const H = require('./holdscan.js'); const S = require('./sim810.js'); const fs = require('fs'); const BK = S.BK; const w = S.mkWorld(); const F = Math.fround;
const fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); }; const KMAX = +(process.env.KMAX || 30), YQ = 0.004, YSTEP = +(process.env.YSTEP || 4);
const DT3 = F(0.05), DT2 = F(Math.min(2 * (1.0 / 60), 0.05)), G = F(-2700), TERM = F(-4000);
const free = new Map(); function freeOf(y0, k) { const key = y0 + '|' + k; let s = free.get(key); if (!s) { const q = H.snap(y0, k); s = { y: q.p.pos[1], vy: q.p.vel[1], i: q.i, ok: q.p.state === 0x2F || true }; free.set(key, s); } return s; }
function fast(x, z, y0, k, memo) { const s = freeOf(y0, k); let y = s.y, vy = s.vy, hc = 0, holds = 0;
  for (let i = s.i; i < s.i + 14; i++) { const dt = i === k ? DT2 : DT3; vy = F(vy + F(dt * G)); if (vy < TERM) vy = TERM; const tg = F(y + F(vy * dt)); const key = y + '|' + tg + '|' + hc; let r = memo.get(key);
    if (!r) { const p = BK.predict(w, [x, y, z], [x, tg, z], { grounded: false, tracker: new BK.Tracker({ mode: 2 }), hold_counter: hc, height: 80, radius: 35, d238: [0, F(tg - y), 0] }); r = { held: p.held, hits: p.hits, g: p.grounded, hc: p.hold_counter_after, y: p.result[1], same: p.result[0] === x && p.result[2] === z }; memo.set(key, r); }
    if (r.held) { holds++; hc = r.hc; continue; }
    if (!r.same) return { clip: 0, at: i, holds };
    if (r.g) { if (r.y < -100) return { clip: 1, at: i, holds, type: 'L' }; return { clip: 0, at: i, holds }; }
    y = r.y; hc = r.hc; if (y < -125) return { clip: 1, at: i, holds, type: 'F' }; }
  return { clip: 0, at: 99, holds }; }
const L = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n'); const part = +(process.argv[4] || 0), parts = +(process.argv[5] || 1); const out = fs.openSync(process.argv[3], 'w'); let n = 0, nc = 0, nf = 0, t0 = Date.now(), np = 0, flat = 0;
for (let li = part; li < L.length; li += parts) { const a = L[li].split(' '); const x = fb(+a[0]), z = fb(+a[1]); n++; let hs = H.heights(x, z); if (hs.length === 1) flat++; else hs = hs.filter((q, j) => j % YSTEP === 0);
  const memo = new Map(); let any = false, best = 0;
  for (const q of hs) { const y0 = q === 0 ? 0 : q * YQ; const base = fast(x, z, y0, -1, memo); if (base.holds > best) best = base.holds; const res = [[-1, base]];
    for (let k = 1; k <= Math.min(KMAX, base.at + 1); k++) { const r = fast(x, z, y0, k, memo); if (r.holds > best) best = r.holds; res.push([k, r]); }
    for (const [k, r] of res) if (r.clip) { nf++; const c = H.run(x, z, y0, k); if (c.clip) { any = true; nc++; fs.writeSync(out, `${a[0]} ${a[1]} ${x} ${z} ${y0.toFixed(3)} ${k} ${c.type} ${c.at} ${c.holds} ${c.y.toFixed(3)} ${c.vy.toFixed(1)}\n`); } else fs.writeSync(out, `# fast-only ${a[0]} ${a[1]} ${y0.toFixed(3)} ${k} ${r.type}\n`); } }
  np += memo.size; if (n % 500 === 0) console.log(n, 'cracks', flat, 'flat', nf, 'fast hits', nc, 'confirmed lines', (np / n).toFixed(0), 'tests per crack', ((Date.now() - t0) / n).toFixed(1) + ' ms per crack'); }
console.log('done', n, 'cracks', flat, 'flat', nf, 'fast hits', nc, 'confirmed lines', ((Date.now() - t0) / 1000).toFixed(0) + 's');
