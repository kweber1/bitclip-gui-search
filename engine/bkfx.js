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
  _place(p, pos) { const C = this._C(); if (!C) return; const k = VW.cubeKey(C, pos); if (k !== p.key) { p.key = k; if (typeof process !== 'undefined' && process.env.CUBE_TRACE) console.log('    cube fx type ' + p.type + ' ' + pos.map(Math.round)); this._r('cube'); } }   // func_8032F64C -> func_8032F470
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
      else if (p.motion === 5) { p.vel[1] = F(p.vel[1] + F(p.g[0] * dt)); if (p.vel[1] < F(dt * p.g[1])) p.vel[1] = F(dt * p.g[1]); p.pos = [0, 1, 2].map(k => F(p.pos[k] + F(p.vel[k] * dt))); }   // code_BDCC0.c func_80344F48
      spriteStep(p, dt); this._place(p, p.pos); } }
  save() { return this.slot.map(p => p ? Object.assign(JSON.parse(JSON.stringify(Object.assign({}, p, { owner: null, egg: null }))), { owner: p.owner || null, egg: p.egg ? JSON.parse(JSON.stringify(p.egg)) : null }) : null); }   // (the owner actor is kept by reference)
  restore(s) { this.slot = s ? s.map(p => p ? Object.assign(JSON.parse(JSON.stringify(Object.assign({}, p, { owner: null, egg: null }))), { owner: p.owner || null, egg: p.egg ? JSON.parse(JSON.stringify(p.egg)) : null }) : null) : new Array(LIMIT).fill(null); if (this.env.eggs) this.env.eggs.list = this.slot.filter(p => p && p.egg).map(p => p.egg); }
}
// anim/sprite.c: ONCE playback (steps of `dur` 30ths of a second)
function spriteLoop(p, steps) { p.steps = steps; p.step = 0; p.stopped = false; p.remain = F(0 + F(1 * (1.0 / 30.0) * 1)); }
function spriteStep(p, dt) { if (p.stopped) return; p.remain = F(p.remain - dt); while (p.remain <= 0.0) { p.step++; if (p.steps <= p.step) { p.step--; p.stopped = true; } p.remain = F(p.remain + F(1 * (1.0 / 30.0) * 1)); } }
// Banjo's eggs (types 1 / 4, code_CC1E0.c fxegg_*): engine/actors/eggs.js moves them, hits actors and makes the trail; here they are
// common particles (their marker's numbers, their place in the slots and the update order)
function egg(M, q) { const E = M.env.eggs; if (!E) return null; return M.add(q.kind === 'head' ? 1 : 4, null, p => { p.q = q; }); }
const EGG = { init(M, p) { const e = M.env.eggs.fire(p.q); p.egg = e; p.pos = e ? e.pos.slice() : [0, 0, 0]; p.motion = 0; p.stopped = true; delete p.q; },
  update(M, p, dt) { const E = M.env.eggs, c = M.env.eggCtx || { all: [], P: null }; if (!p.egg || !E.step(p.egg, c.all, c.P, M, dt)) return false; p.pos = p.egg.pos.slice(); } };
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
  1: EGG, 4: EGG,
  // code_CD0A0.c type 0xB (an egg's trail sparkle): its velocity 3 x randf2(-100, 100), gravity -600 (fall at most 22000 x dt), gone after its life
  0xB: { init(M, p) { p.vel = [M._r2('fx', -100.0, 100.0), M._r2('fx', -100.0, 100.0), M._r2('fx', -100.0, 100.0)]; p.motion = 5; p.g = [F(-600), F(-22000)]; p.t = 0; p.stopped = true; },
         update(M, p, dt) { const t = F(p.t + dt); p.t = t; if (p.life < t) return false; } },
  0x11: { init(M, p) { M._r('fx'); p.t = 0; p.life = F(0.45); p.motion = 3; p.stopped = true; },   // func_8035261C: size 60..80 (randf); the sparkle stays put
          update(M, p, dt) { p.t = F(p.t + dt); if (p.life < p.t) return false; } },   // func_803526DC: gone after 0.45 s
};
// a sparkle on an actor's model point (commonParticle_add(marker, ref, func_80329904) + commonParticle_new(8, drawn)): honeycombs, Jinjos
function shine(M, owner, ref) { return M.add(8, null, p => { p.owner = owner; p.ref = ref; }); }
// code_CB610.c func_803525A0: a white sparkle (common particle 0x11) at pos (Mumbo tokens)
function sparkle(M, pos) { return M.add(0x11, p => { p.pos = pos.map(F); }); }
// code_B850.c func_802929F8 (the crouch slowing from a run): a puff 40 left, 40 right, then 30 ahead of Banjo along the target yaw, in turn
// (D_80363790, a global counter: from 0 here), 10 up, rising 40 / s (func_80292864)
function func_802929F8(M, ppos, yaw) { const c = M.env.dust3N | 0; M.env.dust3N = c + 1 >= 3 ? 0 : c + 1;
  const a = c === 0 ? F(yaw - 20.0) : c === 1 ? F(yaw + 20.0) : F(yaw), d = c === 2 ? 30.0 : 40.0; const y = F(a * BAD_DTOR);
  return dust(M, [F(ppos[0] + F(BK.lib_sinf(y) * d)), F(ppos[1] + 10.0), F(ppos[2] + F(BK.lib_cosf(y) * d))], [0, F(40), 0]); }
