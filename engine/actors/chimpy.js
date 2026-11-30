// chimpy.js -- Claude 2026-11-30: Chimpy, the monkey on his stump in Mumbo's Mountain (actor 0xF; src/MM/ch/lmonkey.c chlmonkey_update).
// He sits idle (2.3 s loop) and each update has a 2 % roll to jump (0.67 s, once). Within 700 of Banjo he makes his noise: one random
// number every update, a second when the shared cool-down has run out (then a 20 % roll; a hit draws a third for the pitch and waits 6
// updates). The orange hand-over, his walk away along a spline path and the dialogs are not simulated (they need the orange).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Chimpy extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'chimpy'; this.cool = 0; this.met = false; }   // cool = the file's static sNoiseCooldown (0 at boot)
  ow() { } die() { }
  noise() { this.rand.f(); this.cool--; if (this.cool < 0 && this.rand.f() < 0.2) { this.cool = 6; this.rand.f(); } }   // __chlmonkey_playRandomNoise
  steps() { if (this.env.map !== 0x02) return;
    if (this.nearActive(700)) this.noise();
    switch (this.state) {
      case 1: if (this.nearActive(345) && !this.nearActive(150) && !this.met) this.met = true;   // the meeting dialog (not shown here)
        this.anim.once = false; if (this.maybePos(2, 0, 0.02, -1)) this.anim.once = true; break;
      case 2: this.anim.once = true; if (this.atAnim(0.99)) { this.setStateDir(1, 0, -1); this.anim.once = false; } break;
      case 4: this.anim.once = false; break; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Chimpy }; else root.Chimpy = Chimpy;
})(typeof self !== 'undefined' ? self : this);
