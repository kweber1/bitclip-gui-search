// sawblade.js -- Claude 2026-11-30: the spinning sawblade propellers inside Clanker (rooms 0x21 and 0x23); src/CC/ch/sawblade.c.
// Each turns about its roll axis at a fixed rate from D_80389C30 (-240 .. 240 deg/s by actor id), starting at its setup yaw; its
// position is rounded to the nearest 100 (func_80256C60), +64 z in the witch switch room. Its model's collision (ASSET_43A) turns with
// it: engine/actors/mapactors.js keeps it as a collision prop whose rotation is updated every update. Exact (no random numbers).
(function (root) {
const F = Math.fround;
const RATE = [-80, -160, -240, 80, 160, 240, -80, -160, -240, 80, 160, 240];
const isSaw = id => (id >= 0x3D && id <= 0x42) || (id >= 0x290 && id <= 0x295);
class Sawblade {
  constructor(a, env) { this.env = env; this.id = a.id; this.name = 'sawblade'; this.rate = F(RATE[a.id < 0x43 ? a.id - 0x3D : a.id - 0x28A]);
    this.pos = a.pos.map(v => { let x = F(v); x = F(x + (x >= 0 ? 50 : -50)); return F(x - Math.trunc(x) % 100); }); if (env.map === 0x21) this.pos[2] = F(this.pos[2] + 64);
    this.roll = F(a.yaw); this.yaw = 0; this.anim = { id: 0, t: 0 }; this.state = 1; this.dead = false; }
  update() { this.roll = F(this.roll + F(this.rate * this.env.dt)); if (this.roll < 0) this.roll = F(this.roll + 360); if (this.roll >= 360) this.roll = F(this.roll - 360); if (this.prop) this.place(); }
  get hurtsPlayer() { return true; } onTouchPlayer() { } collide() { }   // its scripts only play sounds (func_80389520, chSawblade_hitPlayer)
  fromGame(g) { this.roll = F(g.roll); if (this.prop) this.place(); }
  save() { return { roll: this.roll }; } restore(s) { this.roll = s.roll; if (this.prop) this.place(); }
}
Sawblade.isSaw = isSaw;
if (typeof module !== 'undefined' && module.exports) module.exports = { Sawblade }; else root.Sawblade = Sawblade;
})(typeof self !== 'undefined' ? self : this);
