// bkanim.js -- Claude 2026-11-30: skeletal animation the game's way, in 32-bit floats (Node and the page).
//   bone transforms of an animation at a progress (animationfile.c animationfilebin_getBoneTransformList, spline keys from
//   code_B9770.c glspline_catmull_rom_interpolate), euler -> quaternion -> matrix (code_BE2C0.c func_80345CD4 / func_80345A44 /
//   func_80345274), bone matrices (code_630D0.c animMtxList_setBoned), and the anim-vertices list that moves a model's own vertex
//   list for collision (code_5FB00.c animVerticesList_transform, rounding as mlMtx_apply_vec3s).
// Matrices are row-vector 4x4 (v' = v * M) as mlmtx.c keeps them, flat: M[r * 4 + c].
// Not exact: the blend between two animations (boneTransformList_interpolate is not decompiled; this slerps the quaternions and
// lerps scale and position).
(function (root) {
const F = Math.fround;
let sinf = Math.sin, cosf = Math.cos;   // the game's own sinf / cosf when bkcol.js is there (Node)
try { if (typeof require !== 'undefined') { const C = require('../bkcol.js'); sinf = C.lib_sinf; cosf = C.lib_cosf; } } catch (e) { }
const DTOR = 3.141592654 / 180.0;
const DEF = [0, 0, 0, 1, 1, 1, 0, 0, 0];
const cr = (x, k) => { x = Math.max(0, Math.min(1, x)); const a = -0.5 * k[0] + 1.5 * k[1] - 1.5 * k[2] + 0.5 * k[3], b = k[0] - 2.5 * k[1] + 2 * k[2] - 0.5 * k[3], c = -0.5 * k[0] + 0.5 * k[2]; return F(((a * x + b) * x + c) * x + k[1]); };
function key(A, comp, K, time) { const n = K.length, ti = Math.trunc(time); const f = K[0];
  if (ti < f[2]) { const k2 = F(f[3] / 64); return cr(F(F(time - A.first) / F(f[2] - A.first)), [DEF[comp], DEF[comp], k2, f[0] === 1 && n >= 2 ? F(K[1][3] / 64) : k2]); }
  const L = K[n - 1]; if (ti >= L[2]) { const k1 = F(L[3] / 64); return cr(F(time - L[2]), [L[1] === 1 && n >= 2 ? F(K[n - 2][3] / 64) : k1, k1, k1, k1]); }
  let lo = 0, hi = n - 1; while (lo + 1 < hi) { const m = lo + ((hi - lo) >> 1); if (K[m][2] <= ti) lo = m; else hi = m; }
  const a = K[lo], b = K[hi], k1 = F(a[3] / 64), k2 = F(b[3] / 64), t = F(F(time - a[2]) / F(b[2] - a[2])); if (a[1] === 0 && b[0] === 0) return F(k1 + F(F(k2 - k1) * t));
  return cr(t, [a[1] === 1 && lo - 1 >= 0 ? F(K[lo - 1][3] / 64) : k1, k1, k2, b[0] === 1 && hi + 1 < n ? F(K[hi + 1][3] / 64) : k2]); }
// bone id -> [rot x y z (deg), scale x y z, move x y z]
function boneTransforms(A, prog) { const time = F(A.first + F(prog * (A.last - A.first))), bt = {}; for (const [bone, comp, K] of A.el) { const t = bt[bone] || (bt[bone] = DEF.slice()); t[comp] = key(A, comp, K, time); } return bt; }
// mlmtx.c rotations on a 3x3 (rows), pre-multiplying as the game does
function rot3(m, ax, deg) { if (deg === 0) return; const r = F(deg * DTOR), s = sinf(r), c = cosf(r); const [i, k, sg] = ax === 'p' ? [1, 2, 1] : ax === 'y' ? [0, 2, -1] : [0, 1, 1];
  for (let j = 0; j < 3; j++) { const a = m[i * 3 + j], b = m[k * 3 + j]; m[i * 3 + j] = F(F(a * c) + F(sg * F(b * s))); m[k * 3 + j] = F(F(-sg * F(a * s)) + F(b * c)); } }
function quatOfEuler(e) { const m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; rot3(m, 'r', e[2]); rot3(m, 'y', e[1]); rot3(m, 'p', e[0]);   // func_80345CD4
  const g = (r, c) => m[r * 3 + c], q = [0, 0, 0, 0]; const tr = F(F(g(0, 0) + g(1, 1)) + g(2, 2));   // func_80345A44
  if (tr > 0) { let s = F(Math.sqrt(F(tr + 1))); q[3] = F(s * 0.5); s = F(0.5 / s); q[0] = F(F(g(1, 2) - g(2, 1)) * s); q[1] = F(F(g(2, 0) - g(0, 2)) * s); q[2] = F(F(g(0, 1) - g(1, 0)) * s); }
  else { const NX = [1, 2, 0]; let i = 0; if (g(i, i) < g(1, 1)) i = 1; if (g(i, i) < g(2, 2)) i = 2; const j = NX[i], k = NX[j]; let s = F(Math.sqrt(F(F(g(i, i) - F(g(j, j) + g(k, k))) + 1))); q[i] = F(s * 0.5); s = F(0.5 / s);
    q[3] = F(F(g(j, k) - g(k, j)) * s); q[j] = F(F(g(i, j) + g(j, i)) * s); q[k] = F(F(g(i, k) + g(k, i)) * s); }
  return q; }
function mat3OfQuat(q) { const l = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]; const v = (q[0] === 0 && q[1] === 0 && q[2] === 0 && q[3] === 0) ? 2 : F(2.0 / l);   // func_80345274
  const x = F(q[0] * v), y = F(q[1] * v), z = F(q[2] * v); const wx = F(x * q[3]), wy = F(y * q[3]), wz = F(z * q[3]), xx = F(x * q[0]), xy = F(y * q[0]), xz = F(z * q[0]), yy = F(y * q[1]), yz = F(z * q[1]), zz = F(z * q[2]);
  return [F(1 - F(yy + zz)), F(xy + wz), F(xz - wy), F(xy - wz), F(1 - F(xx + zz)), F(yz + wx), F(xz + wy), F(yz - wx), F(1 - F(xx + yy))]; }
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const bb = d < 0 ? b.map(v => -v) : b; d = Math.abs(d);
  let wa = 1 - t, wb = t; if (d < 0.9995) { const th = Math.acos(d), s = Math.sin(th); wa = Math.sin((1 - t) * th) / s; wb = Math.sin(t * th) / s; } return a.map((v, i) => F(v * wa + bb[i] * wb)); };