// func_80352CF4: a dust puff at pos moving with vel (after commonParticle_new(7))
function dust(M, pos, vel /* , size from, size to: no random numbers */) { return M.add(7, p => { p.pos = pos.map(F); p.vel = vel.map(F); }); }
// func_802927E0(yaw, speed): dust at Banjo + 10 up, moving along yaw at speed x 0.51, 40 up
function func_802927E0(M, ppos, yaw, speed) { speed = F(speed * 0.51); const y = F(F(yaw) * BAD_DTOR);
  return dust(M, [ppos[0], F(ppos[1] + 10.0), ppos[2]], [F(BK.lib_sinf(y) * speed), F(40), F(BK.lib_cosf(y) * speed)]); }
// a footstep (func_8029AE74 -> func_802F4690): the floor's sound type, randf2 for the volume when it has a sound (types 1..15), then its callback
// func_8029AB14: on types 4 / 0xB a splash (func_8029AA3C: a ripple under Banjo (type 2, 0 in the MMM bathroom), then 5 drops (engine/bkpart.js))
function footstep(M, q, surface_type) { let t = 0;
  if (q.flags) { const f0 = F(fy(q) - q.pos[1]); t = (0.0 < f0 && f0 < 60.0) ? 4 : surface_type(q.map, q.flags); }
  if (t >= 1 && t <= 15) M._r('step');
  if (typeof process !== 'undefined' && process.env && process.env.FX_TRACE) console.log('    footstep t=' + t + ' flags=' + (q.flags >>> 0).toString(16) + ' waterY=' + fy(q) + ' y=' + q.pos[1] + ' map=' + q.map + ' inWater=' + q.inWater);
  if (t === 4 || t === 0xB) splashStep(M, q);
  return t; }
// a landing (func_8029AE1C -> func_802F46F4): for the floor types of the table D_80368F30 (1..12) its callback func_8029AC34 first (a splash on
// types 4 / 0xB or in water: func_8029A990, a ripple (type 1) and 10 drops), then randf2 for the sound
function landing(M, q, surface_type) { let t = 0;
  if (q.flags) { const f0 = F(fy(q) - q.pos[1]); t = (0.0 < f0 && f0 < 60.0) ? 4 : surface_type(q.map, q.flags); }
  if (t >= 1 && t <= 12) { if (t === 4 || t === 0xB || q.inWater) splashLand(M, q); M._r('land'); }
  return t; }
// floor_getCurrentFloorYPosition: the tracker's posY (the water surface it found), not the solid floor (engine/bkcol.js Tracker)
const fy = q => q.waterY != null ? q.waterY : q.floorY;
const PARTF = () => root.BKPART || (typeof require !== 'undefined' ? require('./bkpart.js') : null);
function splashStep(M, q) { const PE = M.env.pem, PT = PARTF(); if (!PE || !PT) { M.unsupported = (M.unsupported || 0) + 1; return; }
  const at = [q.pos[0], F(fy(q)), q.pos[2]]; const ft = q.at ? [q.at[0], F(fy(q)), q.at[2]] : at;   /* the ripple under Banjo, the drops from his foot */ const r = PT.ripple(PE, q.map === 0x2C ? 0 : 2, at, true); if (r) r.emitN(1);
  let h = F(q.hvel || 0); const s = F(F(F(h - 0) / F(500 - 0)) * F(250 - 70) + 70); const sp = h <= 0 ? F(70) : h >= 500 ? F(250) : s;   // ml_map_f(speed, 0, 500, 70, 250)
  const e = PT.splash(PE, ft, 8.0); e.vel = [F(-sp), F(300), F(-sp), sp, F(350), sp]; e.spherical = false; e.emitN(5); }
