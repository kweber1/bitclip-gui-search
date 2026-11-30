// mmmprops.js -- Claude 2026-11-30: two Mad Monster Mansion characters that only idle unless a puzzle runs.
//   Loggo (actor 0x37F, the toilet in 0x2C; src/MMM/ch/loggo.c): its lid clacks (animation 0x238, 0.8 s); the four sounds at 9 %, 16 %,
//     37 % and 60 % each draw a random pitch. Not modelled: flushing Banjo away as the pumpkin.
//   Motzhand (actor 0x3A, the organ hand in the church 0x1C; src/MMM/ch/motzhand.c): waits at (0, 1500, -2400) facing 180 (animation 0xA7,
//     1.8 s). Not modelled: the organ game it plays.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
class Loggo extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'loggo'; this.active = 1000; this.vinit = false; }
  steps() { if (!this.vinit) { this.vinit = true; this.collidable = true; this.setStateDir(1, 0.01, 1); this.anim.once = false; this.lifetime = 0; }
    if (this.state === 1) { for (const x of [0.09, 0.37, 0.6, 0.16]) if (this.atAnim(x)) { this.rand.f2(x === 0.37 ? 1.675 : 0.975, x === 0.37 ? 1.725 : 1.025); break; } } }
  ow() { } die() { }
}
class Motzhand extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'motzhand'; this.sk = new Skel(); this.vinit = false; this.state = 0; this.anim = { id: 0xA7, t: 0, dur: 1.8, stopped: false }; }
  get hidden() { return this.state === 0; }
  update() { if (this.dead) return; if (!this.vinit) { this.vinit = true; this.sk.set(0xA7, 0, 1.8); this.pos = [0, 1500, -2400].map(F); this.yaw = 180; this.state = 1; }
    this.sk.update(this.env.dt); this.anim = { id: 0xA7, t: this.sk.p, dur: 1.8, stopped: false }; }
  ow() { } die() { }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Loggo, Motzhand }; else { root.Loggo = Loggo; root.Motzhand = Motzhand; }
})(typeof self !== 'undefined' ? self : this);
