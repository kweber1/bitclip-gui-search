// eggs.js -- Claude 2026-11-30: the eggs Banjo fires (src/core2/code_CC1E0.c fxegg_*, moved by code_BDCC0.c), as things that fly and hit.
//  * Forward egg (C-Up, bsegghead at 0.4704 of its animation): starts 80 above Banjo and 70 ahead of him (along his yaw), first checks the line
//    from his position + 80 to there against the room (func_80244D94, 15 longer), then flies 800 / s along his yaw + 4 degrees, level
//    (projectile mode 1: no gravity; a room hit stops it and it breaks), up to 2 s.
//  * Backward egg (C-Down, bseggass at 0.3837): starts 60 above Banjo, 18 behind him, flies 200 / s backwards (yaw + 180 + randf * 6 - 3)
//    and 700 + randf * 20 up, gravity -2200 (mode 4): it bounces off the room (velocity mirrored, at least 250 up) for 3 s.
//  * Each update: the trail sparkles (one every 0.0333 .. 0.1 s by age: 3 randf2 + 1 randf, then the sparkle's own 3 randf2 = 7 random
//    numbers each), then actors: a sphere of radius 30, 30 above where the egg was before this move (its marker), touching an actor's hitboxes (func_80320EB0) -> the actor's row of
//    the collision table, "egg" column (func_8033D410): the hit counts as for Banjo's attacks (health, ow / die scripts) and the egg is gone.
//    An actor whose column is 0 lets it pass. Not done: actors with no row (Croctus, Leaky, the egg pots ...: their own egg code).
// Random numbers: the backward egg's two at the press (the player's update), the trail's 7 per sparkle (the sparkle pool is assumed free).
(function (root) {
const F = Math.fround; const BKC = typeof require !== 'undefined' ? require('./collide.js') : root.BKCollide;
const DTOR = 3.141592654 / 180.0;   // BAD_DTOR (as subaddie.js)
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const sin = a => SIN ? SIN.s(a) : F(Math.sin(a)), cos = a => SIN ? SIN.c(a) : F(Math.cos(a));
const yawVec = (yaw, d) => { const a = F(yaw * DTOR); return [F(d * sin(a)), 0, F(d * cos(a))]; };   // func_80256E24(out, 0, yaw, 0, 0, d)
const mapF = (v, a, b, c, d) => { if (b === a) return d; const r = F(F(F(F(v - a) / F(b - a)) * F(d - c)) + c); return c < d ? Math.min(Math.max(r, c), d) : Math.max(Math.min(r, c), d); };
const FILT = 0x025E0080;
function line15(W, a, b, n) {   // func_80244D94: the line made 15 longer; on a hit b becomes the hit point less 15
  const d = [F(b[0] - a[0]), F(b[1] - a[1]), F(b[2] - a[2])]; const l = F(Math.sqrt(F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2])))); if (!l) return null;
  const e = d.map(v => F(F(v / l) * 15)); const s = [F(b[0] + e[0]), F(b[1] + e[1]), F(b[2] + e[2])];
  const t = W && W.line ? W.line(a, s, n, FILT) : null; if (!t) return null; for (let k = 0; k < 3; k++) b[k] = F(s[k] - e[k]); return t; }
// gccube.c func_80303D78 -> code_A5BC0.c func_803322F0: the props in the 27 cubes around the egg's marker (z, y, x order; each cube's props
// in order), then the global cube; an actor with a hitbox list is tested with it (collide.js touches), one without by its marker sphere
// (half the model's size, about the model's centre: func_803320BC / func_80331F54)
function firstProp(env, list, at, c) { const D = env.drawD, C = env.cubeC; let best = null, bk = Infinity;
  const ci = at.map(v => { const w = Math.trunc(F(v)); return w >= 0 ? Math.trunc(w / 1000) : Math.trunc(w / 1000) - 1; });
  for (const h of list) { if (h.dead || h.collidable === false || !h.mdl) continue;
    let hit; if (h.mdl.hit) hit = BKC.touches(h, c, 30); else { const sc = F(h.scale || 1), R = F(Math.trunc(F(h.mdl.norm)) * sc); const mc = h.mdl.center.map(v => Math.trunc(F(v * sc)));
      const p = (h.mpos || h.pos).map(v => Math.trunc(v)); const d = [0, 1, 2].map(k => F(F(p[k] + mc[k]) - c[k])); const r = F(R + 30); hit = F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2])) < F(r * r); }
    if (!hit) continue;
    let key = Infinity; const dr = h._dr; if (D && dr && dr.key != null) { const L = D.cubes.get(dr.key) || []; const j = L.indexOf(dr);
      if (dr.key === 'global') key = 27e6 + j; else { const k = String(dr.key).split(',').map(Number); const o = [k[0] - ci[0] + 1, k[1] - ci[1] + 1, k[2] - ci[2] + 1];
        if (o.every(x => x >= 0 && x <= 2)) key = ((o[2] * 3 + o[1]) * 3 + o[0]) * 1e6 + j; else continue; } }
    if (key < bk) { bk = key; best = h; } }
  return best; }