function splashLand(M, q) { const PE = M.env.pem, PT = PARTF(); if (!PE || !PT) { M.unsupported = (M.unsupported || 0) + 1; return; }
  const at = [q.pos[0], F(fy(q)), q.pos[2]]; const r = PT.ripple(PE, q.map === 0x2C ? 0 : 1, at, true); if (r) r.emitN(1);
  const e = PT.splash(PE, at, 25.0); e.vel = [F(-350), F(300), F(-350), F(350), F(500), F(350)]; e.spherical = false; e.emitN(10); }
// bs/swim.c bsswim_idle_update: on every 8th update a 50 % roll for a ripple (func_8029C304(1)), then a 50 % roll for a bubble
// (__bsswim_createBubble: only with water found (unk59): a roll for the foot, func_8029B950 = bubbles rising to the water surface, 1)
function swimIdle(M, q) { const gt = M.env.globalTimer | 0; const PE = M.env.pem, PT = PARTF(); if ((gt & 7) !== 0) return;
  if (M._r('swim') < 0.5) { if (PE && PT) { const r = PT.ripple(PE, 1, [q.pos[0], F(fy(q)), q.pos[2]], true); if (r) r.emitN(1); } else M.unsupported = (M.unsupported || 0) + 1; }
  if (M._r('swim') < 0.5 && q.u59) { const hb = M._r('swim') > 0.5 ? (q.h8 || q.pos) : (q.h7 || q.pos); if (PE && PT) { const e = PT.bubbles(PE, hb, 0.0, fy(q)); e.vel = [F(-60), F(-100), F(-60), F(60), 0, F(60)]; e.spherical = false; e.emitN(1); } } }
// code_14420.c func_8029C4E4 (a stroke): with water found, 3 + 2 drops thrown forward (spherical velocities around Banjo's facing)
function paddle(M, q) { if (!q.u59) return; const PE = M.env.pem, PT = PARTF(); if (!PE || !PT) { M.unsupported = (M.unsupported || 0) + 1; return; }
  const y = F(q.yaw); const h = q.at || q.pos; const e = PT.splash(PE, [h[0], F(fy(q)), h[2]], 8.0); e.spherical = true;
  e.vel = [F(-140), F(y - 35), F(200), F(-120), F(y + 35), F(250)]; e.emitN(3); e.vel = [F(-100), F(y - 35), F(300), F(-90), F(y + 35), F(400)]; e.emitN(2); }
// code_14420.c func_8029C0D0 (falling into water): ripple 3 (where there is water), 10 + 10 drops, the splash sprite (code_6D270.c), 8 bubbles going down
function waterSplash(M, q) { if (!q.u59) return; const PE = M.env.pem, PT = PARTF(); if (!PE || !PT) { M.unsupported = (M.unsupported || 0) + 1; return; }
  const wy = F(fy(q)); const at = [q.pos[0], wy, q.pos[2]]; const e = PT.splash(PE, at, 35.0); const r = PT.ripple(PE, 3, at, false); if (r) r.emitN(1);
  e.spherical = false; e.vel = [F(-350), F(300), F(-350), F(350), F(500), F(350)]; e.emitN(10); e.vel = [F(-150), F(500), F(-150), F(150), F(800), F(150)]; e.emitN(10);
  const s = PE.get('splashsprite', 3); Object.assign(s, { fadeIn: 0, fadeOut: F(0.78), frames: [0, 0], rate: [F(25.7142868), F(25.7142868)], life: [F(0.7), F(0.7)], scale0: [F(0.8), F(0.8)], scale1: [F(0.8), F(0.8)], pos: [q.pos[0], F(wy + 14.0), q.pos[2]] }); s.emitN(1);
  const b = PT.bubbles(PE, [q.pos[0], F(wy - 30.0), q.pos[2]], 20.0, wy); b.spherical = false; b.vel = [F(-60), F(-250), F(-60), F(60), F(-150), F(60)]; b.emitN(8); }
// run Banjo's queued effects (engine/bkmove_fx.js) in order
function runQueue(M, Q, surface_type) { for (const e of Q) { M.env.playerPos = e.pos;
  if (e.k === 'swimIdle') swimIdle(M, e); else if (e.k === 'paddle') paddle(M, e); else if (e.k === 'waterSplash') waterSplash(M, e); else
  if (e.k === 'step') footstep(M, e, surface_type); else if (e.k === 'land') landing(M, e, surface_type); else if (e.k === 'dust') func_802927E0(M, e.pos, e.yaw, e.speed); else if (e.k === 'rnd') M._r('basfx'); else if (e.k === 'dust3') func_802929F8(M, e.pos, e.yaw); } }
const api = { CommonParticles, func_802927E0, dust, sparkle, shine, egg, footstep, landing, runQueue, TYPES };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKFX = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
