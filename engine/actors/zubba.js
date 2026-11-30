// zubba.js -- Claude 2026-11-30: the Zubbas' fight in Click Clock Wood's summer hive (map 0x5A; the honey lump 0x299,
// src/CCW/ch/zubbahoneylump.c, and the Zubbas 0x29B, src/CCW/code_950.c). Banjo (not transformed) within 300 of the honey lump starts it
// (the dialog closes at once here). Then every randf2(0.5, 1) s, while fewer than 3 Zubbas are out and fewer than 10 are out or beaten,
// a Zubba comes up through the floor (y -100) at a random spot (x -500..500, z -500..900; at least 400 from the lump and 500 from Banjo
// on the first 10 tries, 200 after; up to 20 tries, the first one the camera's view test passes, else the last tried). It rises at 800,
// turning toward Banjo, slows above y 150 and, when it stops, flies straight at where he was (50 above his feet), speeding up to
// 1000 + 100 per Zubba beaten; it leaves the hive (and is replaced) when it flies out of the room's box. Touching Banjo hurts him and the
// Zubba flies up and away; a peck, barge, beak buster, bomb, egg (3) or wonderwing kills it: it falls away from him and sinks into the
// floor. Ten beaten: the jiggy. Random numbers in the game's order (its sound pitches included; the sound sources' own generator is not
// the game's). The camera's view test uses the simulated camera as it was after the previous update.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const BAD_DTOR = 3.141592654 / 180.0;
const norm = v => { const m = F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2])))); if (m !== 0) for (let i = 0; i < 3; i++) v[i] = F(v[i] / m); return v; };   // ml_vec3f_normalize
const dist = (a, b) => F(Math.sqrt(F(F(F(F(a[0] - b[0]) ** 2) + F(F(a[1] - b[1]) ** 2)) + F(F(a[2] - b[2]) ** 2))));
const OUT = p => p[0] < -1500 || 1500 < p[0] || p[1] < -100 || 1300 < p[1] || p[2] < -1200 || p[2] > 2000;
// viewport_update's four planes from the camera's position and rotation, and viewport_isPointOutsideFrustum_3f (true when the point is
// on the inner side of all four, despite its name)
function rotv(th, ph, x, y, z) { th = F(th * BAD_DTOR); ph = F(ph * BAD_DTOR); const t = F(F(y * F(Math.sin(th))) + F(F(Math.cos(th)) * z)); return [F(F(t * F(Math.sin(ph))) + F(F(Math.cos(ph)) * x)), F(F(y * F(Math.cos(th))) - F(F(Math.sin(th)) * z)), F(F(t * F(Math.cos(ph))) - F(F(Math.sin(ph)) * x))]; }   // func_80256E24
function inView(env, x, y, z) { const c = env.P && env.P._cam; if (!c || !c.pos || !c.rot) return false; const r = c.rot, p = c.pos;
  const Pl = [rotv(r[0], r[1], -89.21774, 0, 45.168514251708984), rotv(r[0], r[1], 89.21774, 0, 45.168514251708984), rotv(r[0], r[1], 0, 93.9692611694336, 34.20201110839844), rotv(r[0], r[1], 0, -93.9692611694336, 34.20201110839844)].map(norm);
  return Pl.every(n => { const d = F(-F(F(F(p[0] * n[0]) + F(p[1] * n[1])) + F(p[2] * n[2]))); return F(F(F(F(n[0] * x) + F(n[1] * y)) + F(n[2] * z)) + d) <= 0; }); }
