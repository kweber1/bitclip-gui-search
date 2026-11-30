// clucker.js -- Claude 2026-11-30: Cluckers (actor 0x29F, the snapping plants of Click Clock Wood; src/core2/ch/clucker.c chClucker_update).
// Hidden in the ground: wakes when Banjo's feet are within 800 x scale, waits (0.25-0.35 s random after a short snap, 0.5-0.75 s after
// the long one), and when he is within 600 x scale it snaps 0.2 s later: two short snaps (animation 0x184, random 0.6-1 s) then a long
// one (0x185, 2.3-2.7 s), in turn. It can hurt Banjo until 63 % of a short snap / 58 % of the long one (MARKER_1B2), and is solid only
// while snapping. Back to sleep beyond 1000 x scale. Random numbers in the game's order (lengths, waits, the sound pitches).
// Not modelled: the first death's cutscene camera.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
class Clucker extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'clucker'; this.scale = F(a.scale || 1); this.sk = new Skel(); this.n = 0xFF; this.wait = 0; this.inited = false; this.mk = 0x1D0; this.on = false; this.state = 0; this.anim = { id: 0x184, t: 0.99, dur: 2.5, stopped: true }; }
  setNext(n) { const sk = this.sk; this.mk = 0x1D0; this.on = false;                                  // chClucker_setNextState
    if (n === 1 || n === 2) { sk.set(0x184, 0, 2.5); sk.setProgress(0.99); sk.setBehavior(Skel.STOP); this.wait = this.state === 4 ? F(this.n === 2 ? this.rand.f2(0.5, 0.75) : this.rand.f2(0.25, 0.35)) : 0; }
    if (this.state === 1 && n === 2) this.n = 0xFF;
    if (n === 3) this.wait = F(0.2);
    if (n === 4) { this.mk = 0x1B2; this.on = true; this.n = ((this.n & 0xFF) + 1) % 3;
      if (this.n < 2) sk.set(0x184, 0, F(this.rand.f2(0.6, 1.0))); else sk.set(0x185, 0, F(this.rand.f2(2.3, 2.7))); sk.setBehavior(Skel.ONCE); this.rand.f2(0.85, 0.95); }
    if (n === 5) sk.set(0x186, 0.05, 2.0);
    this.state = n; }
  get collidable() { return this.on; } set collidable(v) { }
  get markerId() { return this.mk; } set markerId(v) { }
  get hurtsPlayer() { return this.mk === 0x1B2; }
  ow() { } die() { this.setNext(5); }
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player, s = this.scale;
    if (!this.inited) { this.inited = true; if (this.state !== 6) { this.n = 0xFF; this.setNext(1); } else this.setNext(6); }
    const d = Math.hypot(this.pos[0] - p[0], this.pos[1] - p[1], this.pos[2] - p[2]);
    if (this.state === 1 && d < s * 800) this.setNext(2);
    if (this.state === 2) { if (0 < this.wait) this.wait = F(this.wait - dt); else if (d < s * 600) this.setNext(3); else if (s * 1000 < d) this.setNext(1); }
    if (this.state === 3 && this.wait > 0) { this.wait = F(this.wait - dt); if (this.wait <= 0) { this.wait = 0; this.setNext(4); } }
    if (this.state === 4) { const k = this.sk;
      if (k.id === 0x185) { if (k.crossed(0.58)) this.mk = 0x1D0; for (const x of [0.11, 0.32, 0.53]) if (k.crossed(x)) { this.rand.f2(0.75, 0.95); break; } }
      else { if (k.crossed(0.63)) this.mk = 0x1D0; if (k.crossed(0.5)) this.rand.f2(0.75, 0.95); }
      if (k.loops > 0) this.setNext(2); }
    if (this.state === 5) { if (this.sk.crossed(0.1)) this.rand.f2(1.0, 1.1); if (this.sk.loops > 0) this.setNext(6); }
    this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: this.sk.behavior !== Skel.ONCE }; }
  fromGame(g) { super.fromGame(g); this.inited = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.n = L[0]; this.wait = F(L.readFloatBE(4)); this.mk = g.marker || 0x1D0; this.on = !!g.collidable;
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 4, loops: g.skel.loops });
    this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: this.sk.behavior !== Skel.ONCE }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Clucker }; else root.Clucker = Clucker;
})(typeof self !== 'undefined' ? self : this);
