// banjopose.js -- Claude 2026-11-30: the two points of Banjo's animated model the game uses for everything that touches or watches him
// (ba/model.c baModel_80292284): reference points 1 and 2 of his model (geo REFPOINT commands, posed by his current animation and placed
// like baModel_draw: position + 2 up, turned by his facing, core1/mlmtx.c func_80252AF0). Point 1 is "where Banjo is" for the enemies
// (code_7060.c func_8028E964 -> subaddie_getYawToPlayer, subaddie_playerIsWithinSphere) and the centre of his first touch sphere; point 2
// is the centre of the second. Needs data/banjo/banjo.json (tools/banjo_model.js, from the user's ROM); without it the game's own
// fallback is used (75 and 33 above his feet). Approximations: the animation's blend from the previous one is not applied, and the
// game takes the points from the last frame drawn (here: this update's pose).
(function (root) {
const F = Math.fround;
let BJ = null, K = null, BK = null;
try { if (typeof require !== 'undefined') { const path = require('path'), fs = require('fs'); const f = path.join(__dirname, '..', '..', 'data', 'banjo', 'banjo.json');
  if (fs.existsSync(f)) { BJ = JSON.parse(fs.readFileSync(f, 'utf8')); K = require('./bkanim.js'); BK = require('../bkcol.js'); } } } catch (e) { BJ = null; }
const cache = { key: null, pts: null };
function points(P) {   // -> [point1, point2] in world units
  const pos = P.pos; const fb = () => [[pos[0], F(pos[1] + 75), pos[2]], [pos[0], F(pos[1] + 33), pos[2]]];
  if (!BJ || !P.anim) return fb(); const A = BJ.anims[P.anim.id]; if (!A) return fb();
  const key = P.anim.id + ':' + P.anim.anim + ':' + pos.join(',') + ':' + P.yaw; if (cache.key === key) return cache.pts;
  const M = K.boneMatrices(BJ.skel, K.boneList(A, P.anim.anim)); const W = BK.m2w([pos[0], F(pos[1] + 2), pos[2]], [0, P.yaw, 0], F(1));
  const at = i => { const r = BJ.refs.find(x => x.index === i); if (!r) return null; const p = r.mtx >= 0 && M[r.mtx] ? K.apply(M[r.mtx], r.point) : r.point; return W.apply(p.map(F)); };
  const p1 = at(1), p2 = at(2); const pts = p1 && p2 ? [p1, p2] : fb(); cache.key = key; cache.pts = pts; return pts; }
const api = { points, loaded: () => !!BJ };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BANJOPOSE = api;
})(typeof self !== 'undefined' ? self : this);
