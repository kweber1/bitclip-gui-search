// worldsurvey.js -- Claude 2026-11-24: for every way into every room, can the navigator reach every way out?
//   node worldsurvey.js <rom> <chunk i> <of n> [seconds per try = 20] [PAL|NTSC]   -> work/worldsurvey/part-<i>.jsonl
// One line per (room, way in, way out): found, updates, closest. Shows which room links still need a move the navigator lacks.
const fs = require('fs'), path = require('path'), cp = require('child_process'); const H = __dirname;
const rom = process.argv[2], ci = +process.argv[3], cn = +process.argv[4], secs = +(process.argv[5] || 20), ver = process.argv[6] || 'PAL';
const W = JSON.parse(fs.readFileSync(path.join(H, 'data', 'warps.json'), 'utf8')).maps; const E = JSON.parse(fs.readFileSync(path.join(H, 'data', 'entries.json'), 'utf8'));
const ED = path.join(H, 'states', 'entry' + (ver === 'PAL' ? '' : '-' + ver.toLowerCase())); const O = path.join(H, 'work', 'worldsurvey'); fs.mkdirSync(path.join(O, 'jobs'), { recursive: true });
const hx = m => (+m).toString(16).toUpperCase().padStart(2, '0'); const jobs = [];
for (const m of Object.keys(E).map(Number).sort((a, b) => a - b)) for (const x of E[m]) { const st = path.join(ED, `e${hx(m)}-${x}.State`); let ok = false; try { ok = /^ok/.test(fs.readFileSync(st + '.txt', 'utf8')); } catch (e) { } if (!ok) continue;
  const groups = new Map(); for (const t of W[m] || []) { const k = t.toMap + ':' + t.toExit; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  for (const [k, trig] of groups) jobs.push({ m, x, st, k, trig }); }
const out = path.join(O, `part-${ci}.jsonl`); fs.writeFileSync(out, '');
jobs.forEach((j, i) => { if (i % cn !== ci) return; let best = null; const t0 = Date.now();
  for (const t of j.trig.slice(0, 2)) { const f = path.join(O, 'jobs', `e${hx(j.m)}-${j.x}-to-${j.k.replace(':', '-')}.json`);
    fs.writeFileSync(f, JSON.stringify({ version: ver, map: j.m, start: { state: j.st, rom }, target: { x: t.pos[0], y: t.pos[1], z: t.pos[2] }, goal: 'reach', moves: { walk: true, jump: true }, dive: true, seconds: secs, nav: { box: { pos: t.pos, r: t.r } } }));
    const r = cp.spawnSync(process.execPath, [path.join(H, 'pathjob.js'), f], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true }); let res = null; try { res = JSON.parse(fs.readFileSync(f.replace(/\.json$/, '.result.json'), 'utf8')); } catch (e) { }
    const rt = res && res.routes && res.routes[0]; const rec = { found: !!rt, updates: rt ? rt.updates : null, closest: res ? res.closest : null, spots: res ? res.spots : null, err: res ? null : String(r.stdout || '').split('\n').filter(l => /FAILED|Error/.test(l)).join(' ').slice(0, 200), trig: t.pos, r: t.r };
    if (!best || (rec.found && !best.found) || (!best.found && rec.closest != null && (best.closest == null || rec.closest < best.closest))) best = rec; if (rec.found) break; }
  fs.appendFileSync(out, JSON.stringify(Object.assign({ map: j.m, wayIn: j.x, to: j.k, secs: (Date.now() - t0) / 1000 }, best)) + '\n'); });
fs.appendFileSync(out, JSON.stringify({ done: true }) + '\n');
