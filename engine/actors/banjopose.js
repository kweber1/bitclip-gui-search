// banjopose.js -- Claude 2026-11-30: the two points of Banjo's animated model the game uses for everything that touches or watches him
// (ba/model.c baModel_80292284): reference points 1 and 2 of his model (geo REFPOINT commands, posed by his current animation and placed
// like baModel_draw: position + 2 up, turned by his facing, core1/mlmtx.c func_80252AF0). Point 1 is "where Banjo is" for the enemies
// (code_7060.c func_8028E964 -> subaddie_getYawToPlayer, subaddie_playerIsWithinSphere) and the centre of his first touch sphere; point 2
// is the centre of the second. Needs data/banjo/banjo.json (tools/banjo_model.js, from the user's ROM); without it the game's own
// fallback is used (75 and 33 above his feet). Approximations: the animation's blend from the previous one is not applied, and the
// pose is the last drawn frame's (the animation timer before this update), checked against a savestate's own points to 0.0001.
(function (root) {
const F = Math.fround;
let BJ = null, K = null, BK = null;
try { if (typeof require !== 'undefined') { const path = require('path'), fs = require('fs'); const f = path.join(__dirname, '..', '..', 'data', 'banjo', 'banjo.json');
  if (fs.existsSync(f)) { BJ = JSON.parse(fs.readFileSync(f, 'utf8')); K = require('./bkanim.js'); BK = require('../bkcol.js'); } } } catch (e) { BJ = null; }
const cache = { key: null, pts: null };
function points(P, current) {   // -> [point1, point2] in world units
  const pos = P.pos; const fb = () => [[pos[0], F(pos[1] + 75), pos[2]], [pos[0], F(pos[1] + 33), pos[2]]];
  if (!BJ || !P.anim) return fb(); const A = BJ.anims[P.anim.id]; if (!A) return fb();
  const t = current || P.anim.timer == null ? P.anim.anim : P.anim.timer;   // the pose of the last frame drawn (the timer before this update's step); the position is this update's (+ baphysics_get_position_change)
  const key = P.anim.id + ':' + t + ':' + pos.join(',') + ':' + P.yaw + ':' + (P._bpBlend ? P._bpBlend.w + '/' + P._bpBlend.wPrev : ''); if (cache.key === key) return cache.pts;
  const bl = P._bpBlend; const from = bl && bl.w < 1 && BJ.anims[bl.from.id] ? { A: BJ.anims[bl.from.id], prog: bl.from.t, w: 1 - (current ? bl.w : bl.wPrev) } : null;
  const M = K.boneMatrices(BJ.skel, K.boneList(A, t, from)); const W = BK.m2w([pos[0], F(pos[1] + 2), pos[2]], [0, P.yaw, 0], F(1));
  const at = i => { const r = BJ.refs.find(x => x.index === i); if (!r) return null; const p = r.mtx >= 0 && M[r.mtx] ? K.apply(M[r.mtx], r.point) : r.point; return W.apply(p.map(F)); };
  const p1 = at(1), p2 = at(2); const pts = p1 && p2 ? [p1, p2] : fb(); cache.key = key; cache.pts = pts; return pts; }
// the blend from the previous animation (anctrl.c anctrl_80286F90 / anim_resetSmooth): a new animation starts at weight 0 and gains
// dt / 0.2 (anctrl_reset's transition time) at every update; the old pose stays where it was. Called once per update.
function track(P, dt) { const b = P._bpBlend || (P._bpBlend = { id: P.anim.id, t: P.anim.anim, from: null, w: 1, wPrev: 1 }); b.wPrev = b.w;
  if (P.anim.id !== b.id) { b.from = { id: b.id, t: b.t }; b.w = 0; b.id = P.anim.id; }
  if (b.w < 1) b.w = Math.min(1, F(F(dt / 0.2) + b.w)); b.t = P.anim.anim; }
const api = { points, track, loaded: () => !!BJ };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BANJOPOSE = api;
})(typeof self !== 'undefined' ? self : this);
