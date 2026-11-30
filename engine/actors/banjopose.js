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
  const p1 = at(1), p2 = at(2); const pts = p1 && p2 ? [p1, p2] : fb(); pts.more = { 5: at(5), 7: at(7), 8: at(8) }; cache.key = key; cache.pts = pts; return pts; }
// the blend from the previous animation (anctrl.c anctrl_80286F90 / anim_resetSmooth): a new animation starts at weight 0 and gains
// dt / transition time (anctrl_reset's 0.2 unless set) at every update; the old pose stays where it was. Called once per update.
// Every start of an animation (anctrl_start, AnimCtrl.gen) blends from the last pose, unless the state switched the smooth transition off;
// the blend takes the start's transition time (0.2 s unless the state set another: bkmove.js ANIM_START).
function track(P, dt) { const a = P.anim, g = a.gen | 0; const b = P._bpBlend || (P._bpBlend = { id: a.id, gen: g, t: a.anim, from: null, w: 1, wPrev: 1, tr: 0.2 }); b.wPrev = b.w;
  if (g !== b.gen || a.id !== b.id) { if (a.smooth !== false) { b.from = { id: b.id, t: b.t }; b.w = 0; b.tr = a.trans || 0.2; } else { b.from = null; b.w = 1; } b.gen = g; b.id = a.id; }
  if (b.w < 1) b.w = Math.min(1, F(F(dt / F(b.tr)) + b.w)); b.t = a.anim;
  const d = points(P, true); P._bpDrawn = [d[0].slice(), d[1].slice()]; P._bpDrawnMore = d.more || null; }   // the points as this update's draw leaves them (D_80363780): the next update's touch spheres start from them
// Banjo's two touch spheres for this update (ba/model.c baModel_80292284 in baMarker_update): the points the last draw left (absolute, at
// that draw's position), plus the state's extra offsets (D_8037C130: the rat-a-tat rap reaches forward, the long-leg stand lowers the second),
// plus this update's physics movement before collision (baphysics_get_position_change: a standing Banjo's includes the gravity step, -4.36
// on PAL); the marker then keeps them as whole-unit offsets from his whole-unit position. Without a drawn point: the current pose's.
const SIN = BK ? BK.lib_sinf : Math.sin, COS = BK ? BK.lib_cosf : Math.cos;
function touchCenters(P) { const pp = P.pos.map(v => Math.trunc(v)); const D = P._bpDrawn, d = P.lastD || [0, 0, 0];
  const base = D ? D.map(q => [F(q[0] + d[0]), F(q[1] + d[1]), F(q[2] + d[2])]) : points(P);
  const out = []; for (let i = 0; i < 2; i++) { const q = base[i].slice();
    if (P.state === 0x25 || P.state === 0x26) { if (i === 1) q[1] = F(q[1] - 50); }   // long leg enter / stand (bLongLeg.c func_802A5374)
    if (P.state === 0x11) { const th = F(-38 * Math.PI / 180), ph = F(P.yaw * Math.PI / 180), z = i === 1 ? 105 : -7; const tmp = F(COS(th) * z);   // bsbpeck_init: baModel_80292048(1, -38, 0, 105), (0, -38, 0, -7)
      q[0] = F(q[0] + F(tmp * SIN(ph))); q[1] = F(q[1] - F(SIN(th) * z)); q[2] = F(q[2] + F(tmp * COS(ph))); }
    out.push([0, 1, 2].map(k => pp[k] + Math.trunc(F(q[k] - P.pos[k])))); }
  return out; }
// ba/model.c baModel_80291A50(i): model point i as the last draw left it (D_80363780; 7 / 8: the hands the swimming strokes splash from, 5: the head);
// Banjo's position when unknown
function drawnRef(P, i) { const m = P._bpDrawnMore; const q = m && m[i]; return q ? q.slice() : P.pos.slice(); }
const RADII = P => P.state === 0x11 ? [0x23, 0x2A] : [32, 28];   // baMarker_8028D638: the rap's bigger spheres (bPeck.c); otherwise D_80363630
const api = { points, track, touchCenters, drawnRef, RADII, loaded: () => !!BJ };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BANJOPOSE = api;
})(typeof self !== 'undefined' ? self : this);
