// flotsam.js -- Claude 2026-11-30: Flotsam (actor 0x13B, the hopping life rings of Rusty Bucket Bay; src/core2/ch/flotsam.c chflotsam_update).
// It waits at its spot until Banjo is within 800, in its territory and less than 100 above it; then it bounces at him: each bounce
// (animation 0x132, 0.7 s; the move takes 0.525 s with a 100-high arc) goes up to 150 toward him (300 after a pause), shortened in
// 5 % steps until the landing point is in its territory, on its floor height. When it cannot, it bounces home (directly when within
// 250) and waits again. Touched or hit it bounces 150 away from Banjo. Killed: spins and shrinks (4 s) and is gone.
// Random numbers: the bounce sound's pitch. Not modelled: the death's particles.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
let SINF = null; try { if (typeof require !== 'undefined') SINF = require('../bkcol.js').lib_sinf; } catch (e) { }
const sinf = a => SINF ? SINF(F(a)) : F(Math.sin(a));
const setLen = (v, l) => { const m = F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2])))); if (m !== 0) { const k = F(l / m); for (let i = 0; i < 3; i++) v[i] = F(v[i] * k); } return v; };
class Flotsam extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'flotsam'; this.sk = new Skel(); this.state = 0; this.t = 0; this.floorY = 0; this.cnt = 0; this.from = this.pos.slice(); this.to = this.pos.slice(); this.home = this.pos.slice(); this.yaws = [this.yaw, this.yaw, this.yaw]; this.anim = { id: 0x132, t: 0, dur: 0.7, stopped: true }; }
  get hidden() { return this.state === 0; }
  inT(p) { return this.t25 < 1 || this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }
  setNext(n) { this.t = 0;   // chflotsam_setNextState
    if (n === 1) { this.sk.set(0, 0, 0); this.yaw = this.yaws[0]; }
    if (n === 3 || n === 4 || n === 7 || n === 6) { this.sk.set(0x132, 0.1, 0.7); this.from = this.pos.slice(); this.collidable = true; let q;
      const p = this.env.feet || this.env.player;
      if (n === 3) q = p.slice(); else if (n === 4) q = this.home.slice();
      else if (n === 6) { this.collidable = false; const v = setLen([F(this.pos[0] - p[0]), 0, F(this.pos[2] - p[2])], 150); q = [F(v[0] + this.pos[0]), F(v[1] + this.pos[1]), F(v[2] + this.pos[2])]; q[1] = this.floorY; }
      else q = this.pos.slice();
      const d = [F(q[0] - this.pos[0]), 0, F(q[2] - this.pos[2])]; const dl = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[2] * d[2]))));
      if (n === 4 && dl <= 250) { this.to = q.slice(); n = 5; }
      else { if (this.state === 2) { if (300 < dl) setLen(d, 300); } else if (150 < dl) setLen(d, 150);
        for (let i = F(1); 0.025 < i; i = F(i - 0.05)) { this.to = [F(F(d[0] * i) + this.pos[0]), this.floorY, F(F(d[2] * i) + this.pos[2])]; if (this.inT(this.to)) { n = 5; break; } } }
      if (n === 5) { this.rand.f2(1, 1.2); this.yaws[1] = this.yaw; if (dl <= 250) this.yaws[2] = this.yaws[0]; else if (this.yaws[0] < this.yaws[1]) this.yaws[2] = F(this.yaws[0] - 20); else this.yaws[2] = F(this.yaws[0] + 20); }
      else if (n === 3) { if (Math.hypot(this.home[0] - this.pos[0], this.home[1] - this.pos[1], this.home[2] - this.pos[2]) < 10) return this.setNext(1); return this.setNext(4); }
      else if (n === 4) { this.to = q.slice(); n = 5; }
      else if (n === 7) return this.setNext(4); }
    if (n === 8) { this.collidable = false; this.sk.set(0x189, 0.1, 4.0); this.sk.setBehavior(Skel.ONCE); }
    this.state = n; }
  onTouchPlayer() { this.setNext(6); } ow() { this.setNext(6); } die() { this.setNext(8); }
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player;
    if (this.state === 0) { this.floorY = this.floorAt(this.pos); this.yaws = [this.yaw, this.yaw, this.yaw]; this.home = this.pos.slice(); this.setNext(1); }
    const d = Math.sqrt(F(F(F((p[0] - this.pos[0]) ** 2) + F((p[1] - this.pos[1]) ** 2)) + F((p[2] - this.pos[2]) ** 2)));
    if (this.state === 1 && d < 800 && this.inT(p) && p[1] < F(this.pos[1] + 100)) this.setNext(3);
    if (this.state === 5) { this.t = F(this.t + F(1.9047619047619049 * dt)); if (1 <= this.t) this.t = 1;
      for (let i = 0; i < 3; i++) this.pos[i] = F(this.from[i] + F(F(this.to[i] - this.from[i]) * this.t)); this.pos[1] = F(this.pos[1] + F(100 * sinf(F(this.t * 3.141592654))));
      this.yaw = F(F(this.t * F(this.yaws[2] - this.yaws[1])) + this.yaws[1]);
      if (this.sk.loops > 0) { if (Math.hypot(this.pos[0] - this.home[0], this.pos[1] - this.home[1], this.pos[2] - this.home[2]) < 10) this.setNext(1); else if (this.cnt > 0) { this.cnt--; this.setNext(this.cnt > 0 ? 7 : 2); } else this.setNext(2); } }
    if (this.state === 2) this.setNext(d < 800 ? 3 : 4);
    if (this.state === 8) { this.t = F(this.t + F(0.25 * dt)); if (this.sk.loops > 0) this.dead = true; }
    this.sk.update(dt); this.anim = { id: this.sk.id || 0x132, t: this.sk.p, dur: this.sk.dur || 0.7, stopped: !this.sk.id }; }
  boneOvr() { return this.state === 8 ? { 3: { rot: [0, 0, F(this.t * -2200)], scale: [F(1 - this.t * 0.5), F(1 - this.t * 0.5), F(1 - this.t * 0.5)] } } : null; }   // chflotsam_draw
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Flotsam }; else root.Flotsam = Flotsam;
})(typeof self !== 'undefined' ? self : this);
