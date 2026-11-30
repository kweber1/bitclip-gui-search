// fitq.js -- Claude 2026-11-21: model 2 on still views (frames2.json) + moving / action frames from the console test queue (qpack\*.json.gz)
//   node fitq.js report|fit SECS [qpack dir]     env PJ (costs in), OUT (costs out), PRED=1 (sound from the VI rule + its length) else measured sound windows
'use strict'; const fs = require('fs'), zlib = require('zlib'), path = require('path'); const M = require('./model2.js'), PJ = require('./pipe.js');
const cmd = process.argv[2], QD = process.argv[4] || '/mnt/user-data/uploads/banjo/mods/sc64-crack-brute/sc64-pal-lagmap/qpack';
const c2 = JSON.parse(fs.readFileSync(process.env.PJ || 'pipe2.json')); let P = M.NAMES.map((n, i) => c2.costs[n] !== undefined ? c2.costs[n] : M.START[i]);
const PRED = process.env.PRED === '1', opt = { ring: true, pred: PRED }, SUB = +(process.env.SUB || 12), WQ = +(process.env.WQ || 1), WR = +(process.env.WR || 0.5);
const sets = [];
if (process.env.NOSTILL !== '1') for (const r of JSON.parse(fs.readFileSync('frames2.json', 'utf8'))) { if (!r.frames.length) continue; for (const q of r.frames) { q.av = q.head + (((q.vi0 + 1) & 1) ? 0 : 20); }
  sets.push({ kind: 'still', map: r.map, style: 'still:' + r.view, Ef: Float64Array.from(r.E), fl: PJ.classFlags(r.classes), frames: r.frames, w: 1 }); }
if (fs.existsSync(QD)) for (const f of fs.readdirSync(QD).filter(f => f.endsWith('.json.gz')).sort()) { const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(QD, f))));
  for (const q of j.frames) { q.aud = q.aud || []; sets.push({ kind: 'move', map: j.map, style: j.style, tag: j.tag, Ef: Float64Array.from(q.E), fl: PJ.classFlags(q.classes), frames: [q], w: WQ }); } }
for (const s of sets) { const f = s.frames.slice().sort((a, b) => a.head - b.head); s.sub = f.length <= SUB ? f : Array.from({ length: SUB }, (_, i) => f[Math.floor(i * (f.length - 1) / (SUB - 1))]); }
const one = (s, q, P) => { const o = PRED ? { head: q.head, cpu: q.cpu, av: q.av, audms: q.audms === null ? undefined : q.audms } : { head: q.head, cpu: q.cpu, aud: q.aud }; return M.sim(s.Ef, s.fl, o, P, opt); };
// group moving frames per console run so every run counts like one still view
const groups = {}; for (const s of sets) { const k = s.kind === 'still' ? 'still|' + s.map + '|' + s.style : 'move|' + s.tag; (groups[k] = groups[k] || []).push(s); }
const G = Object.entries(groups);
const loss = (P, full) => { let t = 0, n = 0; for (const [k, ss] of G) { let a = 0, c = 0; for (const s of ss) for (const q of (full ? s.frames : s.sub)) { const m = one(s, q, P); a += (m.dp - q.dp) ** 2 + WR * (m.rsp - q.rsp) ** 2; c++; } if (!c) continue; t += (k.startsWith('move') ? WQ : 1) * a / c; n += k.startsWith('move') ? WQ : 1; } return t / n; };
const report = (P) => { const by = {}; const all = { still: [], move: [] };
  for (const [k, ss] of G) { const kind = k.split('|')[0]; for (const s of ss) for (const q of s.frames) { const m = one(s, q, P); const key = kind === 'still' ? 'still ' + s.map : s.style + ' ' + s.map; (by[key] = by[key] || []).push([m.dp - q.dp, m.rsp - q.rsp]); all[kind].push(m.dp - q.dp); } }
  const st = (v) => { v = v.slice().sort((a, b) => a - b); const rms = Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length); return 'n ' + String(v.length).padStart(5) + ' median ' + v[v.length >> 1].toFixed(2).padStart(6) + ' rms ' + rms.toFixed(2) + ' |err| 90% ' + v.map(Math.abs).sort((a, b) => a - b)[Math.floor(v.length * 0.9)].toFixed(2); };
  if (process.env.V) for (const k of Object.keys(by).sort()) console.log((k + '            ').slice(0, 16), 'dp', st(by[k].map(x => x[0])), '| rsp', st(by[k].map(x => x[1])));
  const sty = {}; for (const k of Object.keys(by)) { const s = k.split(' ')[0]; (sty[s] = sty[s] || []).push(...by[k].map(x => x[0])); }
  for (const s of Object.keys(sty).sort()) console.log('style', (s + '          ').slice(0, 10), st(sty[s]));
  for (const k of ['still', 'move']) if (all[k].length) console.log('ALL', k, st(all[k])); };
console.log('groups', G.length, 'still', sets.filter(s => s.kind === 'still').length, 'moving frames', sets.filter(s => s.kind === 'move').length);
if (cmd === 'report') report(P);
if (cmd === 'fit') { const secs = +(process.argv[3] || 60), t0 = Date.now(); const FIX = new Set((process.env.FIX || 'rdp_load_us,rdp_texel_ns,rdp_palette_us,fifo_bytes').split(',')); const idx = M.NAMES.map((_, i) => i).filter(i => !FIX.has(M.NAMES[i]));
  let best = loss(P), step = idx.map(() => 0.3); console.log('start loss', best.toFixed(4));
  while (Date.now() - t0 < secs * 1000) { let moved = false; for (let a = 0; a < idx.length; a++) { const i = idx[a]; for (const dir of [1, -1]) { const Q = P.slice(); const base = Math.abs(Q[i]) > 1e-6 ? Math.abs(Q[i]) : 0.05 * Math.max(M.START[i], 0.1); Q[i] = Q[i] + dir * step[a] * base; if (!/_ms$/.test(M.NAMES[i]) || M.NAMES[i] === 'cpu_tail_ms' || M.NAMES[i] === 'audio_ms' || M.NAMES[i] === 'audio_cpu_ms') { if (Q[i] < 0) Q[i] = 0; } if (i === 21 || i === 22 || i === 36) Q[i] = Math.min(1.5, Math.max(0.05, Q[i]));
        const l = loss(Q); if (l < best - 1e-7) { best = l; P = Q; step[a] *= 1.3; moved = true; break; } } if (!moved) step[a] *= 0.999; if (Date.now() - t0 > secs * 1000) break; }
    if (!moved) { for (let a = 0; a < step.length; a++) step[a] *= 0.5; if (Math.max(...step) < 1e-4) break; } }
  console.log('loss', best.toFixed(4)); const costs = {}; M.NAMES.forEach((nm, i) => costs[nm] = +P[i].toFixed(4)); fs.writeFileSync(process.env.OUT || 'pipe3.json', JSON.stringify({ costs, ring: true }, null, 1)); report(P); }
