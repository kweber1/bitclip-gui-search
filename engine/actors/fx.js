// fx.js -- Claude 2026-11-30: room effects that are actors.
//   Fire (actor 0x383, src/core2/ch/firefx.c): a flame sprite that hurts Banjo on touch (collision table, MARKER_256). Its size here is an
//     approximation (a sphere of 50 x scale at 40 up: the game uses the sprite's marker size). Random numbers: while Banjo is within 2000
//     and it is on screen (taken as on screen) every 4th update a smoke roll (10 %) and a spark roll (30 %); the smoke and sparks are
//     particles with their own random numbers (not modelled).
//   Drips (actor 0x354, src/core2/ch/drips.c): falling water drops; while Banjo is within 5000 across, a roll each update (chance =
//     its setup yaw / 360) starts a drop (a particle; not drawn here).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Fire extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'fire'; this.vinit = false; this.sparky = 0; }
  get hidden() { return true; }
  ow() { } die() { }
  steps() { if (!this.vinit) { this.vinit = true; this.collidable = true; this.sparky = this.yaw !== 0 ? 1 : 0; if (!this.mdl) this.mdl = { hit: null, center: [0, 40, 0], norm: 50 }; }
    if (this.near(2000) && this.sparky) { const g = this.env.globalTimer; if (!(g & 3)) this.rand.f(); if (!(g & 3)) this.rand.f(); } }
}
class Drips extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'drips'; this.vinit = false; this.active = 5000; }
  get hidden() { return true; }
  ow() { } die() { }
  steps() { if (!this.vinit) { this.vinit = true; this.collidable = false; this.lifetime = F(this.yaw / 360.0); }
    const p = this.env.feet || this.env.player; if (F(F((this.pos[0] - p[0]) ** 2) + F((this.pos[2] - p[2]) ** 2)) < 5000 * 5000) this.rand.f(); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Fire, Drips }; else { root.Fire = Fire; root.Drips = Drips; }
})(typeof self !== 'undefined' ? self : this);
