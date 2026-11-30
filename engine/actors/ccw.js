// ccw.js -- Claude 2026-11-30: Click Clock Wood actors with random numbers.
// Gnawty in summer (actor 0x2AB, src/CCW/ch/summeroutsidegnawty.c chGnawtySummer_update): idle (animation 0x1A6, 4.5 s loop); at the times
// of his sound table (idle 0.11, 0.23, 0.34, 0.58, 0.8) a randf2 volume and a randi2 sample rate each. Not modelled: his cheering and
// running off after the boulder (states 2-4), his first-meeting text box.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const SFX = { 1: [[0.11, 1.0, 9000], [0.23, 1.0, 9000], [0.34, 1.0, 9000], [0.58, 1.0, 9000], [0.8, 1.0, 9000]],
  2: [[0.07, 1.6, 32000], [0.17, 1.0, 9000], [0.22, 1.6, 32000], [0.31, 1.0, 9000], [0.33, 1.6, 32000], [0.45, 1.0, 9000], [0.49, 1.7, 32600], [0.6, 1.0, 9000], [0.63, 1.7, 32600], [0.74, 1.0, 9000], [0.79, 1.6, 32000], [0.9, 1.0, 9000]],
  3: [[0.01, 1.0, 9000], [0.5, 1.0, 9000]] };
class GnawtySummer extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'gnawty summer'; this.sk = new Skel(); this.vinit = false; this.anim = { id: 0x1A6, t: 0, dur: 4.5, stopped: false }; }
  get hurtsPlayer() { return false; }
  update() { if (this.dead) return;
    if (!this.vinit) { this.vinit = true; this.sk.set(0x1A6, 0.2, 4.5); this.state = 1; }
    else { const L = SFX[this.state]; if (L) { const a = this.sk.prev, b = this.sk.p;
        for (const [t, vol, sr] of L) { const tt = F(t); if ((a < tt || b < a) && tt <= b) { this.rand.f2(F(vol) - 0.05, F(vol) + 0.05); this.rand.i2(sr - 200, sr + 100); } } } }
    this.sk.update(this.env.dt); this.anim.id = this.sk.id; this.anim.t = this.sk.p; }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; this.state = g.state; if (g.skel) { const k = g.skel; Object.assign(this.sk, { id: k.id, p: F(k.p), prev: F(k.prev), dur: F(k.dur), behavior: k.behavior || Skel.LOOP, loops: k.loops | 0 }); } }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { super.restore(s); this.sk = new Skel(); this.sk.restore(s.sk); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { GnawtySummer }; else Object.assign(root, { GnawtySummer });
})(typeof self !== 'undefined' ? self : this);
