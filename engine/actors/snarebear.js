// snarebear.js -- Claude 2026-11-30: Snarebears (actor 0x1E9, Click Clock Wood; src/CCW/ch/snarebear.c chSnarebear_update), the bear traps
// in the ground. They snap (animation 0x16B, 1.2 s) whenever Banjo is within 680 and active, then wait one random draw (randi2(0, 0))
// and snap again; the head (bone 1) turns toward Banjo while he is within 1050 in front of it (160 x the side angle a second), and
// back at 30 degrees a second otherwise. Not solid while Banjo is the bee. Touching it is the collision table's (MARKER_1F9).
// The head turn is the draw function's bone 1 override (func_8038E060); hitboxes and the 3D view follow it.
(function (root) {
const F = Math.fround; const BAD_DTOR = 3.141592654 / 180.0;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const sinf = a => SIN ? SIN.s(a) : F(Math.sin(a)), cosf = a => SIN ? SIN.c(a) : F(Math.cos(a));
function sideAngle(pos, yaw, t) {   // func_80258A4C: horizontal distance and side angle (-1..1, +-1 when behind) of t
  const d = [F(t[0] - pos[0]), 0, F(t[2] - pos[2])]; const a = F(F(yaw) * BAD_DTOR), c = cosf(a), s = sinf(a); const dir = [F(F(0 * s) + F(100 * c)), 0, F(F(0 * c) - F(100 * s))];
  const h = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[2] * d[2])))); const fr = F(F(d[0] * dir[0]) + F(d[2] * dir[2])); const v = F(F(Math.sqrt(F(F(dir[2] * dir[2]) + F(dir[0] * dir[0])))) * h);
  let side = v ? F(F(F(dir[2] * d[0]) - F(dir[0] * d[2])) / v) : 0; if (fr < 0) side = side < 0 ? -1 : 1; return [h, fr, side]; }
class Snarebear extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'snarebear'; this.head = 0; this.vinit = false; }
  boneOvr() { return { 1: { rot: [0, this.head, 0] } }; }   // func_8038E060
  get form() { const P = this.env.P; return P && P.form ? P.form : 'banjo'; }
  steps() { if (!this.near(3000)) return; const dt = this.env.dt;
    if (!this.vinit) { this.vinit = true; this.head = 0; this.u38_31 = 0; }
    if (this.form === 'bee') this.collidable = false;
    else { this.collidable = true; const p = this.env.feet || this.env.player; let [h, , side] = sideAngle(this.pos, F(this.yaw - 90), p);
      if (h < 1050 && side > -1 && side < 1) { [, , side] = sideAngle(this.pos, F(this.head + F(this.yaw - 90)), p); this.head = F(this.head + F(F(side * 160) * dt)); }
      else if (this.head > 0) { this.head = F(this.head - F(30 * dt)); if (this.head < 0) this.head = 0; }
      else if (this.head < 0) { this.head = F(this.head + F(30 * dt)); if (this.head > 0) this.head = 0; } }
    if (this.state === 1) { if (this.u38_31 !== 0) this.u38_31--; else if (this.nearActive(680) && this.form === 'banjo') this.setStateDir(2, 0.001, 1); }
    else if (this.state === 2) { if (this.atAnim(0.999)) { this.setStateDir(1, 0.001, 1); this.u38_31 = this.rand.i2(0, 0); } }
    }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; this.head = F(g.home[0]); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Snarebear }; else root.Snarebear = Snarebear;
})(typeof self !== 'undefined' ? self : this);
