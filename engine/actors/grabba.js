// grabba.js -- Claude 2026-11-30: Grabba (actor 0x118, the hand holding a jiggy in Gobi's Valley; src/GV/ch/grabba.c chGrabba_update).
// Hidden until Banjo is 1380-1560 away (and active); then it rises (animation 0xC5 to 69 %) and waits holding the jiggy. With Banjo within
// 600 its count goes up 4 an update (1 in turbo trainers); at 12 it hides (0xC6, 0.55 s) and waits again. Only updates within 4000.
// Random numbers: the sand puffs while it rises / hides (a 60 % roll a update; the puffs' own particle draws are not counted) and the
// hide sound pitch. Not modelled: taking the jiggy (beating it), the texts.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Grabba extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'grabba'; this.inited = false; this.vinit = false; }
  ow() { } die() { }
  get hidden() { return this.state === 1; }
  steps() { const A = this.anim, P = this.env.P;
    if (!this.inited) { this.inited = true; this.collidable = false; this.u38_31 = 0; }
    if (!this.vinit) { this.vinit = true; this.setStateDir(this.state, 0.01, 1); }
    if (!(this.near(4000) || this.state === 5)) return;
    switch (this.state) {
      case 1: if (this.nearActive(1560) && !this.nearActive(1380)) { this.setStateDir(2, 0.01, 1); A.once = true; this.u38_31 = 0; } break;
      case 2: if (this.atAnim(0.69)) { this.setStateDir(3, 0.01, 1); A.once = false; } else if (A.t < 0.55) this.rand.f(); break;
      case 3: if (this.u38_31 >= 0xC) { this.setStateDir(4, 0.01, 1); A.once = true; } else if (this.nearActive(600)) this.u38_31 += (P && (P.state === 0x15 || P.state === 0x16 || P.state === 0x17)) ? 1 : 4; break;
      case 4: if (this.atAnim(0.89)) { this.setStateDir(1, 0.01, 1); A.once = false; } else { if (0.35 < A.t) this.rand.f(); if (this.atAnim(0.4)) this.rand.f2(0.95, 1.05); } break; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Grabba }; else root.Grabba = Grabba;
})(typeof self !== 'undefined' ? self : this);
