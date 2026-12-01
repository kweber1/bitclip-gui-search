// blubber.js -- Claude 2026-11-30: Blubber on his ship in Treasure Trove Cove (actor 0x115; src/TTC/ch/blubber.c __chBlubber_updateFunc).
// Nothing runs while Banjo is more than 2500 away. He walks (state 1, speed 4 once he has cried once: the actor starts at speed 0),
// turning 3 degrees an update; when his step is blocked and he faces his target he picks a new way 120-180 degrees round (func_80328CEC).
// Each walking update has a 0.7 % roll to stop and cry (state 2, 2 s); at the end of a cry a 78 % roll sends him walking again.
// Meeting him (Banjo within 250 but not 80, no gold bullions) opens his dialog (state 3); here it closes at once and he cries.
// His footsteps (animation 0.14 / 0.68 while walking) draw a randf2 each.
// The gold bullion hand-in, dance and run (states 4, 5) are not simulated.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Blubber extends Subaddie {
  get hurtsPlayer() { return false; }   // Claude 2026-12-01: harmless to touch (the default "hurts" made Banjo take damage from a Jinjo standing on a TTC shock pad)
  constructor(a, env) { super(a, env); this.name = 'blubber'; this.vinit = false; this.met = false; this.talk = false; }
  ow() { } die() { }
  steps() { if (!this.nearActive(2500)) return;
    if (!this.vinit) { if (this.state === 3) this.setStateDir(2, 0, 1); this.vinit = true; }
    if (this.nearActive(250) && !this.nearActive(80) && !this.met) { this.met = true; this.setStateFwd(3); this.talk = true; }
    switch (this.state) {
      case 1: if (this.maybePos(2, 0, 0.007, 1)) break;
        this.turn(3); if (this.move(0) !== 0 && this.atYaw()) this.randYaw(Math.trunc(this.yawIdeal), 120, 180);
        if (this.atAnim(0.14) || this.atAnim(0.68)) { const ph = this.u10_12 ? 0.75 : 0.85; this.rand.f2(F(ph - 0.025), F(ph + 0.025)); this.u10_12 = this.u10_12 ? 0 : 1; } break;   // __func_80387830: his step sound (code_599E0.c func_802E0970: randf2 pitch, alternating)
      case 2: if (this.atAnim(0.99) && this.maybePos(1, 0, 0.78, 1)) { this.speed = F(4); } break;
      case 3: if (this.talk) { this.talk = false; this.setStateDir(2, 0, 1); } break; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Blubber }; else root.Blubber = Blubber;
})(typeof self !== 'undefined' ? self : this);
