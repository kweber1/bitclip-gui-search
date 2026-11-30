// boombox.js -- Claude 2026-11-30: Boom boxes (actors 0x2A4 slow / 0x30D fast, Rusty Bucket Bay; src/RBB/ch/boombox.c chBoomBox_update).
// When Banjo is in its territory within 500 it hops toward him: each hop (animation 0x147, 0.4 s / speed factor +-0.1 random, moving
// from 10 % to 60 % of it) goes to his feet (at most 150 if he is more than 180 away), onto the floor; not into another box's hop (the
// game's shared list of reserved hop lines, func_803342AC, radius 100), not under a ceiling (sphere 60 x scale at 100 x scale up), not
// more than 30 above its start floor, not out of its territory (three refusals in a row: it hops home instead). The speed factor rises
// 0.3 a hop to 1.8 (slow) or 1.0 (fast) and falls 0.5 when it hops home. Its 3 s fuse burns while Banjo is in its territory and it is
// hopping on a reserved line; at 0 it blows up. Touching Banjo (or being hit) blows it up, knocking him back (rebound 5) within 300.
// Random numbers: the hop lengths and the landing sound pitch. Not modelled: the explosion's particles, the minigame counter.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const len = v => F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2]))));
function reserve(env, a, b, r) { const P = env.paths || (env.paths = []); const lo = [], hi = [];   // func_803340A0 + func_803342AC
  for (let i = 0; i < 3; i++) { if (a[i] <= b[i]) { lo[i] = F(a[i] - r); hi[i] = F(b[i] + r); } else { lo[i] = F(b[i] - r); hi[i] = F(a[i] + r); } }
  for (const e of P) if (e.used && [0, 1, 2].every(i => !(F(e.a[i] + e.r) <= lo[i]) || !(F(e.b[i] + e.r) <= lo[i])) && [0, 1, 2].every(i => !(hi[i] <= F(e.a[i] - e.r)) || !(hi[i] <= F(e.b[i] - e.r)))) return 0;
  let k = P.findIndex(e => !e.used); if (k < 0) { P.push({}); k = P.length - 1; } P[k] = { used: true, a: a.slice(), b: b.slice(), r }; return k + 1; }