let PART_ = null; const PARTF = () => { if (!PART_) { try { PART_ = typeof require !== 'undefined' ? require('../bkpart.js') : root.BKPART; } catch (e) { PART_ = null; } } return PART_; };
class Eggs {
  constructor(env) { this.env = env; this.list = []; }
  fire(q) { const env = this.env, r = env.rand; const kind = q.kind, pos = q.pos.map(F), yaw = F(q.yaw); if (typeof process !== 'undefined' && process.env.EGG_TRACE) console.log('    egg fire gt ' + env.globalTimer + ' ' + kind + ' pos ' + pos.map(v => v.toFixed(3)) + ' yaw ' + yaw);   // q: Banjo's place when the egg came out (bkmove_misc.js eggQ)
    if (kind === 'head') { const a = [pos[0], F(pos[1] + 80), pos[2]]; const o = yawVec(yaw, 70); const p = [F(a[0] + o[0]), F(a[1] + o[1]), F(a[2] + o[2])]; line15(env.world, a, p, [0, 0, 0]);
      const v = yawVec(F(yaw + 4), 800); const e = { kind: 1, pos: p, vel: [v[0], 0, v[2]], g: [0, 0], age: 0, trail: 0, size: 20 }; this.list.push(e); return e; }
    else { let y = F(yaw + 180); y = y >= 360 ? F(y - 360) : y; const o = yawVec(y, -18); const p = [F(pos[0] + o[0]), F(F(pos[1] + o[1]) + 60), F(pos[2] + o[2])];
      const t = F(F(r.f() * 6) - 3); const v = yawVec(F(y + t), 200); v[1] = F(F(r.f() * 20) + 700); const e = { kind: 4, pos: p, vel: v, g: [F(-2200), F(-22000)], age: 0, trail: 0, size: 20 }; this.list.push(e); return e; } }
  move(e, dt) { const W = this.env.world;   // func_80344F48 + modes 1 / 4
    e.vel[1] = F(e.vel[1] + F(e.g[0] * dt)); if (e.vel[1] < F(dt * e.g[1])) e.vel[1] = F(dt * e.g[1]);
    const to = [F(e.pos[0] + F(e.vel[0] * dt)), F(e.pos[1] + F(e.vel[1] * dt)), F(e.pos[2] + F(e.vel[2] * dt))]; const n = [0, 0, 0];
    if (line15(W, e.pos, to, n)) { if (e.kind === 1) e.vel = [0, 0, 0]; else { e.bounced = true; const v = e.vel.map(x => F(-x)); const d = F(F(F(v[0] * n[0]) + F(v[1] * n[1])) + F(v[2] * n[2])); e.vel = [0, 1, 2].map(k => F(F(n[k] * F(2 * d)) - v[k])); e.vel[1] = Math.max(e.vel[1], 250); } }   // func_80257DB0
    e.pos = to; }
  // one egg's update as fxegg_head_update / fxegg_ass_update run it (engine/bkfx.js types 1 / 4): the trail sparkles (common particles 0xB at the
  // egg's place before this move, 3 randf2 + randf, then the sparkle's own numbers), the hits, then the move (commonParticle_update)
  step(e, list, P, M, dt0) { const env = this.env, dt = dt0 != null ? F(dt0) : env.dt, r = env.rand; e.prev = e.pos.slice();
    let t = F(e.trail - dt); const st = mapF(e.age, 0, e.kind === 1 ? 2 : 3, F(0.0333), F(0.1));
    while (t <= 0) { t = F(t + st); const q = [F(e.pos[0] + r.f2(-8.0, 8.0)), F(e.pos[1] + r.f2(-8.0, 8.0)), F(e.pos[2] + r.f2(-8.0, 8.0))]; r.f();
      if (M) M.add(0xB, p => { p.pos = q; p.life = F(0.15); }); else { r.f(); r.f(); r.f(); } }
    e.trail = t; let gone = false, shatter = false; const cp = e.prev; const c = [Math.trunc(cp[0]), Math.trunc(cp[1]) + 30, Math.trunc(cp[2])];
    const first = firstProp(env, list, cp, c);   // func_803531C8: only the first prop the egg's marker touches (func_80320EB0) counts
    if (first) { const h = first, row = BKC.TABLE[h.markerId];
      const v = row ? (row[8] | row[0]) : 0; if (v) { if (typeof process !== 'undefined' && process.env.EGG_TRACE) console.log('    egg hit gt ' + env.globalTimer + ' ' + (h.name || h.id) + ' state ' + h.state + ' marker ' + h.markerId.toString(16) + ' egg ' + c); BKC.hit(h, P, BKC.dec(v), e.prev); gone = true; shatter = !(h.model === 0x29D || (h.T && h.T.model === 0x29D)); } }   // fxegg_collide: the hit counts -> eggshell pieces
    if (!gone && e.kind === 1 && !e.vel[0] && !e.vel[1] && !e.vel[2]) { gone = true; shatter = true; }   // fxegg_head_update: stopped by the room on its last move
    if (!gone && e.kind !== 1 && e.age > 0.6 && P && P.pos) { const dx = F(P.pos[0] - e.pos[0]), dz = F(P.pos[2] - e.pos[2]);   // fxegg_isCollidingWithPlayer: Banjo picks it up again
      if (P.pos[1] < e.pos[1] && e.pos[1] < F(P.pos[1] + 100.0) && F(F(dx * dx) + F(dz * dz)) < 4900.0) gone = true; }
    if (!gone) { e.size = Math.min(e.size + (e.kind === 1 ? 4 : 8), 50); e.age = F(e.age + dt);
      if (e.kind === 1) { if (2.0 < e.age) gone = true; } else if (2.8 < e.age && (e.bounced || e.age > 3.5)) { gone = true; shatter = true; } }
    if (gone && shatter && M && M.env && M.env.pem && PARTF()) PARTF().eggShatter(M.env.pem, e.pos);   // fxegg_shatter: eggShatter_new (5 pieces)
    if (!gone) this.move(e, dt);   // commonParticle_update: the projectile's move after its type's update
    if (gone) this.list = this.list.filter(x => x !== e); return !gone; }
  update(list, P) { const env = this.env, dt = env.dt, r = env.rand; const keep = [];
    for (const e of this.list) { e.prev = e.pos.slice(); this.move(e, dt);
      let t = F(e.trail - dt); const step = mapF(e.age, 0, e.kind === 1 ? 2 : 3, F(0.0333), F(0.1)); while (t <= 0) { t = F(t + step); for (let k = 0; k < 3; k++) r.f(); r.f(); for (let k = 0; k < 3; k++) r.f(); } e.trail = t;   // the trail sparkles (func_80354030 -> func_803540B4)
      let gone = false; const cp = e.prev; const c = [Math.trunc(cp[0]), Math.trunc(cp[1]) + 30, Math.trunc(cp[2])];   // the egg marker's place: where the egg was before this update's move (BizHawk: the hit update and Gruntilda's knock-back direction)
      for (const h of list) { if (h.dead || h.collidable === false || !h.mdl) continue; if (!BKC.touches(h, c, 30)) continue; const row = BKC.TABLE[h.markerId]; if (!row) continue;   // func_803531C8
        const v = row[8] | row[0]; if (v) { if (typeof process !== 'undefined' && process.env.BUNDLE_TRACE) console.log('  egg hit: pos ' + e.pos.map(x => x.toFixed(3)) + ' prev ' + e.prev.map(x => x.toFixed(3)) + ' vel ' + e.vel.map(x => x.toFixed(2)) + ' age ' + e.age); BKC.hit(h, P, BKC.dec(v), e.prev);   /* the egg marker's place is where the egg was before this move (BizHawk: Gruntilda's knock-back direction) */ gone = true; env.eggHits = (env.eggHits || 0) + 1; } break; }
      if (!gone && e.kind === 1 && !e.vel[0] && !e.vel[1] && !e.vel[2]) gone = true;   // stopped by the room: it breaks
      e.size = Math.min(e.size + 4, 50); e.age = F(e.age + dt); if (e.age > (e.kind === 1 ? 2 : 3)) gone = true;
      if (!gone) keep.push(e); }
    this.list = keep; }
  snap() { return this.list.map(e => [+e.pos[0].toFixed(1), +e.pos[1].toFixed(1), +e.pos[2].toFixed(1), 0x708, +(e.size / 50).toFixed(2)]); }
  save() { return JSON.stringify(this.list); } restore(s) { this.list = JSON.parse(s || '[]'); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Eggs }; else root.Eggs = Eggs;
})(typeof self !== 'undefined' ? self : this);