// bone id -> { q, s, t } from the current animation, the blend from the previous one (from = { A, prog, w }) and overrides
// (ovr: bone -> { rot: [x, y, z] }, { move: [x, y, z] } and/or { scale: [x, y, z] | f(current) }, as func_8033A8F0 / func_8033A968 /
// boneTransformList_setBoneScale; an actor's draw function sets these after the animation, e.g. a Snarebear's head turn)
function boneList(A, prog, from, ovr) { const bt = boneTransforms(A, prog), out = {}; const mk = t => ({ q: quatOfEuler([t[0], t[1], t[2]]), s: [t[3], t[4], t[5]], t: [t[6], t[7], t[8]] });
  for (const k in bt) out[k] = mk(bt[k]);
  if (from && from.w > 0) { const bf = boneTransforms(from.A, from.prog); const keys = new Set([...Object.keys(out), ...Object.keys(bf)]); const w = 1 - from.w;
    for (const k of keys) { const a = bf[k] ? mk(bf[k]) : mk(DEF), b = out[k] || mk(DEF); out[k] = { q: slerp(a.q, b.q, w), s: a.s.map((v, i) => F(v + (b.s[i] - v) * w)), t: a.t.map((v, i) => F(v + (b.t[i] - v) * w)) }; } }
  if (ovr) for (const k in ovr) { const o = ovr[k], cur = out[k] || mk(DEF); if (o.rot) cur.q = quatOfEuler(o.rot); if (o.move) cur.t = o.move.map(F); if (o.scale) cur.s = typeof o.scale === 'function' ? o.scale(cur.s) : o.scale; out[k] = cur; }
  return out; }
// animMtxList_setBoned: per entry of the model's bone list, M = parent; translate(pivot + scale * move); M = R * M; scale; translate(-pivot)
function boneMatrices(skel, bl) { const M = []; const ID = { q: [0, 0, 0, 0], s: [1, 1, 1], t: [0, 0, 0] }; const sc = F(skel.scale);
  for (const e of skel.bones) { const b = bl[e.bone] || ID; const m = e.parent < 0 ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : M[e.parent].slice();
    const tr = (x, y, z) => { for (let j = 0; j < 3; j++) m[12 + j] = F(m[12 + j] + F(F(F(m[j] * x) + F(m[4 + j] * y)) + F(m[8 + j] * z))); };
    tr(F(e.pivot[0] + F(sc * b.t[0])), F(e.pivot[1] + F(sc * b.t[1])), F(e.pivot[2] + F(sc * b.t[2])));
    if (!(b.q[0] === 0 && b.q[1] === 0 && b.q[2] === 0 && b.q[3] === 0)) { const R = mat3OfQuat(b.q), o = m.slice(); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 4 + c] = F(F(F(R[r * 3] * o[c]) + F(R[r * 3 + 1] * o[4 + c])) + F(R[r * 3 + 2] * o[8 + c])); }
    for (let c = 0; c < 3; c++) { m[c] = F(m[c] * b.s[0]); m[4 + c] = F(m[4 + c] * b.s[1]); m[8 + c] = F(m[8 + c] * b.s[2]); }
    tr(-e.pivot[0], -e.pivot[1], -e.pivot[2]); M.push(m); }
  return M; }
// the model's vertex list as collision sees it after a draw: [[vertex index, [x, y, z]], ...] (s16, rounded half away from zero)
function animVertices(animVerts, M) { const out = []; const rd = v => Math.trunc(v >= 0 ? v + 0.5 : v - 0.5);
  for (const [c, mi, L] of animVerts) { const m = M[mi]; if (!m) continue; const p = [0, 1, 2].map(j => rd(F(F(F(F(c[0] * m[j]) + F(c[1] * m[4 + j])) + F(c[2] * m[8 + j])) + m[12 + j]))); for (const v of L) out.push([v, p]); }
  return out; }
function apply(m, v) { return [0, 1, 2].map(j => v[0] * m[j] + v[1] * m[4 + j] + v[2] * m[8 + j] + m[12 + j]); }
const api = { boneTransforms, boneList, boneMatrices, animVertices, quatOfEuler, mat3OfQuat, apply, DEF };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKANIM = api;
})(typeof self !== 'undefined' ? self : this);