class BoomBox extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'boom box'; this.scale = F(a.scale || 1); this.sk = new Skel(); this.vinit = false; this.state = 0;
    this.max = a.id === 0x30D ? 1.0 : 1.8; this.fac = 0.5; this.home = this.pos.slice(); this.cur = this.pos.slice(); this.tgt = this.pos.slice(); this.floor0 = 0; this.fuse = 0; this.path = 0; this.tries = 0; this.anim = { id: 0x147, t: 0, dur: 1, stopped: true }; }
  inT(p) { return this.t25 < 1 || this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }
  hopTo(p, k) { const d = [F(p[0] - this.pos[0]), F(p[1] - this.pos[1]), F(p[2] - this.pos[2])]; if (180.0 < len(d)) { const m = len(d); if (m) { const s = F(150 / m); for (let i = 0; i < 3; i++) d[i] = F(d[i] * s); } }   // chBoombox_isValidMovePosition
    this.tgt = [F(d[0] + this.pos[0]), F(d[1] + this.pos[1]), F(d[2] + this.pos[2])]; this.tgt[1] = this.floorAt(this.tgt);
    const W = this.env.world; const ceil = !!(W && W.mapSphere && W.mapSphere([this.tgt[0], F(this.tgt[1] + F(this.scale * 100)), this.tgt[2]], F(this.scale * 60), [0, 0, 0], 0));
    if (!this.inT(this.tgt) || F(this.floor0 + 30) < this.tgt[1] || ceil) { this.tgt = this.pos.slice(); if (this.tries < 3 && ++this.tries === 3) { this.tries = 0; return false; } }
    else { const s = [this.cur[0], F(this.cur[1] + 75), this.cur[2]], e = [this.tgt[0], F(this.tgt[1] + 75), this.tgt[2]];   // func_8038EE90: from the last hop's start (not yet updated) to the new target
      this.path = reserve(this.env, s, e, 100); if (this.path === 0) this.tgt = this.pos.slice(); }
    this.sk.set(0x147, 0.1, F(F(this.rand.f2(-0.1, 0.1)) + (1.0 / k) * 0.4)); this.sk.setBehavior(Skel.ONCE); this.cur = this.pos.slice(); return true; }
  setNext(n) { const p = this.env.feet || this.env.player;   // chBoomBox_setState
    if (this.path) { const P = this.env.paths; if (P && P[this.path - 1]) P[this.path - 1].used = false; this.path = 0; }
    if (n === 1) { this.sk.set(0x147, 0.2, 1.0); this.sk.setBehavior(Skel.STOP); }
    if (n === 2) { let ok = false; if (this.inT(p)) { this.fac = F(this.fac + 0.3); if (this.max < this.fac) this.fac = F(this.max); ok = this.hopTo(p, this.fac); }
      if (!ok) { this.fuse = 0; this.fac = F(this.fac - 0.5); if (this.fac < 0.5) this.fac = 0.5; this.hopTo(this.home, this.fac); } }
    if (n === 3) { this.collidable = false; this.sk.set(0x148, 0.2, 1.0); this.sk.setBehavior(Skel.ONCE); this.dead = true; this.fuse = 0; }
    this.state = n; }
  blow(touch) { if (this.state >= 3) return; if (touch) { const p = this.env.feet || this.env.player; if (Math.hypot(this.pos[0] - p[0], this.pos[1] - p[1], this.pos[2] - p[2]) < 300) this.knock(); } this.setNext(3); }
  knock() { const P = this.env.P, e = this.env; if (P && P.hit && e.iframes <= 0 && P.state !== 0xE && P.state !== 0x56) { P.hit(this.pos.slice(), 5); e.iframes = F(1.0); e.hits = (e.hits || 0) + 1; } }   // func_8028F55C(5)
  onTouchPlayer() { this.blow(true); } ow() { this.blow(false); } die() { this.blow(true); }
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player;
    if (!this.vinit) { this.vinit = true; this.home = this.pos.slice(); this.tries = 0; this.floor0 = this.floorAt(this.pos); this.path = 0; this.fac = 0.5; this.fuse = 0; this.setNext(1); return; }
    const inT = this.inT(p);
    if (!(this.state === 2 && this.path === 0) && this.fuse > 0) { this.fuse = F(this.fuse - dt); if (this.fuse <= 0) { this.fuse = 0; this.setNext(3); return; } }   // func_8038E92C
    if (this.state === 1 && inT && Math.hypot(this.pos[0] - p[0], this.pos[1] - p[1], this.pos[2] - p[2]) < 500) this.setNext(2);
    if (this.state === 2) { if (0 !== this.fuse && !inT) this.fuse = 0; if (0 === this.fuse && inT) this.fuse = 3;
      const k = this.sk, a = k.prev, b = k.p; if (0.1 <= b && b <= 0.6) { const t = F((b - 0.1) / 0.5); for (let i = 0; i < 3; i++) this.pos[i] = F(this.cur[i] + F(F(this.tgt[i] - this.cur[i]) * t)); }
      if (a < 0.6 && 0.6 <= b) this.rand.f2(-0.05, 0.05);
      const d = [F(this.tgt[0] - this.cur[0]), 0, F(this.tgt[2] - this.cur[2])]; const [, , side] = Subaddie.sideAngle([0, 0, 0], F(this.yaw - 90), d); this.yaw = F(this.yaw + F(F(side * 400) * dt));
      if (k.loops > 0) { if (Math.hypot(this.pos[0] - this.home[0], this.pos[1] - this.home[1], this.pos[2] - this.home[2]) < 10) this.setNext(1); else this.setNext(2); } }
    this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: this.sk.behavior !== Skel.ONCE }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
BoomBox.reserve = reserve;   // shared with the Boss Boom Box (bossboombox.js)
if (typeof module !== 'undefined' && module.exports) module.exports = { BoomBox }; else root.BoomBox = BoomBox;
})(typeof self !== 'undefined' ? self : this);
