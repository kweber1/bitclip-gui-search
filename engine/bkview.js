// bkview.js -- Claude 2026-11-30: what the game draws, for the random numbers drawing uses up. Ported from the n64decomp banjo-kazooie sources:
//   core1/viewport.c  viewport_update (frustum planes), viewport_cube_isInFrustum2, viewport_isBoundingBoxInFrustum, viewport_func_8024DB50
//   core2/gccube.c    func_80302C94 (the order the 1000-unit cubes are drawn in: func_80301F50 / func_80302634), cubeList_GetCubeAtPosition_s32
//   core2/code_A5BC0.c __cube_sort (a cube's props, farthest from the camera first), func_8032D510, __marker_draw (draw distance 3700 / 30000,
//                     ActorInfo.draw_distance / 0x400), func_8032F21C (a marker moving to another cube: one randf)
//   core2/modelRender.c modelRender_draw (17000 box, distance, frustum sphere = global_norm x scale) -> the pre-draw callback
//   core2/code_9E370.c func_803255FC: the eye blink of actors spawned with ACTOR_FLAG_UNKNOWN_8 (0x100), run from the pre-draw callback of
//                     every drawn one: state 0 draws randf() < 0.03 to start a blink, 1 counts up to 3, 2 counts down to 0.
// A drawable (propOn 0 = its prop is switched off: neither updated nor drawn) is { pos, scale, state, flags, draw (the ActorInfo draw function's name), dd (draw_distance), ln / gn (the model's local_norm /
// global_norm), blink, blinkN, u124_7, u58 (bit 0 unk58_0, bit 2 unk58_2), gone }; cubes are lists of drawables (key 'x,y,z', 'out', 'global').
(function (root) {
'use strict';
const BK = root.BK || (typeof require !== 'undefined' ? require('./bkcol.js') : null);
const F = Math.fround, fadd = (a, b) => F(a + b), fsub = (a, b) => F(a - b), fmul = (a, b) => F(a * b);
const sinf = BK.lib_sinf, cosf = BK.lib_cosf; const BAD_DTOR = 3.141592654 / 180.0;
function func_80256E24(theta, phi, x, y, z) { theta = F(theta * BAD_DTOR); phi = F(phi * BAD_DTOR);
  const tmp = fadd(fmul(y, sinf(theta)), fmul(cosf(theta), z));
  return [fadd(fmul(tmp, sinf(phi)), fmul(cosf(phi), x)), fsub(fmul(y, cosf(theta)), fmul(sinf(theta), z)), fsub(fmul(tmp, cosf(phi)), fmul(sinf(phi), x))]; }
const dot3 = (a, b) => fadd(fadd(fmul(a[0], b[0]), fmul(a[1], b[1])), fmul(a[2], b[2]));
// viewport_update: the four side planes (normalised) and their offsets
class View {
  constructor(pos, rot) { this.pos = pos.map(F); this.rot = rot.map(F); const r = this.rot;
    this.P = [[-89.21774, 0, 45.168514251708984], [89.21774, 0, 45.168514251708984], [0, 93.9692611694336, 34.20201110839844], [0, -93.9692611694336, 34.20201110839844]].map(c => {
      let v = func_80256E24(r[0], r[1], F(c[0]), F(c[1]), F(c[2])); const l2 = dot3(v, v); if (l2 !== 0) { const inv = F(1.0 / F(Math.sqrt(l2))); v = v.map(x => fmul(x, inv)); }
      const p = this.pos; v.push(F(-fadd(fadd(fmul(p[0], v[0]), fmul(p[1], v[1])), fmul(p[2], v[2])))); return v; });
    this.w = this.pos.map(v => Math.trunc(F(Math.trunc(v * 500.0) / 500.0)));   // viewport_getPosition_vec3w (the cube sort's reference)
    this.look = func_80256E24(r[0], r[1], 0, 0, F(-1)); }   // viewport_update's look vector: (0, 0, -1) turned by pitch, then yaw   // viewport_getPosition_vec3w (the cube sort's reference)
  sphere(pos, r) { const d = [fsub(pos[0], this.pos[0]), fsub(pos[1], this.pos[1]), fsub(pos[2], this.pos[2])];   // viewport_func_8024DB50
    for (const p of this.P) if (r <= dot3(d, p)) return false; return true; }
  box(mn, mx) { for (const p of this.P) { let out = true;   // viewport_isBoundingBoxInFrustum: FALSE when all 8 corners are on the outer side of one plane
      for (const x of [mn[0], mx[0]]) { for (const y of [mn[1], mx[1]]) { for (const z of [mn[2], mx[2]]) if (!(fadd(fadd(fadd(fmul(p[0], x), fmul(p[1], y)), fmul(p[2], z)), p[3]) >= 0)) { out = false; break; } if (!out) break; } if (!out) break; }
      if (out) return false; } return true; }
  cube(c) { const rel = c.map((v, k) => fsub(F(v * 1000 + 500), this.pos[k])); if (dot3(rel, rel) > 1.6e7) return false;   // viewport_cube_isInFrustum2
    const mn = c.map(v => F(v * 1000 - 150)), mx = mn.map(v => fadd(v, 1300)); return this.box(mn, mx); }
}
// modelRender_draw's tests: |offset| <= 17000 on every axis, distance below the draw distance (shrunk past 4000 by local_norm), sphere in the frustum
function modelDrawn(V, pos, scale, ln, gn, dd, pct, frustum = true) {
  const c = [fsub(pos[0], V.pos[0]), fsub(pos[1], V.pos[1]), fsub(pos[2], V.pos[2])]; if (c.some(v => v < -17000 || v > 17000)) return false;
  const dist = F(Math.sqrt(dot3(c, c))); const k = fmul(fmul(fmul(F(ln), scale), pct), 50.0); if (dist >= 4000 && k < dd) dd = k; if (dd <= dist) return false;
  return frustum ? V.sphere(pos, fmul(F(gn), scale)) : true; }
// the ActorInfo draw functions of the actors that blink: when they draw (actor_draw unless the state says no) and with what scale
const GATE = { chScarabBeetle_draw: s => s !== 0, func_802CCA7C: s => s !== 0, chTrucker_draw: s => s !== 0, chGrilleChompa_draw: s => s !== 0,
  chgobi1_draw: s => s !== 0 && s !== 5, chJinxyHeadSandybutt_draw: s => s !== 1, chGobi3_draw: s => s !== 0 && s !== 1, chGobi2_draw: s => s !== 0 && s !== 1,
  func_802D94B4: s => s !== 1 && s !== 5 };
// draw functions that never set marker unk14_21 (it is set by actor_draw's post-draw callback, actor_postdrawMethod / func_803257A4): their
// actors are never "drawn" for the code that reads it (shadows, sparkles), though their draw function runs (the bee swarm's own bees)
const NOFLAG = new Set(['chBeeSwarm_draw']), OWNDRAW = new Set(['chBeeSwarm_draw']);
const FLAG8 = 0x100, FLAG9 = 0x200, FLAG10 = 0x400, FLAG17 = 0x20000;
// __marker_draw + the draw function + modelRender_draw: does this actor's model get drawn (and its pre-draw callback run)?
function actorDrawn(V, d) {
  if (!d.u124_7 || d.gone || !(d.u58 & 1) || d.propOn === 0) return false; const g = GATE[d.draw]; if (g && !g(d.state)) return false;
  if (OWNDRAW.has(d.draw)) return true;   // a draw function that draws its own models (each with modelRender_draw's own tests): __marker_draw only checks the flags
  let dd = 30000; if ((d.u58 & 4) && !(d.flags & FLAG10) && !(d.flags & FLAG9)) dd = 3700;
  let pct = d.dd ? F(d.dd * (1 / 0x400)) : (d.flags & FLAG9 ? 2.0 : 1.0); if (d.draw === 'chGobi2_draw' && d.state === 6) pct = 2.0;
  if (d.draw === 'chGobi2_draw') return modelDrawn(V, d.pos, F(1), d.ln, d.gn, dd, F(pct));   // its own modelRender_draw with the model, scale 1
  const noFr = d.draw === 'chfinalboss_draw' && d.h && d.h.L && d.h.L.phase === 1;   // chfinalboss_draw: modelRender_func_8033A25C(FALSE) in phase 1, no view test
  const sc = F(d.scale || 1); return modelDrawn(V, d.pos, sc, fmul(F(d.ln), sc), fmul(F(d.gn), sc), dd, F(pct), !noFr); }   // actor_draw: func_803257B4 passes the model as the secondary model with its norms x scale, which modelRender_draw scales again
// cube of a position (cubeList_GetCubeAtPosition_s32 on the truncated position): 'x,y,z' or 'out' (outside the room's cubes)
function cubeKey(C, pos) { const c = pos.map(v => { const w = Math.trunc(F(v)); return w >= 0 ? Math.trunc(w / 1000) : Math.trunc(w / 1000) - 1; });
  for (let k = 0; k < 3; k++) if (c[k] < C.min[k] || c[k] > C.max[k]) return 'out'; return c.join(','); }
// the cubes' draw order (func_80302C94): the out-of-room cube, the global cube, then the grid from the far side towards the camera's cube
function cubeOrder(C, V) {
  const rot = V.rot.map(v => { if (v >= 0) return Math.trunc(v) % 360; return F(v + Math.trunc((360 - Math.trunc(v)) / 360) * 360); });   // ml_vec3f_clamp_deg360
  const vc = V.pos.map((v, k) => { let i = v >= 0 ? Math.trunc(F(v / 1000)) : Math.trunc(F(F(v / 1000) - 1.0)); if (i < C.min[k]) i = C.min[k]; if (i > C.max[k]) i = C.max[k]; return i - C.min[k]; });
  const w = [0, 1, 2].map(k => C.max[k] - C.min[k] + 1); const lo = [0, 0, 0], hi = [w[0] - 1, w[1] - 1, w[2] - 1];
  if (rot[0] > 250 && rot[0] < 290) {
    if (rot[1] >= 225 && rot[1] <= 315) lo[0] = vc[0] > lo[0] ? vc[0] - 1 : lo[0]; else if (rot[1] >= 45 && rot[1] <= 135) hi[0] = vc[0];
    if (rot[0] >= 45 && rot[0] <= 135) lo[1] = vc[1]; else if (rot[0] >= 225 && rot[0] <= 315) hi[1] = vc[1];
    if (rot[1] >= 135 && rot[1] <= 225) lo[2] = vc[2] > lo[2] ? vc[2] - 1 : lo[2]; else if (315 <= rot[1] || rot[1] <= 45) hi[2] = vc[2];
  } else {
    if (rot[1] >= 225 && rot[1] <= 315) lo[0] = vc[0]; else if (rot[1] >= 45 && rot[1] <= 135) hi[0] = vc[0];
    if (rot[0] >= 45 && rot[0] <= 135) lo[1] = vc[1]; else if (rot[0] >= 225 && rot[0] <= 315) hi[1] = vc[1];
    if (rot[1] >= 135 && rot[1] <= 225) lo[2] = vc[2]; else if (315 <= rot[1] || rot[1] <= 45) hi[2] = vc[2]; }
  for (let i = 0; i < 3; i++) { if (vc[i] - lo[i] >= 5) lo[i] = vc[i] - 4; if (hi[i] - vc[i] >= 5) hi[i] = vc[i] + 4; }
  const out = ['out', 'global']; const at = (x, y, z) => out.push((x + C.min[0]) + ',' + (y + C.min[1]) + ',' + (z + C.min[2]));
  const zs = (x, y) => { for (let z = lo[2]; z < vc[2]; z++) at(x, y, z); for (let z = hi[2]; z >= vc[2]; z--) at(x, y, z); };
  const xs = (y, z) => { for (let x = lo[0]; x < vc[0]; x++) at(x, y, z); for (let x = hi[0]; x >= vc[0]; x--) at(x, y, z); };
  const ys = [];   for (let y = lo[1]; y < vc[1]; y++) ys.push(y); for (let y = hi[1]; y >= vc[1]; y--) ys.push(y);
  if ((45 <= rot[1] && rot[1] <= 135) || (225 <= rot[1] && rot[1] <= 315)) { for (const y of ys) { for (let x = lo[0]; x < vc[0]; x++) zs(x, y); for (let x = hi[0]; x >= vc[0]; x--) zs(x, y); } }   // func_80301F50
  else { for (const y of ys) { for (let z = lo[2]; z < vc[2]; z++) xs(y, z); for (let z = hi[2]; z >= vc[2]; z--) xs(y, z); } }   // func_80302634
  return out; }
// one draw pass: the drawables in draw order, the eye blinks of those drawn (one randf each in state 0). Returns the drawn ones.
// cubes: Map key -> drawables (kept in the game's list order: each pass sorts them farthest first, a stable sort like __cube_sort's).
// fxTouchSparkle_draw -> code_BD100.c func_80344138: a sprite is drawn when it is 0..20000 in front of the camera along its look vector,
// and past 3000 only while its larger world side (x scale) is at least 0.1 of that depth
function spriteDrawn(V, pos, scale, sw, sh) { const L = V.look; const d = [fsub(pos[0], V.pos[0]), fsub(pos[1], V.pos[1]), fsub(pos[2], V.pos[2])];
  const z = fadd(fadd(fmul(L[0], d[0]), fmul(L[1], d[1])), fmul(L[2], d[2])); if (z < 0.0 || 20000.0 < z) return false;
  const a = fmul(scale, F(sw)), b = fmul(scale, F(sh)), m = b <= a ? a : b; if (3000.0 < z && F(m / z) < F(0.1)) return false; return true; }
function itemDrawn(V, d) { if (d.sprite) { if (!d.u124_7 || d.gone || !(d.u58 & 1) || d.propOn === 0) return false; return spriteDrawn(V, d.pos, F(d.scale || 1), d.sw, d.sh); }
  if (d.ln == null) return false; return actorDrawn(V, d); }
// one draw pass: every drawable's 'drawn' (marker unk14_21: cleared after each update, set by the draw), and the eye blinks of the drawn
// actors with ACTOR_FLAG_UNKNOWN_8 (one randf each in state 0), in draw order. Returns the drawn blinkers.
// cubes: Map key -> drawables (kept in the game's list order: each pass sorts them farthest first, a stable sort like __cube_sort's).
function drawPass(C, cubes, V, rand) { const drawn = [], later = [];
  if (api.whyAt) { const ord = cubeOrder(C, V); for (const L of cubes.values()) for (const d of L) if (d.pos && Math.abs(d.pos[0] - api.whyAt[0]) < 60 && Math.abs(d.pos[2] - api.whyAt[1]) < 60) console.log('    why-pass key ' + d.key + ' inOrder ' + ord.includes(d.key) + ' cam ' + V.pos.map(v => v.toFixed(0)) + ' rot ' + V.rot.map(v => v.toFixed(1))); }
  for (const L of cubes.values()) for (const d of L) d.drawn = false;
  for (const key of cubeOrder(C, V)) { const L = cubes.get(key); if (!L || !L.length) continue;
    if (api.whyAt) for (const d of L) if (Math.abs(d.pos[0] - api.whyAt[0]) < 2 && Math.abs(d.pos[2] - api.whyAt[1]) < 2) { const c = [fsub(d.pos[0], V.pos[0]), fsub(d.pos[1], V.pos[1]), fsub(d.pos[2], V.pos[2])]; console.log('    why ' + key + ' cubeVis=' + (key === 'out' || key === 'global' || V.cube(key.split(',').map(Number))) + ' dist=' + Math.sqrt(dot3(c, c)).toFixed(1) + ' sphere=' + V.sphere(d.pos, fmul(fmul(F(d.gn), F(d.scale || 1)), F(d.scale || 1))) + ' u124_7=' + d.u124_7 + ' u58=' + d.u58 + ' propOn=' + d.propOn + ' gn=' + d.gn + ' ln=' + d.ln + ' dd=' + d.dd + ' fl=' + d.flags.toString(16) + ' drawn=' + itemDrawn(V, d)); }
    if (key !== 'out' && key !== 'global' && !V.cube(key.split(',').map(Number))) continue;
    if (L.length >= 2) { const dk = d => { const p = d.pos.map(v => Math.trunc(F(v)) << 16 >> 16); let s = 0; for (let k = 0; k < 3; k++) { const e = p[k] - V.w[k]; s = (s + Math.imul(e, e)) | 0; } return s; };   // s16 prop position vs vec3w
      const ks = new Map(L.map(d => [d, dk(d)])); L.sort((a, b) => ks.get(b) - ks.get(a)); }
    for (const d of L) { if (d.flags & FLAG17) { later.push(d); continue; } const vis = itemDrawn(V, d); d.drawn = vis && !NOFLAG.has(d.draw); if (d.drawn && (d.flags & FLAG8) && !d.sprite) { drawn.push(d); d._pre = [d.blink | 0, d.blinkN | 0]; blink(d, rand); } if (vis && d.h && d.h.drawFx) { const t = rand.tag; rand.tag = 'drawfx'; d.h.drawFx(V); rand.tag = t; } } }
  for (const d of later) { const vis = itemDrawn(V, d); d.drawn = vis && !NOFLAG.has(d.draw); if (d.drawn && (d.flags & FLAG8) && !d.sprite) { drawn.push(d); d._pre = [d.blink | 0, d.blinkN | 0]; blink(d, rand); } if (vis && d.h && d.h.drawFx) { const t = rand.tag; rand.tag = 'drawfx'; d.h.drawFx(V); rand.tag = t; } }   // ACTOR_FLAG_UNKNOWN_17 (marker unk40_22): drawn after the cubes (core2_A5BC0_drawUnknownMarkers)
  return drawn; }
function blink(d, rand) { const t = rand.tag; rand.tag = 'blink';
  switch (d.blink | 0) { case 0: if (rand.f() < 0.03) d.blink = 1; break; case 1: if (d.blinkN === 3) d.blink = 2; else d.blinkN++; break; case 2: d.blinkN--; if (d.blinkN === 0) d.blink = 0; break; }
  rand.tag = t; }
const api = { View, modelDrawn, actorDrawn, spriteDrawn, itemDrawn, cubeKey, cubeOrder, drawPass, blink, GATE, func_80256E24 };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKVIEW = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
