// paltables.js -- Claude 2026-11-30: per-update target speed and velocity of the PAL 810 moves (P, C1, PZ, BT, BR, BH) on the exact engine,
// at normal speed (2 frames an update) and all in lag (3 frames), facing +x along the flat floor in front of the 810 door (velocity x).
//   node research/pal810/s35/paltables.js [frames]   -> prints one line per move: target speeds per update (the s37 model tables)
'use strict';
const path = require('path'); const U = path.join(__dirname, '..', '..', '..'), E = path.join(U, 'engine');
global.self = global; const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const BM = require(path.join(E, 'bkmove.js')); const RM = require(path.join(E, 'room.js'));
const r = RM.loadRoom(path.join(U, 'data', 'map0x93.gz.wasm')); const w = new BK.World(BK.load_model(r.opa, 'opa'), r.xlu ? BK.load_model(r.xlu, 'xlu') : null, BK.load_props(r.props || []), 0x93);
const fr = +(process.argv[2] || 2); const VI = v => Math.max(1, Math.round(v / fr));
const rep = (u, vi) => Array(VI(vi)).fill(u);
const MOVES = {   // inputs per update, from the VI timings of claude/810-move-models.md
  P: [{ B: true }],
  C1: [{ B: true }, { A: true }],
  PZ: [{ B: true }].concat(rep({}, 30), rep({ Z: true }, 400)),
  BT: rep({ Z: true }, 30).concat([{ Z: true, B: true }], rep({ Z: true }, 400)),
  BR: rep({ Z: true }, 30).concat([{ Z: true, B: true }], rep({ Z: true }, 10)),
  BH: rep({ Z: true }, 30).concat(rep({ Z: true, B: true }, 60), rep({ Z: true }, 400)),
};
for (const [k, seq] of Object.entries(MOVES)) { const p = new BM.Player(w, { map: 0x93, pos: [-320, 0, 450], yaw: 90, version: 'PAL', cam: 0 }); for (let i = 0; i < 6; i++) p.step({}, 2);
  const z0 = p.pos[0]; const T = [], V = []; let started = false, n = 0;
  const go = u => { const z1 = p.pos[0]; const s = p.step(u, fr); const v = s.vel ? s.vel[0] : 0; if (!started && (Math.abs(v) > 0 || p.pos[0] !== z1)) started = true; if (started) { T.push(s.target ? +Math.hypot(s.target[0], s.target[2]).toFixed(3) : null); V.push(+v.toFixed(3)); } };
  for (const u of seq) go(u); for (let i = 0; i < 300 && n < 6; i++) { go({}); n = (p.vel[0] === 0 && p.vel[2] === 0) ? n + 1 : 0; }
  console.log(k, 'moved', (p.pos[0] - z0).toFixed(4), 'updates', T.length, '\n  T', T.join(' '), '\n  v', V.join(' ')); }
