// portraitchompa.js -- Claude 2026-11-30: Portrait Chompas (actor 0x381, Mad Monster Mansion; src/MMM/ch/portraitchompa.c chChompa_update).
// Hidden behind its painting: growls when Banjo's feet are within 400 x scale, waits (0.5-1 s random after a bite), and when he is
// within 300 x scale it bursts out 0.2 s later (animation 0x23E, 2.5 s, once). It hurts while it bites until 56 % of the bite
// (MARKER_254), then MARKER_1D1 again; back to idle beyond 500 x scale. Random numbers: the bite sound's pitch at 11 %, 32 % and 53 %,
// and the wait after each bite. It is only drawn while it waits or bites. Killed (collision table) -> gone; the teeth, bones and dust
// it bursts into are particles with their own random numbers (not modelled).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
class PortraitChompa extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'portrait chompa'; this.scale = F(a.scale || 1); this.timer = 0; this.sk = new Skel(); this.inited = false; this.state = 0; this.mk = 0x1D1; this.anim = { id: 0x23E, t: 0.99, dur: 2.5, stopped: true }; }
  setNext(n) { const sk = this.sk; this.mk = 0x1D1;                                                      // chChompa_setState
    if (n === 1 || n === 2) { sk.set(0x23E, 0, 2.5); sk.setProgress(0.99); sk.setBehavior(Skel.STOP); this.timer = this.state === 4 ? F(this.rand.f2(0.5, 1.0)) : 0; }
    if (n === 3) this.timer = F(0.2);
    if (n === 4) { this.mk = 0x254; sk.set(0x23E, 0, 2.5); sk.setBehavior(Skel.ONCE); }
    if (n === 6) this.dead = true;
    this.state = n; }
  get hidden() { return this.state <= 2 || this.state === 6; }                                           // chChompa_draw
  get hurtsPlayer() { return this.state === 4 && this.mk === 0x254; }
  get collidable() { return this.state === 4; } set collidable(v) { }
  get markerId() { return this.mk; } set markerId(v) { }
  ow() { } die() { this.setNext(5); }                                                                    // __chChompa_hit (sound), __chChompa_die
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player, s = this.scale;
    if (!this.inited) { this.inited = true; this.setNext(this.state < 5 ? 1 : 6); if (this.dead) return; }
    const d = Math.hypot(this.pos[0] - p[0], this.pos[1] - p[1], this.pos[2] - p[2]);
    if (this.state === 1 && d < s * 400) this.setNext(2);
    if (this.state === 2) { if (0 < this.timer) this.timer = F(this.timer - dt); else if (d < s * 300) this.setNext(3); else if (s * 500 < d) this.setNext(1); }
    if (this.state === 3 && this.timer > 0) { this.timer = F(this.timer - dt); if (this.timer <= 0) { this.timer = 0; this.setNext(4); } }   // ml_timer_update
    if (this.state === 4) { const k = this.sk; if (k.crossed(0.56)) this.mk = 0x1D1;
      for (const x of [0.11, 0.32, 0.53]) if (k.crossed(x)) { this.rand.f2(0.95, 1.05); break; }      // one pitch draw (the three tests are OR'd)
      if (k.loops > 0) this.setNext(2); }
    if (this.state === 5) this.setNext(6);
    this.sk.update(dt); this.anim = { id: 0x23E, t: this.sk.p, dur: 2.5, stopped: this.sk.behavior !== Skel.ONCE }; }
  fromGame(g) { super.fromGame(g); this.inited = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.timer = F(L.readFloatBE(0)); this.mk = g.marker || 0x1D1;
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 4, loops: g.skel.loops });
    if (this.state >= 6) this.dead = true; this.anim = { id: 0x23E, t: this.sk.p, dur: 2.5, stopped: this.sk.behavior !== Skel.ONCE }; }
  save() { const s = super.save(); s.sk = this.sk.save(); s.timer = this.timer; s.mk = this.mk; s.inited = this.inited; return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); this.timer = s.timer; this.mk = s.mk; this.inited = s.inited; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { PortraitChompa }; else root.PortraitChompa = PortraitChompa;
})(typeof self !== 'undefined' ? self : this);
