// leaky.js -- Claude 2026-11-30: Leaky the bucket in Treasure Trove Cove (actor 0x1E; src/TTC/ch/leaky.c __chLeaky_updateFunc).
// He loops his 2.5 s idle and claps his lid at six points of it, each clap a random pitch (randf2): at 0.83 and 0.01 (then nothing else
// that update), else at 0.15, 0.34, 0.53 or 0.66. Two eggs in his mouth finish his puzzle (not simulated).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Leaky extends Subaddie {
  get hurtsPlayer() { return false; }   // Claude 2026-12-01: harmless to touch (the default "hurts" made Banjo take damage from a Jinjo standing on a TTC shock pad)
  constructor(a, env) { super(a, env); this.name = 'leaky'; this.met = false; }
  ow() { } die() { }
  steps() { if (this.state === 1 && !this.met && this.nearActive(250) && !this.nearActive(160)) this.met = true;
    if (this.atAnim(0.83)) { this.rand.f2(0.775, 0.825); return; } if (this.atAnim(0.01)) { this.rand.f2(1.025, 1.075); return; }
    if (this.atAnim(0.15) || this.atAnim(0.34) || this.atAnim(0.53) || this.atAnim(0.66)) this.rand.f2(1.225, 1.275); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Leaky }; else root.Leaky = Leaky;
})(typeof self !== 'undefined' ? self : this);
