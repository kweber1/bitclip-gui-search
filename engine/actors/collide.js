// collide.js -- Claude 2026-11-30: Banjo touching actors, as the game does it each update (core2/ba/marker.c baMarker_update):
//  * Banjo has two touch spheres (D_80363630: radius 32 and 28), at his model's reference points 1 and 2 (engine/actors/banjopose.js;
//    ba/model.c baModel_80292284), or 75 and 33 above his feet when his model is not available.
//  * An actor is touched (code_A5BC0.c func_803322F0) when its model has a hitbox list (BKModelUnk14List: boxes, cylinders, spheres;
//    core2/code_637D0.c) and a sphere is inside one of them, or otherwise when the sphere is within the model's local_norm (times the
//    actor's scale) of the model's centre point.
//  * The actor's row in the collision table (core2/code_B62B0.c) picks what happens for Banjo's active hitbox (code_6B30.c
//    hitbox_getHitboxForActor: claw, roll, fast fall, peck, barge, buster, ... or plain contact): knockback/bounce and damage for Banjo
//    (ba/marker.c baMarker_8028D7B8) and, for the actor, health per hit and which of its three collision scripts runs
//    (code_9E370.c func_8032B5C0: 0 touch, 1 ow, 2 die).
(function (root) {
const BK = typeof require !== 'undefined' ? require('../bkcol.js') : root.BK; const K = typeof require !== 'undefined' ? require('./bkanim.js') : root.BKANIM; const BP = typeof require !== 'undefined' ? require('./banjopose.js') : root.BANJOPOSE;
const TABLE = typeof require !== 'undefined' ? (() => { try { return require('../../research/actors/collision_table.json'); } catch (e) { return {}; } })() : (root.COLTABLE || {});
const F = Math.fround; const SA = { yawTo: (...a) => (typeof require !== 'undefined' ? require('./subaddie.js').yawTo : root.subaddieYawTo)(...a) };
const SPHERES = [[75, 32], [33, 28]];
// Banjo states that switch his marker's collision off (bs/*.c init -> baMarker_collisionOff): OW 0xE, fly knockback 0x18, note door 0x34, die 0x41,
// jiggy dance 0x44, pumpkin OW 0x4D, recoil 0x56, beak bomb crash 0x58, walrus OW 0x6C, splat 0x72, talon trot OW 0x7B, swimming OW 0x7F
const OFF = new Set([0x0E, 0x18, 0x34, 0x41, 0x44, 0x4D, 0x56, 0x58, 0x6C, 0x72, 0x7B, 0x7F]);
const HB = { NONE: 0, BUSTER: 1, BARGE: 2, BOMB: 3, CLAW: 4, PECK: 5, WW: 6, ROLL: 7, CLAW_DOWN: 8, CROC: 9, FALL: 0xA };
const COLS = [HB.CLAW, HB.ROLL, HB.FALL, HB.PECK, HB.BARGE, HB.BUSTER, HB.BOMB, 'egg', HB.WW, HB.CROC, 'other'];
const WW = new Set([0x1A, 0x1B, 0x1C, 0x1D, 0x1E, 0xA4, 0xA5]);
function facing(P, pos, deg) {   // playerutils.c func_8028AED4: Banjo faces the actor to within deg
  const yaw = Math.atan2(P.pos[0] - pos[0], P.pos[2] - pos[2]) * 180 / Math.PI;   // actor -> Banjo (func_80257F18)
  const a = Math.trunc((((yaw % 360) + 360) % 360) * 182.044444) & 0xFFFF, b = Math.trunc(P.yaw * 182.044444) & 0xFFFF;
  return Math.abs(0x8000 - ((a - b) & 0xFFFF)) < deg * 182.044444; }
function hitbox(P, h) {          // code_6B30.c hitbox_getHitboxForActor
  const s = P.state, v = P.v || {}, a = P.anim || {};
  switch (s) {
    case 0x0F: return (v.ph === 2 || (v.ph === 3 && v.landed === P.update)) ? HB.BUSTER : 0;
    case 0x13: return v.ph >= 2 && !(v.ph === 4 && a.anim >= 0.7) ? HB.BARGE : 0;
    case 0x06: { if (h && !facing(P, h.pos, 90)) return 0; const t = a.anim; const on = (0.0488 < t && t < 0.2488) || (0.2288 < t && t < 0.4288) || (0.4788 < t && t < 0.6788); return on ? HB.CLAW : HB.CLAW_DOWN; }
    case 0x11: if (h && !facing(P, h.pos, 60)) return 0; return HB.PECK;
    case 0x31: return v.ph < 3 ? HB.ROLL : 0;
    case 0x6E: return P.crocBite ? HB.CROC : 0;
    case 0x05: case 0x3D: if (P.vel[1] < 0 && !P.isStable()) return HB.FALL;   // falls through
    case 0x2F: if (P.vel[1] < -1400 && !P.isStable()) return HB.FALL; return 0;
    default: return WW.has(s) ? HB.WW : 0;
  } }
const dec = v => ({ pi: v >> 12 & 15, ns: v >> 10 & 3, b7: v >> 7 & 7, dmg: v >> 5 & 3, hits: v >> 2 & 7, drop: v & 3 });
// is Banjo's sphere (centre c, radius r) touching actor h?  (code_A5BC0.c func_803322F0 + code_637D0.c)
function touches(h, c, r) {
  const m = h.mdl; if (!m) return false; const sc = F(h.scale || 1); const pos = (h.mpos || h.pos).map(v => F(Math.trunc(v)));
  if (m.hit) { const H = m.hit; const d = [c[0] - pos[0], c[1] - pos[1], c[2] - pos[2]]; const rr = F(r + H.r0 * sc);
    if (H.r0 > 0 && rr * rr < d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) return false;
    const rot = [h.pitch || 0, h.rotYaw != null ? h.rotYaw : h.yaw, h.roll || 0].map(v => { let a = Math.trunc(v) % 360; if (a < 0) a += 360; return a; }); const W = BK.w2m(pos, rot, sc); const p = W.apply(c); const rs = F(r / sc);   // the marker keeps whole degrees (func_8032F6A4)
    const BM = h.bones ? h.bones() : null;
    if (BM) {   // animated (bkmodelunk14list_func_802EB8A0): each sphere's centre and an edge point go through its bone's matrix
      for (const s of H.sph) { const M = BM[s.bone]; const cc = M ? K.apply(M, s.c) : s.c, ee = M ? K.apply(M, [s.c[0] + s.r, s.c[1], s.c[2]]) : [s.c[0] + s.r, s.c[1], s.c[2]];
        const rr2 = Math.hypot(ee[0] - cc[0], ee[1] - cc[1], ee[2] - cc[2]); if (rs + rr2 >= Math.hypot(cc[0] - p[0], cc[1] - p[1], cc[2] - p[2])) { if (typeof process !== 'undefined' && process.env.TOUCH_TRACE) console.log('  touch: sphere bone ' + s.bone + ' r ' + rr2.toFixed(1) + ' centre ' + cc.map(v => v.toFixed(1)) + ' point ' + p.map(v => v.toFixed(1)) + ' dist ' + Math.hypot(cc[0] - p[0], cc[1] - p[1], cc[2] - p[2]).toFixed(1)); return s.v || 1; } }
      const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
      for (const b of H.box) {   // bkmodelunk14list_func_802EAED4: the box (turned about its centre) moved by its bone; Banjo's sphere against its six faces
        const L = new BK.Mtx(); L.translate(b.c[0], b.c[1], b.c[2]); L.roll(b.rot[2]).pitch(b.rot[0]).yaw(b.rot[1]); L.translate(-b.c[0], -b.c[1], -b.c[2]); const M = BM[b.bone];
        const T = v => { const q = L.apply(v); return M ? K.apply(M, q) : q; }; const o = T(b.min), a = sub(p, o); let ok = true;
        for (const e of [[b.min[0], b.min[1], b.max[2]], [b.max[0], b.min[1], b.min[2]], [b.min[0], b.max[1], b.min[2]]]) { const q = T(e), n = nrm(sub(o, q)); if (rs <= dot(a, n) || rs <= -dot(sub(p, q), n)) { ok = false; break; } }
        if (ok) return 1; }      // this test returns 1, not the box's own value
      for (const y of H.cyl) {   // bkmodelunk14list_func_802EB458: the cylinder's axis moved by its bone
        const L = new BK.Mtx(); L.translate(y.c[0], y.c[1], y.c[2]); L.roll(y.rot[2]).pitch(y.rot[0]).yaw(y.rot[1]); const M = BM[y.bone]; const T = v => { const q = L.apply(v); return M ? K.apply(M, q) : q; };
        const hz = Math.trunc(-y.h / 2), hz2 = Math.trunc(y.h / 2); const a = T([0, 0, hz]), b = T([0, 0, hz2]), e = sub(T([y.r, 0, hz]), a), n = nrm(sub(a, b)); const t = dot(n, sub(p, a));
        if (rs < t || rs < -dot(n, sub(p, b))) continue; const f = [a[0] + n[0] * t, a[1] + n[1] * t, a[2] + n[2] * t];
        if (!(Math.hypot(p[0] - f[0], p[1] - f[1], p[2] - f[2]) - rs > Math.hypot(e[0], e[1], e[2]))) return y.v || 1; }
      return false;
    } else
    for (const s of H.sph) { const e = [s.c[0] - p[0], s.c[1] - p[1], s.c[2] - p[2]]; if (!(Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) >= rs + s.r)) return s.v || 1; }
    for (const b of H.box) { let q = p; if (b.rot[0] || b.rot[1] || b.rot[2]) { const M = new BK.Mtx(); M.translate(b.c[0], b.c[1], b.c[2]); M.yaw(-b.rot[1]).pitch(-b.rot[0]).roll(-b.rot[2]); M.translate(-b.c[0], -b.c[1], -b.c[2]); q = M.apply(p); }
      let j = 0; for (; j < 3; j++) if (q[j] + rs <= b.min[j] || b.max[j] <= q[j] - rs) break; if (j === 3) return b.v || 1; }
    for (const y of H.cyl) { const M = new BK.Mtx(); M.yaw(-y.rot[1]).pitch(-y.rot[0]).roll(-y.rot[2]); M.translate(-y.c[0], -y.c[1], -y.c[2]); const q = M.apply(p);
      if (!(y.h / 2 <= q[2] - rs) && !(q[2] + rs <= -(y.h / 2)) && !((rs + y.r) * (rs + y.r) <= q[0] * q[0] + q[1] * q[1])) return y.v || 1; }
    return false; }
  const rad = F(Math.trunc(m.norm) * sc); const off = m.center.map(v => Math.trunc(F(v * sc)));
  const d = [pos[0] + off[0] - c[0], pos[1] + off[1] - c[1], pos[2] + off[2] - c[2]]; const R = F(rad + r); return d[0] * d[0] + d[1] * d[1] + d[2] * d[2] < R * R; }
// one update of touches; B = {list, env}; P = the Banjo state machine (bkmove Player)
function contacts(B, P) {
  if (!P) return; const env = B.env; if (env.iframes > 0) env.iframes = F(env.iframes - env.dt); if (P.state === 0xE || P.state === 0x56) env.iframes = F(0.6);
  if (OFF.has(P.state)) return;   // states whose init calls baMarker_collisionOff (until their end): nothing touches Banjo, and he touches nothing
  const pp = P.pos.map(v => Math.trunc(v)); const done = new Set(); const cs = BP && BP.touchCenters ? BP.touchCenters(P) : null; const rad = BP && BP.RADII ? BP.RADII(P) : [32, 28];
  for (let si = 0; si < 2; si++) { const r = rad[si];   // the marker sits at Banjo's position (whole units), its offset to the sphere centre is kept as s16 (banjopose.js touchCenters)
    const c = cs ? cs[si] : [pp[0], pp[1] + SPHERES[si][0], pp[2]];
    const all = B.list.some(h => h.children && h.children.length) ? B.list.flatMap(h => h.children ? h.children.concat([h]) : [h]) : B.list;   // thrown things (a Sir Slush's snowballs) touch too
    for (const h of all) { if (h.dead || h.collidable === false || done.has(h)) continue; if (h.bundle && !h.bundle.u2C) continue;   /* marker.c: a bundle in flight (func_802C9C14) touches nothing */ const tv = touches(h, c, r); if (!tv) continue; done.add(h); resolve(B, P, h, tv); } } }
// ba/marker.c baMarker_8028D71C: Banjo hurt by an actor spawned with ACTOR_FLAG_UNKNOWN_24 / 25 (unk16C_2 / unk16C_1): a dust puff 3/4 of the way
// up to his model point 5 (engine/bkpart.js dustEmit: its random numbers)
function hurtDust(env, h, P) { if (!h.dust || !env.pem) return; const PART = require('../bkpart.js'); const p = P.pos.map(F); PART.dustEmit(env.pem, 0, p, null, 0.75, 0.0, 0x7D, 0xFA); }
// the knock / bounce source is the actor marker's whole-unit position (code_EF50.c func_802960C4 case 0: func_80330FCC)
function resolve(B, P, h, part) {
  const env = B.env; if (h.filter && !h.filter(P)) return;
  if (h.markerFor) h.markerId = h.markerFor(part);   // func_803300C0: the marker id by the hitbox part touched (Nipper, Sir Slush)
  const row = TABLE[h.markerId]; const hb = hitbox(P, h);
  if (!row) { const hurts = h.hurtsPlayer; h.onTouchPlayer(P); if (hurts && env.iframes <= 0 && P.hit && P.state !== 0xE) { P.hit((h.mpos || h.pos).map(v => Math.trunc(v)), 4); env.iframes = F(1.0); env.hits = (env.hits || 0) + 1; hurtDust(env, h, P); } return; }
  for (let k = 0; k < 11; k++) { const v = k < 10 ? row[1 + k] | row[0] : row[1 + k]; if (!v) continue; const c = COLS[k];
    const ok = c === 'other' ? hb !== HB.WW : c === 'egg' ? false : hb === c; if (!ok) continue;
    const p = dec(v); const free = env.iframes <= 0 && P.state !== 0xE && P.state !== 0x56;   // baiFrame_getState() != 3 && the state can be interrupted
    if (free || !p.dmg) hit(h, P, p);   // func_8032B5C0 (the actor) runs first (func_8033D410), then Banjo's baMarker_8028D7B8
    if (free || !p.dmg) {
      if (0 < p.pi && p.pi < 6 && P.hit && env.iframes <= 0) {   /* BS_INTR_21: the hurt interrupt is refused while the invincibility frames run (code_EF50.c func_80296608), even when the table says no damage */ P.hit((h.mpos || h.pos).map(v => Math.trunc(v)), Math.min(p.pi, 5) + 2); env.iframes = F(1.0); env.hits = (env.hits || 0) + 1; hurtDust(env, h, P); }
      else if (6 < p.pi && p.pi < 0xC && (p.hits <= 1 || (h.health && h.health[p.ns]))) {   // bounce off it: BS_INTR_24 -> BS_56_RECOIL (bs/rebound.c) or the form's bounce
        const bf = P.form && P.form !== 'banjo' && P.bounce ? P.bounce : (P.recoil || P.bounce); if (bf) bf.call(P, h.pos.map(v => Math.trunc(v)), Math.max(Math.min(p.pi, 0xB), 7) + 1); }
      }
    env.lastTouch = { actor: h.roomIndex, hitbox: hb, col: k, ns: p.ns, pi: p.pi, dmg: p.dmg };
    return; } }
function hit(h, P, p, src) {   // code_9E370.c func_8032B5C0 (its own test of Banjo's invincibility is the caller's)
  let ns = p.ns, hits = p.hits; if (!h.health) h.health = [0x63, 0x63, 0x63];
  if (ns === 0) { if (hits <= 0) hits = 1; }
  let b7 = p.b7; if (hits) { h.health[ns] = Math.max(0, h.health[ns] - Math.trunc(100 / hits)); if (h.health[ns] && hits >= 2) b7 = Math.trunc(b7 / 2); }
  if (b7 && h.env) { const me = (h.mpos || h.pos).map(v => Math.trunc(v)), o = (src || P.pos).map(v => Math.trunc(v));   // the two markers' prop positions (whole numbers)
    const g = h.env.bundleG || (h.env.bundleG = { yaw: 0, rv: 1, c4c: 400 }); g.yaw = F(F(SA.yawTo(me[0], me[2], o[0], o[2])) + 90.0);   /* bundle_setYaw(func_80257204(...) + 90) */ if (typeof process !== 'undefined' && process.env && process.env.BUNDLE_TRACE) console.log('  bundle yaw ' + g.yaw + ' from ' + me + ' to ' + o + ' (' + (src || P.pos).map(v => (+v).toFixed(3)) + ')');
    h.env.d564 = b7;   // D_8036E564 (func_80326218): the last hit's value, read by the Boss Boom Box's push back
    if (h.bundleSpawn) { if (h.f21) h.bundleSpawn(b7 + 0x21); else if (!(h.markerId >= 0x1A1 && h.markerId < 0x1A5)) h.bundleSpawn(b7 + 0x18); } }   // the actor flies off as a bundle (subaddie.js)
  if (hits) {
    if (h.health[ns] === 0 || (ns !== 0 && h.dieOnAny)) { if (h.health[ns] !== 0) ns -= 1; if (ns !== 2) h.health[ns] = 0x63; h.collide(ns, P); } } }
// notes, eggs and feathers lying in the room (setup sprite props): picked up when one of Banjo's two spheres reaches the prop's sphere,
// which sits its radius above the prop (code_A5BC0.c func_803322F0, sprite branch). env.pickups: [{ i, pos, r, gone }].
function pickups(B, P) { const L = B.env.pickups; if (!P || !L || !L.length || OFF.has(P.state)) return; const pp = P.pos.map(v => Math.trunc(v)); const cs = BP && BP.touchCenters ? BP.touchCenters(P) : null; const rad = BP && BP.RADII ? BP.RADII(P) : [32, 28];
  for (let si = 0; si < 2; si++) { const r = rad[si]; const c = cs ? cs[si] : [pp[0], pp[1] + SPHERES[si][0], pp[2]];
    for (const q of L) { if (q.gone) continue; const dx = F(q.pos[0] - c[0]), dy = F(F(q.pos[1] - c[1]) + q.r), dz = F(q.pos[2] - c[2]), R = F(q.r + r);
      if (F(F(F(dx * dx) + F(dy * dy)) + F(dz * dz)) < F(R * R)) q.gone = true; } } }
const api = { contacts, pickups, touches, hitbox, dec, hit, HB, TABLE, SPHERES };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKCollide = api;
})(typeof self !== 'undefined' ? self : this);