class Zubba extends Subaddie {
  constructor(pos, env, lump) { super({ id: 0x29B, pos, yaw: 0, anims: [] }, env); this.name = 'zubba'; this.markerId = 0x1AE; this.roomIndex = -1; this.state = 0; this.vinit = false; this.sk = new Skel(); this.u18 = 0; this.u14 = 1000; this.dir = [0, 0, 0]; this.haveLump = false; this.collidable = true; this.anim = { id: 0, t: 0, dur: 1, stopped: false }; }
  setNext(n) { const sk = this.sk, env = this.env; this.u18 = 0;   // chZubba_setState
    if (n === 1) { this.u18 = F(800); sk.set(0x16F, 0, 0.65); }
    if (n === 2) { sk.set(0x170, 0.1, 0.65); const p = (env.feet || env.player).slice(); p[1] = F(p[1] + 50); this.dir = norm([F(p[0] - this.pos[0]), F(p[1] - this.pos[1]), F(p[2] - this.pos[2])]); if (!this.dir[0] && !this.dir[1] && !this.dir[2]) this.dir[1] = -1; }
    if (n === 3) { this.rand.f2(0.1, 0.4); this.rand.f2(0.95, 1.1); this.collidable = false; }
    if (n === 4) { sk.set(0x171, 0.1, 0.2); this.rand.f2(1.6, 1.7); const L = env.zubba; if (L) { L.beaten++; L.out--; if (L.beaten === 10) L.done = true; } this.collidable = false;
      const p = (env.feet || env.player).slice(); p[1] = F(p[1] + 50); this.dir = norm([F(this.pos[0] - p[0]), F(this.pos[1] - p[1]), F(this.pos[2] - p[2])]); if (!this.dir[0] && !this.dir[1] && !this.dir[2]) this.dir[1] = -1; }
    if (n === 5) { this.rand.f2(0.85, 0.95); sk.set(0x172, 0, 1.0); sk.setBehavior(Skel.ONCE); }
    if (n === 6) this.dead = true;
    if (n === 7) { const L = env.zubba; if (L) L.out--; this.dead = true; }
    this.state = n; }
  onTouchPlayer() { this.setNext(3); } ow() { } die() { this.setNext(4); }
  update() { if (this.dead) return; const env = this.env, dt = env.dt, sk = this.sk; const fin = () => { sk.update(dt); this.anim = { id: sk.id, t: sk.p, dur: sk.dur, stopped: false }; };
    if (!this.vinit) { this.vinit = true; this.u14 = F(1000); this.setNext(1); return fin(); }
    if (!this.haveLump) { const L = env.zubba; if (!L) { this.dead = true; return; } this.haveLump = true; this.u14 = F(F(F(L.beaten / 10) * 1000) + 1000); }
    if (this.state === 1) { const y0 = this.pos[1]; this.pos[0] = F(this.pos[0] + 0.1 * dt); this.pos[1] = F(this.pos[1] + F(this.u18 * dt));
      if (y0 < 0 && this.pos[1] >= 0) this.rand.f2(1.0, 1.1);
      const [, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), env.feet || env.player); this.yaw = F(this.yaw + F(F(360 * side) * dt));
      if (this.pos[1] > 150) { this.u18 = F(this.u18 - F(2000 * dt)); if (this.u18 < 0) this.setNext(2); } }
    if (this.state === 2) { if (this.u18 < this.u14) this.u18 = F(this.u18 + F(F(4 * this.u14) * dt));
      for (let i = 0; i < 3; i++) this.pos[i] = F(this.pos[i] + F(F(this.dir[i] * this.u18) * dt)); if (OUT(this.pos)) this.setNext(7); }
    if (this.state === 3) { this.pos[1] = F(this.pos[1] + F(this.u18 * dt)); if (this.u18 < this.u14) this.u18 = F(this.u18 + F(2000 * dt)); if (OUT(this.pos)) this.setNext(7); }
    if (this.state === 4) { this.pos[0] = F(this.pos[0] + F(F(this.dir[0] * 1000) * dt)); this.pos[1] = F(this.pos[1] - F(this.u18 * dt)); this.pos[2] = F(this.pos[2] + F(F(this.dir[2] * 1000) * dt));
      if (this.u18 < this.u14) this.u18 = F(this.u18 + F(1000 * dt)); if (this.pos[1] <= 0) { this.pos[1] = 0; this.setNext(5); } }
    if (this.state === 5) { this.pos[1] = F(this.pos[1] - F(300 * dt)); if (this.pos[1] < -200) this.setNext(6); }
    if (!this.dead) fin(); }
  save() { const s = super.save(); s.sk = this.sk.save(); delete s.mdl; return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
// the honey lump (chZubbaFight): starts the fight, spawns the Zubbas (its children here, newest first)
class ZubbaFight extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'zubba fight'; this.vinit = false; this.children = []; this.timerC = 0; this.collidable = false; this.met = false; this.state = 0; }
  ow() { } die() { } onTouchPlayer() { }
  setNext(n) { this.timerC = 0; if (n === 2) { if (!this.met) { this.met = true; } return this.setNext(3); }   // the meeting dialog closes at once: the fight
    if (n === 3) this.timerC = F(0.1); if (n === 4) this.env.zubba.done = true; this.state = n; }
  preUpdate() { this.children = this.children.filter(c => !c.dead); const q = this.queue; if (q && q.length) { for (const p of q) { const z = new Zubba(p, this.env); z.mdl = this.childMdl || null; z.radius = F(this.childR || 50); this.children.unshift(z); } q.length = 0; } }
  update() { const env = this.env, dt = env.dt, L = env.zubba || (env.zubba = { out: 0, beaten: 0, done: false });
    if (!this.vinit) { this.vinit = true; L.out = 0; L.beaten = 0; this.timerC = 0; this.state = 1; return; }
    if (this.timerC > 0) { this.timerC = F(this.timerC - dt); if (this.timerC <= 0) { this.timerC = 0;   // ml_timer_update
        if (L.out < 3 && L.beaten + L.out < 10) { const pl = env.feet || env.player; let s = null;
          for (let i = 0; i < 20; i++) { s = [F(this.rand.f2(-500, 500)), -100, F(this.rand.f2(-500, 900))]; if (dist(this.pos, s) < 400) continue; if (dist(pl, s) < (i < 10 ? 500 : 200)) continue; if (inView(env, s[0], 0, s[2])) break; }
          (this.queue || (this.queue = [])).push(s); L.out++; }
        const b = Math.trunc(L.beaten / 10); this.timerC = F(this.rand.f2(F(0.5 - b * 0.4), F(1.0 - b * 0.8))); } }
    if (this.state === 1 && (this.env.map === 0x5A) && dist(this.pos, env.feet || env.player) < 300 && !(env.P && env.P.form && env.P.form !== 'banjo')) this.setNext(2);
    if (L.done && this.state === 3) this.setNext(4); }
  snapExtra() { return this.children.filter(c => !c.dead).map(c => [+(c.pos[0] - this.pos[0]).toFixed(2), +(c.pos[1] - this.pos[1]).toFixed(2), +(c.pos[2] - this.pos[2]).toFixed(2), +c.yaw.toFixed(1), 'mdl', 0x446, 1, c.sk.id, +c.sk.p.toFixed(4), null]); }
  save() { const s = super.save(); s.children = this.children.map(c => c.save()); s.queue = JSON.stringify(this.queue || []); s.zubba = Object.assign({}, this.env.zubba || {}); delete s.childMdl; return s; }
  restore(s) { const c = s.children, q = s.queue, z = s.zubba; super.restore(Object.assign({}, s, { children: undefined, queue: undefined, zubba: undefined })); this.queue = JSON.parse(q || '[]'); this.env.zubba = Object.assign({}, z);
    this.children = (c || []).map(x => { const k = new Zubba(x.pos, this.env); k.restore(x); k.mdl = this.childMdl || null; return k; }); }
}
// the docile Zubbas of the spring and autumn hives (0x29C, src/CCW/code_14B0.c chZubbaDocile_update): each flies toward a random point
// (x -500..500, y 400..900, z -400..700; up to 10 tries for one more than 800 away) with an acceleration of 2 x (8 x within 500) its top
// speed randf2(500, 1000), turning toward it (140 x side angle a second), and picks a new point within 100 of it. Harmless (no touch).
class ZubbaDocile extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'zubba (docile)'; this.vinit = false; this.sk = new Skel(); this.tgt = [0, 0, 0]; this.v = [0, 0, 0]; this.top = 500; this.collidable = false; this.anim = { id: 0x16F, t: 0, dur: 0.65, stopped: false }; }
  ow() { } die() { } onTouchPlayer() { }
  pick() { if (this.sk.id !== 0x16F) this.sk.set(0x16F, 0.1, 0.65);
    for (let i = 0; i < 10; i++) { this.tgt = [F(this.rand.f2(-500, 500)), F(this.rand.f2(400, 900)), F(this.rand.f2(-400, 700))]; if (dist(this.pos, this.tgt) > 800) break; }
    this.top = F(this.rand.f2(500, 1000)); this.state = 1; }
  update() { const dt = this.env.dt; const fin = () => { this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; };
    if (!this.vinit) { this.vinit = true; this.v = [0, 0, 0]; this.pick(); return fin(); }
    const d = [F(this.tgt[0] - this.pos[0]), F(this.tgt[1] - this.pos[1]), F(this.tgt[2] - this.pos[2])]; const L = dist(this.pos, this.tgt) < 500 ? F(this.top * 8) : F(this.top * 2);
    { const m = dist(d, [0, 0, 0]); if (m !== 0) { const k = F(L / m); for (let i = 0; i < 3; i++) d[i] = F(d[i] * k); } }
    for (let i = 0; i < 3; i++) this.pos[i] = F(this.pos[i] + F(F(this.v[i] * dt) + F(F(d[i] * dt) * dt)));
    for (let i = 0; i < 3; i++) this.v[i] = F(this.v[i] + F(d[i] * dt));
    { const m = dist(this.v, [0, 0, 0]); if (this.top < m) { const k = F(this.top / m); for (let i = 0; i < 3; i++) this.v[i] = F(this.v[i] * k); } }
    const [, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), this.tgt); this.yaw = F(this.yaw + F(F(140 * side) * dt));
    if (dist(this.pos, this.tgt) < 100) this.pick(); fin(); }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
ZubbaFight.CHILD_MODEL = 0x446;
if (typeof module !== 'undefined' && module.exports) module.exports = { Zubba, ZubbaFight, ZubbaDocile }; else { root.Zubba = Zubba; root.ZubbaFight = ZubbaFight; root.ZubbaDocile = ZubbaDocile; }
})(typeof self !== 'undefined' ? self : this);
