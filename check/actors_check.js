// actors_check.js -- Claude 2026-11-30: compare the room's actors with BizHawk, update by update, from a savestate (Banjo gets no input).
//   1. python tools/lua.py check/bk_actors.lua <rom> CK_STATE=<state> CK_OUT=<log> CK_FRAMES=300 CK_VER=PAL CK_ADDR=<addr.lua>
//   2. node check/actors_check.js <state> <rom> <log>
// The simulator starts every actor as the savestate has it (bkstate.js actors, engine/actors/mapactors.js), with the savestate's random
// numbers and global timer, and plays the same updates. Prints per actor how many updates matched (position to 0.01, facing, state) and
// the first difference.
'use strict';
const fs = require('fs'), path = require('path'); const E = path.join(__dirname, '..', 'engine');
global.self = global; const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const BM = require(path.join(E, 'bkmove.js')); require(path.join(E, 'bkmove_misc.js'));
const RM = require(path.join(E, 'room.js')); const RN = require(path.join(E, 'bkrand.js')); const MA = require(path.join(E, 'actors', 'mapactors.js'));
const hf = (h) => { const b = Buffer.alloc(4); b.writeUInt32BE(parseInt(h, 16) >>> 0); return b.readFloatBE(0); };
(async () => {
  const [stf, rom, logf] = process.argv.slice(2); const st = require(path.join(__dirname, '..', 'bkstate.js')).read(stf, rom); const map = st.map;
  const rows = fs.readFileSync(logf, 'utf8').trim().split(/\r?\n/).map(l => { const [h, t] = l.split('|'); const a = h.trim().split(/\s+/); const act = {};
    for (const w of (t || '').trim().split(/\s+/).filter(Boolean)) { const [i, id, s, x, y, z, yw] = w.split(':'); act[+i] = { id: parseInt(id, 16), state: +s, pos: [hf(x), hf(y), hf(z)], yaw: hf(yw) }; }
    return { fr: +a[0], upd: +a[1], gt: +a[2], act }; });
  const r = RM.loadRoom(await RM.roomFile(map, 'PAL')); const props = (st.objects || []).filter(o => o.collision);
  const world = new BK.World(BK.load_model(r.opa, 'opa'), r.xlu ? BK.load_model(r.xlu, 'xlu') : null, BK.load_props(props), map); world.rng = new RN.Rand(st.rng);
  const h = '0x' + map.toString(16).toUpperCase().padStart(2, '0'); const R = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'actors', h + '.json'), 'utf8'));
  const A = MA.attach(world, map, R, { globalTimer: (st.gtimer + 1) | 0, state: st.actors }); if (!A) { console.log('no simulated actors in this room'); return; }
  const sim = A.baddies.filter(b => !b.absent); const gi = new Map(); for (const b of sim) { const g = st.actors.find(x => x.id === b.id && Math.abs(x.pos[0] - b.pos[0]) < 0.01 && Math.abs(x.pos[2] - b.pos[2]) < 0.01); if (g) gi.set(b, g.index); }
  const P = new BM.Player(world, { map, pos: st.pos, vel: st.vel, yaw: st.yaw, cam: st.camYaw, version: st.version, grounded: true, gtimer: st.gtimer + 1, trackerRaw: st.tracker || undefined, anim: st.anim || undefined });
  const stat = new Map(sim.map(b => [b, { ok: 0, n: 0, first: null }])); let last = rows[0], updates = 0;
  for (let k = 1; k < rows.length; k++) { const row = rows[k]; if (row.upd === last.upd) continue; const frames = row.fr - last.fr; last = row; P.step({}, frames); updates++;
    for (const b of sim) { const g = row.act[gi.get(b)]; const s = stat.get(b); if (!g || g.id !== b.id) continue; s.n++;
      const d = Math.max(...[0, 1, 2].map(c => Math.abs(g.pos[c] - b.pos[c]))); const same = d < 0.01 && Math.abs(g.yaw - b.yaw) < 0.01 && g.state === b.state;
      if (same) s.ok++; else if (!s.first) s.first = 'update ' + updates + ' (frame ' + row.fr + '): game ' + g.pos.map(v => v.toFixed(2)).join(',') + ' yaw ' + g.yaw.toFixed(2) + ' state ' + g.state + ' | sim ' + b.pos.map(v => v.toFixed(2)).join(',') + ' yaw ' + b.yaw.toFixed(2) + ' state ' + b.state; } }
  console.log('room 0x' + map.toString(16) + ', ' + updates + ' updates; actors from the savestate: ' + sim.length);
  for (const b of sim) { const s = stat.get(b); console.log((b.name || (b.T && b.T.name) || ('id 0x' + b.id.toString(16))).padEnd(16) + ' index ' + String(gi.get(b)).padStart(3) + '  matched ' + s.ok + '/' + s.n + (s.first ? '  first difference: ' + s.first : '')); }
})().catch(e => { console.error(e.stack || e); process.exit(1); });
