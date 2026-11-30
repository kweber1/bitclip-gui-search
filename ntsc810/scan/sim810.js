// sim810.js -- Claude 2026-11-25: the 810 egg-lag + pause punch-cancel clip on the exact engine (bkuni), NTSC, map 0x93
'use strict';
const path = require('path'); const U = path.join(__dirname, '..', '..'), E = path.join(U, 'engine');
global.self = global; const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const BM = require(path.join(E, 'bkmove.js')); global.BKMOVE = BM;
const RM = require(path.join(E, 'room.js'));
function mkWorld(file) { const r = RM.loadRoom(file || path.join(U, 'data', 'map0x93.gz.wasm')); return new BK.World(BK.load_model(r.opa, 'opa'), r.xlu ? BK.load_model(r.xlu, 'xlu') : null, BK.load_props(r.props || []), 0x93); }
// start: pos (standing), yaw. pattern: frames per update from the B update (index 0). K = updates A is held (from update 1).
function tryClip(world, pos, yaw, K, pat, o = {}) {
  const p = new BM.Player(world, { map: 0x93, pos, yaw, version: 'NTSC', cam: 0 }); const rows = [];
  p.step({}, 2);
  for (let i = 0; i < pat.length; i++) { const inp = i === 0 ? { B: true } : (i >= 1 && i <= K) ? { A: true } : {}; const r = p.step(inp, pat[i]); rows.push(r);
    if (o.log) console.log(i, pat[i], r.stateName, r.tag, r.hits, r.target.map(v => v.toFixed(4)).join(' '), '->', r.pos.map(v => v.toFixed(6)).join(' '), 'vy', r.vel[1].toFixed(2));
    if (i > 2 && r.pos[1] < -118 && !r.held) return { clip: true, at: i, rows };
    if (i > 2 && r.grounded && r.pos[1] > -30 && !r.held) return { clip: false, at: i, rows }; }
  return { clip: false, at: -1, rows }; }
module.exports = { mkWorld, tryClip, BK, BM };
if (require.main === module) { const w = mkWorld(process.argv[7]); const [x, z, yaw, K, k] = process.argv.slice(2, 7).map(Number);
  const pat = Array(60).fill(3); if (k >= 0) pat[k] = 2; const r = tryClip(w, [x, 0, z], yaw, K, pat, { log: true }); console.log(r.clip, r.at); }
