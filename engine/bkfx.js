// bkfx.js -- Claude 2026-11-30: the random numbers Banjo's own effects use, and the common particles (dust, smoke) as markers in the
// 1000-unit cubes. Ported from the n64decomp banjo-kazooie sources:
//   core2/code_13A00.c  func_8029AD28 / func_8029AE74 (a footstep at an animation time), func_8029ACD4 (where and on what)
//   core2/code_6D490.c  func_802F4420 (the floor's sound type: 0 without floor flags, 4 when the floor is 0..60 above Banjo, else
//                       code_9D640.c func_803246B4), func_802F4690 -> func_802F4604 -> func_802F4554: randf2 for the volume (every
//                       type 1..15 has a sound); then func_8029AB14 (types 4 and 0xB: a splash, not simulated yet)
//   core2/code_B850.c   func_802927E0 (dust): code_CBD10.c func_80352CF4 -> commonParticle_new(7): the particle's marker is made at
//                       (0,0,0) (code_A5BC0.c func_8032F21C: one randf), type 7's init func_80352DE4 draws 3 colours and a rotation
//                       (randf x 4) and places it on Banjo (a cube change: one randf); func_80352CF4 then puts it 10 above Banjo
//                       with the given velocity (y 40). commonParticle_update (gsworld_update, after Banjo): type 7 update
//                       (func_80352F58: freed when its 20-step sprite animation has run, 1/30 s a step), the projectile move
//                       (code_BDCC0.c type 2: position += velocity x dt), then the marker's cube (another randf when it changes).
// The effects of Banjo's update are queued (P.fxQ) and run by the actors' tick right after Banjo's joy_update number, so the numbers come
// in the game's order (Banjo updates after the actors). Values that only colour or turn a particle are drawn but not kept.
(function (root) {
'use strict';
const F = Math.fround;
const VW = root.BKVIEW || (typeof require !== 'undefined' ? require('./bkview.js') : null);
const BK = root.BK || (typeof require !== 'undefined' ? require('./bkcol.js') : null);
const BAD_DTOR = 3.141592654 / 180.0;
const LIMIT = 40;   // PARTICLE_LIMIT
class CommonParticles {
  constructor(env) { this.env = env; this.slot = new Array(LIMIT).fill(null); }
  _r(tag) { const R = this.env.rand; if (!R) return 0; const t = R.tag; R.tag = tag; const v = R.f(); R.tag = t; return v; }
  _r2(tag, a, b) { const R = this.env.rand; if (!R) return 0; const t = R.tag; R.tag = tag; const v = R.f2(a, b); R.tag = t; return v; }
  _C() { return this.env.cubeC || null; }
  _place(p, pos) { const C = this._C(); if (!C) return; const k = VW.cubeKey(C, pos); if (k !== p.key) { p.key = k; this._r('cube'); } }   // func_8032F64C -> func_8032F470
  // commonParticle_new(type) + the caller's setup; returns the particle or null when all 40 are in use
  add(type, setup, pre) { const i = this.slot.indexOf(null); if (i < 0) return null; const C = this._C();
    const p = { type, key: C ? VW.cubeKey(C, [0, 0, 0]) : null, pos: [0, 0, 0], vel: [0, 0, 0], motion: 0, steps: 1, step: 0, remain: 0, stopped: false };
    this._r('cube');   // func_8032FBE4 -> marker_init -> func_8032F21C at (0,0,0)
    this.slot[i] = p; if (pre) pre(p); const T = TYPES[type]; if (T && T.init) T.init(this, p); this._place(p, p.pos); if (setup) setup(p); return p; }
  // commonParticle_update: each particle in slot order: its type's update (may free it), then the projectile move, its sprite animation, its cube
  update(dt) { dt = F(dt);
    for (let i = 0; i < LIMIT; i++) { const p = this.slot[i]; if (!p) continue; const T = TYPES[p.type];
      if (T && T.update && T.update(this, p, dt) === false) { this.slot[i] = null; continue; }
      if (p.motion === 2) p.pos = [0, 1, 2].map(k => F(p.pos[k] + F(p.vel[k] * dt)));
      spriteStep(p, dt); this._place(p, p.pos); } }
  save() { return this.slot.map(p => p ? Object.assign(JSON.parse(JSON.stringify(Object.assign({}, p, { owner: null }))), { owner: p.owner || null }) : null); }   // (the owner actor is kept by reference)
  restore(s) { this.slot = s ? s.map(p => p ? Object.assign(JSON.parse(JSON.stringify(Object.assign({}, p, { owner: null }))), { owner: p.owner || null }) : null) : new Array(LIMIT).fill(null); }
}
// anim/sprite.c: ONCE playback (steps of `dur` 30ths of a second)
function spriteLoop(p, steps) { p.steps = steps; p.step = 0; p.stopped = false; p.remain = F(0 + F(1 * (1.0 / 30.0) * 1)); }
function spriteStep(p, dt) { if (p.stopped) return; p.remain = F(p.remain - dt); while (p.remain <= 0.0) { p.step++; if (p.steps <= p.step) { p.step--; p.stopped = true; } p.remain = F(p.remain + F(1 * (1.0 / 30.0) * 1)); } }
const TYPES = {
  7: { init(M, p) { M._r('fx'); M._r('fx'); M._r('fx'); M._r('fx');   // func_80352DE4: colour x3 (func_80352D9C), rotation
         p.pos = M.env.playerPos ? M.env.playerPos.slice() : [0, 0, 0]; p.vel = [0, F(40), 0]; p.motion = 2; spriteLoop(p, 20); },
       update(M, p) { if (p.stopped) return false; } },   // func_80352F58
  8: { init(M, p) { const a = M._r2('fx', -2.0, 2.0); M._r2('fx', -10.0, 10.0); const c = M._r2('fx', -2.0, 2.0);   // jiggyShine_init (code_CC1E0.c)
         const md = p.owner && p.owner.model; const keep = md === 0x3BB || md === 0x3BC || md === 0x3C0 || md === 0x551 || md === 0x3C1 || md === 0x3C2;   // Jinjos keep a drift
         p.off = keep ? [a, 0, c] : [0, 0, 0]; p.acc = keep ? [0, F(-0.05), 0] : [0, 0, 0]; p.v = [0, 0, 0]; p.n = 20; p.motion = 3; p.stopped = true; },
       update(M, p) { p.n--; if (p.n < 0) return false;   // jiggyShine_update: 21 updates; the first 5 at the actor's model point (as last drawn)
         let b = p.pos; if (p.n >= 0x10) { const o = p.owner; const q = o && o.refPoint ? o.refPoint(p.ref) : null; b = q ? q.map(F) : (o ? o.pos.map(F) : p.pos); }
         p.v = p.v.map((x, k) => F(x + p.acc[k])); p.off = p.off.map((x, k) => F(x + p.v[k])); p.pos = b.map((x, k) => F(x + p.off[k])); } },
  0x11: { init(M, p) { M._r('fx'); p.t = 0; p.life = F(0.45); p.motion = 3; p.stopped = true; },   // func_8035261C: size 60..80 (randf); the sparkle stays put
          update(M, p, dt) { p.t = F(p.t + dt); if (p.life < p.t) return false; } },   // func_803526DC: gone after 0.45 s
};
// a sparkle on an actor's model point (commonParticle_add(marker, ref, func_80329904) + commonParticle_new(8, drawn)): honeycombs, Jinjos
function shine(M, owner, ref) { return M.add(8, null, p => { p.owner = owner; p.ref = ref; }); }
// code_CB610.c func_803525A0: a white sparkle (common particle 0x11) at pos (Mumbo tokens)
function sparkle(M, pos) { return M.add(0x11, p => { p.pos = pos.map(F); }); }
// func_80352CF4: a dust puff at pos moving with vel (after commonParticle_new(7))
function dust(M, pos, vel /* , size from, size to: no random numbers */) { return M.add(7, p => { p.pos = pos.map(F); p.vel = vel.map(F); }); }
// func_802927E0(yaw, speed): dust at Banjo + 10 up, moving along yaw at speed x 0.51, 40 up
function func_802927E0(M, ppos, yaw, speed) { speed = F(speed * 0.51); const y = F(F(yaw) * BAD_DTOR);
  return dust(M, [ppos[0], F(ppos[1] + 10.0), ppos[2]], [F(BK.lib_sinf(y) * speed), F(40), F(BK.lib_cosf(y) * speed)]); }
// a footstep (func_8029AE74): the floor's sound type, then randf2 for the volume when it has a sound
function footstep(M, q, surface_type) { let t = 0;
  if (q.flags) { const f0 = F(q.floorY - q.pos[1]); t = (0.0 < f0 && f0 < 60.0) ? 4 : surface_type(q.map, q.flags); }
  if (t >= 1 && t <= 15) M._r('step');
  if (t === 4 || t === 0xB) M.unsupported = (M.unsupported || 0) + 1;   // the splash (func_8029AA3C: an emitter of 5 particles) is not simulated yet
  return t; }
// a landing (func_8029AE1C -> func_802F46F4): the sound table D_80368F30 has types 1..12; its callback's splash (types 4 / 0xB or in water) is not simulated yet
function landing(M, q, surface_type) { let t = 0;
  if (q.flags) { const f0 = F(q.floorY - q.pos[1]); t = (0.0 < f0 && f0 < 60.0) ? 4 : surface_type(q.map, q.flags); }
  if (t === 4 || t === 0xB || q.inWater) M.unsupported = (M.unsupported || 0) + 1;
  if (t >= 1 && t <= 12) M._r('land');
  return t; }
// run Banjo's queued effects (engine/bkmove_fx.js) in order
function runQueue(M, Q, surface_type) { for (const e of Q) { M.env.playerPos = e.pos;
  if (e.k === 'step') footstep(M, e, surface_type); else if (e.k === 'land') landing(M, e, surface_type); else if (e.k === 'dust') func_802927E0(M, e.pos, e.yaw, e.speed); } }
const api = { CommonParticles, func_802927E0, dust, sparkle, shine, footstep, landing, runQueue, TYPES };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKFX = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
