// worldpath.js -- Claude 2026-11-24: Pathing across rooms. A route from a start in one room to a target in any other room,
// through the game's own room-change triggers (data/warps.json) and the ways in (states/entry/eMM-N.State, made by mkentries.py).
//   node worldpath.js jobs/<name>.json
// Job fields: version, rom, start {state} (a savestate) or {map, exit} (a way into a room), target {map, x, y, z},
//   moves, maxUse, dive, depth, beam, seconds (per room), reachTol (last room), maxRooms (default 12), avoid [room ids].
// Each room is one Pathing job (pathjob.js): "reach the trigger" for every room but the last, then "reach the target".
// The trigger fires when Banjo's whole-number position is strictly inside pos +- r on every axis; a route that ends standing
// within 0.8 r of its centre has entered it. The next room starts from that way in's savestate (Banjo standing after the walk-in).
// Not handled yet: what a room change carries over (health, timer parity, things collected), triggers that need a flag or a
// note count, rooms entered swimming / flying / falling (no standing way-in state), other triggers crossed on the way.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const H = __dirname; const W = JSON.parse(fs.readFileSync(path.join(H, 'data', 'warps.json'), 'utf8')).maps;
try { const X = JSON.parse(fs.readFileSync(path.join(H, 'data', 'warps_extra.json'), 'utf8')).maps; for (const m in X) W[m] = (W[m] || []).concat(X[m]); } catch (e) { }
const log = s => console.log(s); const hx = m => '0x' + (+m).toString(16).toUpperCase().padStart(2, '0');
const jf = process.argv[2]; const job = JSON.parse(fs.readFileSync(jf, 'utf8')); const ver = job.version || 'PAL';
const ED = path.join(H, 'states', 'entry' + (ver === 'PAL' ? '' : '-' + ver.toLowerCase()) + (job.seed != null && job.seed !== '' ? '-seed' + job.seed : ''));   // job.seed: way-in states made with the game's RNG set to rand_seed(seed) just before each room loads (mkentries.py ... - <seed>)
if (!fs.existsSync(ED)) { console.log('WORLD DONE: no way-in savestates for this seed yet. Make them with: python mkentries.py ' + ver + ' 12 - ' + job.seed); process.exit(0); }
const entryState = (m, x) => path.join(ED, `e${(+m).toString(16).toUpperCase().padStart(2, '0')}-${x}.State`);
const entryOK = (m, x) => { const f = entryState(m, x); try { return fs.existsSync(f) && /^ok/.test(fs.readFileSync(f + '.txt', 'utf8')) ; } catch (e) { return false; } };
let startMap = job.start.map, startState = job.start.state;
if (startState && startMap == null) startMap = require(path.join(H, 'bkstate.js')).read(startState, job.rom).map;
if (!startState) startState = entryState(startMap, job.start.exit);
const tgtMap = +job.target.map; const avoid = new Set((job.avoid || []).map(Number)); const maxRooms = job.maxRooms || 12;
// room sequences, shortest first: breadth-first over (room, way in); an edge is usable only if its way-in savestate exists
function sequences(limit) { const out = []; const q = [{ map: +startMap, legs: [] }]; const best = new Map([[+startMap, 0]]);
  while (q.length && out.length < limit) { const n = q.shift(); if (n.map === tgtMap) { out.push(n.legs); continue; } if (n.legs.length >= maxRooms) continue;
    const groups = new Map(); for (const t of W[n.map] || []) { const autoRoom = (W[t.toMap] || []).length && (W[t.toMap] || []).every(u => u.auto); if (avoid.has(t.toMap) || !(t.auto || autoRoom || entryOK(t.toMap, t.toExit))) continue; const k = t.toMap + ':' + t.toExit; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
    for (const [k, trig] of groups) { const to = trig[0].toMap; const d = n.legs.length + 1; if (best.has(to) && best.get(to) < d) continue; best.set(to, d); q.push({ map: to, legs: n.legs.concat([{ from: n.map, to, exit: trig[0].toExit, trig }]) }); } }
  return out; }
const base = jf.replace(/\.json$/i, ''); const common = { version: ver, moves: job.moves || { walk: true, turn: true, jump: true }, maxUse: job.maxUse || {}, dive: job.dive !== false, depth: job.depth ?? 4, beam: job.beam ?? 120, seconds: job.seconds ?? 60, options: job.options || undefined };
function leg(name, map, state, target, tol, box) { const f = `${base}.${name}.json`; fs.writeFileSync(f, JSON.stringify(Object.assign({}, common, { map, start: { state, rom: job.rom }, target, goal: 'reach', reachTol: tol, nav: job.nav === false ? undefined : Object.assign({}, job.navOptions || {}, box ? { box } : { point: { x: target.x, y: target.y, z: target.z, tol } }) })));
  const r = cp.spawnSync(process.execPath, [path.join(H, 'pathjob.js'), f], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true }); let res = null; try { res = JSON.parse(fs.readFileSync(f.replace(/\.json$/, '.result.json'), 'utf8')); } catch (e) { }
  return { res, tail: String(r.stdout || '').split('\n').filter(l => /PATH DONE|JOB FAILED/.test(l)).join(' ') }; }
