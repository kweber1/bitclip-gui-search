// whipcrack.js -- Claude 2026-11-30: Whipcracks (actor 0x30F, src/core2/ch/whipcrack.c), the arms that lash out of the ground:
// idle until Banjo's feet are within 700, then the attack animation (loops) until he is more than 800 away; its hitboxes follow the
// animation (collide.js). Killed by an egg or the wonderwing (collision table). Random numbers: the creak and swipe sound pitches.
// Not modelled: the pieces and smoke it bursts into (their own random numbers).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
class Whipcrack extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'whipcrack'; this.sk = new Skel(); this.inited = false; this.anim = { id: 0, t: 0, dur: 1, stopped: false }; }
  setNext(n) { if (n === 1) this.sk.set(0x22A, 0.5, 1.0); if (n === 2) this.sk.set(0x229, 0.5, 1.0); if (n === 3) { this.dead = true; this.collidable = false; } this.state = n; }   // __chwhipcrack_setState
  die() { this.setNext(3); }
  ow() { } onTouchPlayer() { }
  update() { if (this.dead) return; const p = this.env.feet || this.env.player;
    if (!this.inited) { this.inited = true; this.roll = this.yaw; this.yaw = 0; this.setNext(1); }
    const d = Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1], p[2] - this.pos[2]);
    if (this.state === 1 && d < 700) this.setNext(2);
    if (this.state === 2) { const k = this.sk; if (k.prev < 0.13 && 0.13 <= k.p) this.rand.f2(1.05, 1.1); if (k.prev < 0.8 && 0.8 <= k.p) { this.rand.f2(0.9, 1.1); this.rand.i2(28000, 32000); }
      if (800 < d) this.setNext(1); }
    this.sk.update(this.env.dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  fromGame(g) { super.fromGame(g); this.roll = F(g.roll); this.inited = !!g.volatileInit; if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 1, loops: g.skel.loops }); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; } restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Whipcrack }; else root.Whipcrack = Whipcrack;
})(typeof self !== 'undefined' ? self : this);
