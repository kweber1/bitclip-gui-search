// bkpart.js -- Claude 2026-11-30: the game's particle emitters (bubbles, splashes, ripples, smoke ...) for their random numbers, their
// particles' moves and their lives. Ported from the n64decomp banjo-kazooie sources:
//   core2/particle.c   __particleEmitter_initParticle (randf2 for acceleration x3, start frame, frame rate, spawn offset x3, start scale,
//                      final scale (only when its range is not 0..0), angular velocity x3, life time (+0.001), velocity x3 (or pitch,
//                      yaw, radius when spherical)), particleEmitter_emitN / emitInVolume (+3), particleEmitter_update (each particle:
//                      age, gone at its life time, fade / scale, move, turn, accelerate, the water level, gone when outside the
//                      view by unkFC, the bounces (func_802EE974: the map's line test, or a ceiling unk78 / floor unk74), the bounce
//                      sound's randf2 when particleSfxTimer is 0, the last bounce's callback; then the continuous spawns),
//                      partEmitMgr_update (every emitter in the manager's order; auto-freed emitters removed by swap), setSpawnIntervalRange
//   core2/particleemittermanager.c  the shared emitters by index (pem_getEmitterByIndex makes one on first use, after it has been
//                      idle 1 s pem_updateAll frees it again)
//   core2/code_66D90.c func_802EDD8C (the rising bubbles), core2/fx/ripple.c (__fxRipple_create: only on water), core2/code_6D030.c
//                      func_802F4094 (Banjo's splash drops)
// Sprites' frames and colours draw no numbers and are not kept.
(function (root) {
'use strict';
const F = Math.fround;
const VW = root.BKVIEW || (typeof require !== 'undefined' ? require('./bkview.js') : null);
const BIG = 100000.0; const TR = typeof process !== 'undefined' && process.env && process.env.PART_TRACE;
const FRESH_SKIP = false;   // (particles made in an update are moved by that update's partEmitMgr_update: checked in BizHawk, TTC splash ripples)
class Emitter {
  constructor(cap, M) { this.M = M; this.cap = cap; this.list = []; this.auto_free = true; this.done = true; this.dead = false;
    this.pos = [0, 0, 0]; this.acc = [0, 0, 0, 0, 0, 0]; this.spawn = [0, 0, 0, 0, 0, 0]; this.vel = [0, 0, 0, 0, 0, 0]; this.spherical = false;
    this.sfx = 0; this.sfxVol = 0; this.bounce = F(0.9); this.floorY = F(-BIG); this.ceilY = F(BIG); this.cb = null; this.bounces = 0; this.pitch = [F(1), F(1)];
    this.frames = [0, 0]; this.rate = [0, 0]; this.scale0 = [F(1), F(1)]; this.scale1 = [0, 0]; this.ang = [0, 0, 0, 0, 0, 0];
    this.interval = [0, F(5)]; this.spawnT = 0; this.spawnFor = 0; this.life = [0, F(5)]; this.cull = 0; this.fadeIn = 0; this.fadeOut = F(1); this.drawMode = 0;
    this.water = 0; this.setInterval(0, 5); }
  r2(a, b) { return this.M._r2(a, b); }
  // particleEmitter_set*
  setInterval(a, b) { this.interval = [F(a), F(b)]; if (0.0 === this.spawnT || this.interval[1] < this.spawnT) this.spawnT = this.r2(a, b); return this; }
  // __particleEmitter_initParticle
  _init() { const p = {}; const r = (a, b) => this.r2(a, b);
    p.acc = [r(this.acc[0], this.acc[3]), r(this.acc[1], this.acc[4]), r(this.acc[2], this.acc[5])]; p.n = this.bounces;
    p.fade = 0.0 === this.fadeIn ? 1 : 0; p.frame = r(this.frames[0], this.frames[1]); p.rate = r(this.rate[0], this.rate[1]);
    p.pos = [F(this.pos[0] + r(this.spawn[0], this.spawn[3])), F(this.pos[1] + r(this.spawn[1], this.spawn[4])), F(this.pos[2] + r(this.spawn[2], this.spawn[5]))];
    p.s0 = p.scale = r(this.scale0[0], this.scale0[1]); p.sd = (0.0 === this.scale1[0] && 0.0 === this.scale1[1]) ? 0 : F(r(this.scale1[0], this.scale1[1]) - p.s0);
    p.rot = [0, 0, 0]; p.av = [r(this.ang[0], this.ang[3]), r(this.ang[1], this.ang[4]), r(this.ang[2], this.ang[5])];
    p.age = 0; p.life = F(r(this.life[0], this.life[1]) + 0.001);
    if (!this.spherical) p.vel = [r(this.vel[0], this.vel[3]), r(this.vel[1], this.vel[4]), r(this.vel[2], this.vel[5])];
    else { const pi = r(this.vel[0], this.vel[3]), ya = r(this.vel[1], this.vel[4]), ra = r(this.vel[2], this.vel[5]); p.vel = VW.func_80256E24(norm(pi), norm(ya), 0, 0, ra); }
    p.fresh = true; return p; }
  emitN(n) { for (; n > 0; n--) if (this.list.length < this.cap) { const p = this._init(); if (TR) console.log('    emit pos ' + p.pos.map(v => v.toFixed(1)) + ' vel ' + p.vel.map(v => v.toFixed(1)) + ' acc ' + p.acc.map(v => v.toFixed(0)) + ' life ' + p.life.toFixed(3) + ' n ' + p.n); this.list.push(p); } return this; }
  emitInVolume(mn, mx, n) { for (; n > 0; n--) if (this.list.length < this.cap) { const p = this._init(); p.pos = [this.r2(mn[0], mx[0]), this.r2(mn[1], mx[1]), this.r2(mn[2], mx[2])]; this.list.push(p); } return this; }
  spawnFor_(t) { this.done = false; this.spawnFor = F(t); return this; }   // particleEmitter_setSpawnInterval
  isDone() { return this.list.length < 1 && this.done === true; }
  // func_802EE974: true when the particle at p (coming from from) hit something; p is moved onto it
  _hit(from, p) { if (-BIG === this.floorY && BIG === this.ceilY) { const W = this.M.env.world; if (!W || !(W._cl_line || W.mapLine)) return false; const e = p.slice(); const t = mapLine(W, from, e, 0); if (t) { p[0] = e[0]; p[1] = e[1]; p[2] = e[2]; } return !!t; }
    if (BIG !== this.ceilY && this.ceilY < p[1]) { p[1] = this.ceilY; return true; }
    if (this.floorY !== -BIG && p[1] < this.floorY) { p[1] = this.floorY; return true; }
    return false; }
  update(dt, V) { const L = this.list;
    for (let i = 0; i < L.length;) { const p = L[i]; if (p.fresh && FRESH_SKIP) { p.fresh = false; i++; continue; } p.fresh = false; p.age = F(p.age + dt);
      if (p.life <= p.age) { L[i] = L[L.length - 1]; L.pop(); continue; }
      const t = F(p.age / p.life); p.scale = F(p.s0 + F(t * p.sd));
      for (let k = 0; k < 3; k++) p.pos[k] = F(p.pos[k] + F(p.vel[k] * dt));
      for (let k = 0; k < 3; k++) p.rot[k] = F(p.rot[k] + F(p.av[k] * dt));
      for (let k = 0; k < 3; k++) p.vel[k] = F(p.vel[k] + F(p.acc[k] * dt));
      if (this.water) p.pos[1] = F(this.waterY + this.water);
      if (0.0 !== this.cull && V && !V.sphere(p.pos, this.cull)) { if (TR) console.log('    particle culled at ' + p.pos.map(v => v.toFixed(1))); L[i] = L[L.length - 1]; L.pop(); continue; }
      if (p.n > 0) { const from = [p.pos[0], F(p.pos[1] + 50.0), p.pos[2]];
        if (this._hit(from, p.pos)) {
          if (this.sfx) { if (this.M.sfxT === 0.0) { this.r2(this.pitch[0], this.pitch[1]); this.M.sfxT = F(0.25); } }
          p.pos[1] = F(p.pos[1] + 2.0); p.vel[1] = F(Math.abs(p.vel[1]) * this.bounce);
          if ((this.drawMode & 2) === 0) { p.s0 = F(p.s0 * this.bounce); p.sd = F(p.sd * this.bounce); }
          for (let k = 0; k < 3; k++) p.av[k] = F(p.av[k] * this.bounce);
          if (TR) console.log('    particle hit at ' + p.pos.map(v => v.toFixed(1)) + ' bounces left ' + (p.n - 1));
          if (--p.n === 0) { if (this.cb) this.cb(this, p.pos.slice()); L[i] = L[L.length - 1]; L.pop(); continue; } } }
      i++; }
    if (0.0 < this.spawnFor) { this.spawnFor = F(this.spawnFor - dt); if (this.spawnFor <= 0.0) this.done = true; }
    if (this.done !== true) { this.spawnT = F(this.spawnT - dt); if (this.spawnT <= 0.0) { this.spawnT = this.r2(this.interval[0], this.interval[1]); if (L.length < this.cap) L.push(this._init()); } } }
  save() { const s = Object.assign({}, this); delete s.M; s.list = JSON.parse(JSON.stringify(this.list)); return s; }
}
function norm(a) { a = F(a); while (a >= 360) a = F(a - 360); while (a < 0) a = F(a + 360); return a; }   // mlNormalizeAngle
// mapModel_intersectLine (the room's model only: the translucent model's hit wins)
function mapLine(W, a, b, filt) { const n = [0, 0, 0]; if (W && W.mapLine && !W._cl_line) return W.mapLine(a, b, n, filt);   /* engine/actors/mapactors.js env.world */ if (W.xlu) { let o = null; const b0 = b.slice(); if (((filt & 0x80001F00) >>> 0) !== 0x80001F00) o = W._cl_line(W.opa, a, b0, n, filt); const b1 = b.slice(); const x = W._cl_line(W.xlu, a, b1, n, filt);
    const e = x ? b1 : o ? b0 : null; if (e) { b[0] = e[0]; b[1] = e[1]; b[2] = e[2]; } return x || o; }
  return W.opa ? W._cl_line(W.opa, a, b, n, filt) : null; }
class Emitters {
  constructor(env) { this.env = env; this.list = []; this.pem = new Map(); this.sfxT = 0; }
  _r2(a, b) { const R = this.env.rand; if (!R) return F(a); const t = R.tag; R.tag = 'emitter'; const v = R.f2(a, b); R.tag = t; return v; }
  newEmitter(cap) { const e = new Emitter(cap, this); this.list.push(e); return e; }   // partEmitMgr_newEmitter (auto free)
  _free(e) { const i = this.list.indexOf(e); if (i < 0) return; this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }   // partEmitMgr_freeEmitter
  // pem_getEmitterByIndex: the shared emitter called `name` (made on first use with its capacity, manual free)
  get(name, cap) { let s = this.pem.get(name); if (!s) { s = { cap, e: null, t: 0 }; this.pem.set(name, s); } if (!s.e) { s.e = this.newEmitter(s.cap); s.e.auto_free = false; } s.t = F(1.0); return s.e; }
  // pem_updateAll (before the camera's update) then partEmitMgr_update (after it): V = the camera of this update
  pemUpdate(dt) { for (const s of this.pem.values()) if (s.e && s.e.isDone()) { s.t = F(s.t - dt); if (s.t <= 0.0) { this._free(s.e); s.e = null; } } }
  update(dt, V) { dt = F(dt); this.sfxT = F(Math.max(0.0, this.sfxT - dt));
    for (let i = 0; i < this.list.length; i++) { const e = this.list[i]; e.update(dt, V); e.dead = e.auto_free && e.done === true && e.list.length === 0; }
    for (let i = 0; i < this.list.length;) if (this.list[i].dead) this._free(this.list[i]); else i++; }
  // a standalone emitter (particleEmitter_new, kept by its owner and updated by it, not by partEmitMgr): made without the random numbers
  // of its set-up (the game made it when the map loaded)
  own(name, cap, setup) { if (!this.owned) this.owned = new Map(); let e = this.owned.get(name); if (e) return e; const R = this.env.rand; this.env.rand = null;
    try { e = new Emitter(cap, this); e.auto_free = false; if (setup) setup(e); } finally { this.env.rand = R; } this.owned.set(name, e); return e; }
  count() { let n = 0; for (const e of this.list) n += e.list.length; return n; }
  save() { const idx = e => this.list.indexOf(e); return { sfxT: this.sfxT, list: this.list.map(e => e.save()), pem: [...this.pem].map(([k, s]) => [k, s.cap, s.e ? idx(s.e) : -1, s.t]), own: this.owned ? [...this.owned].map(([k, e]) => [k, e.save()]) : [] }; }
  restore(s) { if (!s) { this.list = []; this.pem = new Map(); this.sfxT = 0; return; } this.sfxT = s.sfxT;
    this.list = s.list.map(x => { const e = new Emitter(x.cap, this); Object.assign(e, x, { M: this }); e.list = JSON.parse(JSON.stringify(x.list)); return e; });
    this.pem = new Map(s.pem.map(([k, cap, i, t]) => [k, { cap, e: i >= 0 ? this.list[i] : null, t }]));
    if (s.own) for (const [k, x] of s.own) { const e = this.owned && this.owned.get(k); if (e) { Object.assign(e, x, { M: this }); e.list = JSON.parse(JSON.stringify(x.list)); } } }
}
// ---- the emitters' set-ups ----
// eggshatter.c: the eggshell pieces (one emitter of 20, made with Banjo; eggShatter_update in his update): 5 at a broken egg
function eggShatterEmitter(M) { return M.own('eggshatter', 20, e => { e.bounce = F(0.6); e.bounces = 0; e.scale0 = [F(0.8), F(1.0)]; e.ang = [400, 400, 400, 800, 800, 800].map(F);
  e.interval = [0, F(0.01)]; e.life = [F(1.5), F(1.5)]; e.vel = [-200, 200, -200, 200, 400, 200].map(F); e.acc = [0, -800, 0, 0, -800, 0].map(F); e.spawn = [-10, -10, -10, 10, 10, 10].map(F); }); }
function eggShatter(M, pos) { const e = eggShatterEmitter(M); e.pos = pos.map(F); e.emitN(5); return e; }
// fx/ripple.c: a ripple only where there is water (the map's water triangles 20 above / below), or always when onWater
const RIPPLE = [[0.7, 0.9, 0.5, 0.1, 0.1, 0.4, 0.6], [0.8, 1.2, 0.5, 0.1, 0.1, 0.9, 1.8], [0.8, 1.0, 0.5, 0.1, 0.1, 0.6, 1.0], [0.7, 0.7, 0.5, 0.4, 0.4, 1.8, 1.9], [1.5, 1.5, 0.5, 0.1, 0.1, 12.0, 12.0]];
function ripple(M, type, pos, onWater) { const p = pos.map(F);
  if (onWater) p[1] = F(p[1] + 1.0); else { const W = M.env.world; if (!W || !(W._cl_line || W.mapLine)) return null; const a = [p[0], F(p[1] - 20.0), p[2]], b = [p[0], F(p[1] + 20.0), p[2]];   // func_8024549C
    if (!mapLine(W, a, b, 0xF800FF0F | 0)) { if (TR) console.log('    ripple: no water at ' + p.map(v => v.toFixed(1))); return null; } p[0] = b[0]; p[1] = b[1]; p[2] = b[2]; }   // (func_80245524: no moving water levels here)
  p[1] = F(p[1] + 3.0); const e = M.get('ripple', 0x19); const T = RIPPLE[type];
  Object.assign(e, { water: 0, fadeIn: 0, fadeOut: F(T[2]), pos: p, scale0: [F(T[3]), F(T[4])], scale1: [F(T[5]), F(T[6])], life: [F(T[0]), F(T[1])], cull: F(100) });
  return e; }
// code_66D90.c func_802EDD8C: rising bubbles (pop at ceilY with a ripple)
function bubbles(M, pos, xz, ceilY) { const e = M.get('bubble', 0x1E); xz = F(xz);
  Object.assign(e, { acc: [0, F(150), 0, 0, F(150), 0], bounces: 1, ceilY: F(ceilY), cb: (em, p) => { const r = ripple(M, 0, p); if (r) r.emitN(1); }, fadeIn: 0, fadeOut: F(0.8),
    life: [F(4), F(4)], spawn: [-xz, 0, -xz, xz, 0, xz], pos: pos.map(F), scale0: [F(0.05), F(0.09)], scale1: [F(0.05), F(0.09)], cull: F(10) });
  return e; }
// code_6D030.c func_802F4094: Banjo's splash drops (fall at 1300, a ripple where they land on the floor at floorY)
function splash(M, pos, r) { const e = M.get('splash', 0x32); r = F(r);
  Object.assign(e, { acc: [0, F(-1300), 0, 0, F(-1300), 0], bounces: 1, floorY: F(pos[1]), cb: (em, p) => { const q = ripple(M, 0, p); if (q) q.emitN(1); }, fadeIn: 0, fadeOut: F(0.8),
    spawn: [-r, 0, -r, r, 0, r], pos: pos.map(F), scale0: [F(0.02), F(0.04)], scale1: [F(0.01), F(0.01)], life: [F(2), F(2)], cull: F(10) });
  return e; }
// core2/dustemitter.c dustEmitter_emit: one dust (type 0) / smoke particle from the shared emitter of its type (capacity 0x20): spawn interval
// range 0..0 (a randf2 unless the timer is already 0), velocity x30 (+ yv / lifetime up), scales s0 / 175 -> (s0 + s1) / 175, 1 particle
function dustEmit(M, type, pos, vel, life, yv, s0, s1) { const e = M.get('dust' + type, 0x20); life = F(life);
  e.pos = pos.map(F); e.setInterval(0, 0); const v = vel ? vel.map(x => F(x * 30.0)) : [0, 0, 0]; if (yv !== 0.0) v[1] = F(v[1] + F(yv / life));
  e.vel = [v[0], v[1], v[2], v[0], v[1], v[2]]; e.spherical = false; e.fadeIn = F(0.075); e.fadeOut = F(0.4); e.life = [life, life];
  e.scale0 = [F(s0 / 175.0), F(s0 / 175.0)]; e.scale1 = [F((s0 + s1) / 175.0), F((s0 + s1) / 175.0)];
  if (type === 0) e.rate = [F(15.0 / life), F(15.0 / life)]; else e.frames = [0, 0xC];
  e.emitN(1); return e; }
const api = { Emitter, Emitters, mapLine, ripple, bubbles, splash, dustEmit, eggShatter, eggShatterEmitter };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKPART = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