const seqs = sequences(job.sequences || 3); log(`world route ${hx(startMap)} -> ${hx(tgtMap)} (${ver}): ${seqs.length} room order${seqs.length === 1 ? '' : 's'} to try`);
if (!seqs.length) { fs.writeFileSync(base + '.world.json', JSON.stringify({ job, found: false, why: 'no chain of room changes joins these rooms with the way-in savestates that exist' })); log('WORLD DONE: no room order'); process.exit(0); }
let answer = null; const tried = [];
for (let si = 0; si < seqs.length && !answer; si++) { const S = seqs[si]; log(`order ${si + 1}: ${[startMap].concat(S.map(l => l.to)).map(hx).join(' > ')}`); const legs = []; let state = startState, map = +startMap, ok = true, updates = 0;
  for (let i = 0; i <= S.length && ok; i++) { const last = i === S.length;
    if (last) { const r = leg(`s${si + 1}r${i + 1}`, map, state, { x: job.target.x, y: job.target.y, z: job.target.z }, job.reachTol ?? 1); const rt = r.res && r.res.routes && r.res.routes[0];
      log(`  room ${hx(map)} to the target: ${rt ? rt.moves + ' moves, ' + rt.updates + ' updates' : 'no route (' + (r.res ? 'closest ' + (+r.res.closest).toFixed(2) : r.tail) + ')'}`); if (!rt) { ok = false; break; } legs.push({ map, start: state, kind: 'target', route: rt }); updates += rt.updates; }
    else if (S[i].trig.every(t => t.auto)) { const L = S[i]; log(`  room ${hx(map)}: goes on to ${hx(L.to)} by itself`); legs.push({ map, kind: 'auto', to: L.to, toExit: L.exit }); state = entryState(L.to, L.exit); map = L.to; }
    else { const L = S[i]; let got = null;
      for (const t of L.trig.filter(t => !t.auto)) { const r = leg(`s${si + 1}r${i + 1}`, map, state, { x: t.pos[0], y: t.pos[1], z: t.pos[2] }, 0.8 * t.r, { pos: t.pos, r: t.r }); const rt = r.res && r.res.routes && r.res.routes[0];
        log(`  room ${hx(map)} to the way out to ${hx(L.to)} at (${t.pos.join(', ')}) r ${t.r}: ${rt ? rt.moves + ' moves, ' + rt.updates + ' updates' : 'no route (' + (r.res ? 'closest ' + (+r.res.closest).toFixed(2) : r.tail) + ')'}`); if (rt) { got = { t, rt }; break; } }
      if (!got) { ok = false; break; } legs.push({ map, start: state, kind: 'exit', to: L.to, toExit: L.exit, trigger: got.t, route: got.rt }); updates += got.rt.updates; state = entryState(L.to, L.exit); map = L.to; } }
  tried.push({ rooms: [startMap].concat(S.map(l => l.to)), ok, legsDone: legs.length }); if (ok) answer = { rooms: [+startMap].concat(S.map(l => l.to)), updates, legs }; }
fs.writeFileSync(base + '.world.json', JSON.stringify({ job, found: !!answer, tried, route: answer }, null, 1));
if (answer) answer.legs.forEach((l, i) => { if (l.route && l.route.inputs) fs.writeFileSync(`${base}.world.room${i + 1}-${hx(l.map)}.txt`, l.route.inputs); });
log(answer ? `WORLD DONE: ${answer.rooms.map(hx).join(' > ')}, ${answer.updates} updates of play (walk-ins and loads not counted)` : 'WORLD DONE: no route');
