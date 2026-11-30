// termite.js -- Claude 2026-11-30: the termites of Ticker's Tower (Mumbo's Mountain); src/core2/ch/termite.c (chTermite_update).
// They wander: random walking speed 5-12 (randf2), random turning rate +-3.1..6.2 deg per update, a dash (speed 35, 58 updates) when a
// random draw lands in 0.73-0.76, and random stops (0.047) and starts (0.06); the walk animation's length follows the speed. They do not
// attack Banjo. Same simplifications as subaddie.js (walls, territories).
(function (root) {
const F = Math.fround;
const { Subaddie, mapF } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Termite extends Subaddie {
  constructor(a, env) { super(a, env); this.active = 2000; this.name = 'termite'; }
  rSpeed() { this.vel[0] = F(this.rand.f2(5, 12)); }
  rRot() { let v = F((2 * this.rand.f() * 3.1) - 3.1); v = F(v + (v >= 0 ? 3.1 : -3.1)); this.vel[1] = v; }
  animSpeed() { if (this.vel[0] - 0.1 <= this.speed && this.speed <= this.vel[0] + 0.1) this.speed = this.vel[0]; else this.speed = F(this.speed + (this.vel[0] < this.speed ? -0.2 : 0.2));
    this.anim.dur = mapF(this.speed, 5, 12, 0.54, 0.36); }
  yawStep() { const t = Math.trunc(this.vel[1] + this.yaw); this.yaw = F(t >= 360 ? t - 360 : t < 0 ? t + 360 : t); }
  get hurtsPlayer() { return false; }
  ow() { this.setStateFwd(6); } die() { this.dead = true; this.collidable = false; }   // __chTermite_ow, __chTermite_die (despawns)
  steps() { const g = this.env.globalTimer;
    switch (this.state) {
      case 1: if (this.maybePos(2, 0, 0.06)) { this.rRot(); this.rSpeed(); this.speed = 0; } return;
      case 2: if (this.u38_31) this.u38_31--; else { this.yawStep(); if ((g & 0x1F) === 0xE && 0.45 < this.rand.f()) this.rRot();
          { const v = this.rand.f(); if (0.73 <= v && v < 0.76 /* && func_80329078 territory ahead: open */) { this.yawIdeal = this.yaw; this.vel[0] = F(35); this.speed = F(19.4444447); this.u38_31 = 0x3A; } }
          if ((g & 0x1F) === 3 && 0.58 < this.rand.f()) this.rSpeed(); }
        this.animSpeed(); this.move(0); this.maybePos(1, 0, 0.047); return;
      case 6: if (this.atAnim(0.95)) this.setStateFwd(1); break; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Termite }; else root.Termite = Termite;
})(typeof self !== 'undefined' ? self : this);
