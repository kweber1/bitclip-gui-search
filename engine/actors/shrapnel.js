// shrapnel.js -- Claude 2026-11-30: Shrapnel (actor 0x56, the floating sea mines of Treasure Trove Cove; src/core2/ch/shrapnel.c).
// It bobs 15 under the water surface (10 up and down, 4 radians a second). When Banjo is within 600 and active and in its territory it
// turns to him (4 degrees an update) and, if he is within 250 in height, chases him: speed from 4 rising by the time step each update
// (to 50), turning at half its speed, moving along its facing (movement row 4: walls, territory). When he gets 250 above or below it, or
// it is stopped, it gives up: a random new speed (1.5-2.3) and a turn of 135-175 degrees, 30 updates before it looks again. Touching
// Banjo blows it up (collision table). Random numbers in the game's order. Not modelled: the explosion's particles.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
let SINF = null; try { if (typeof require !== 'undefined') SINF = require('../bkcol.js').lib_sinf; } catch (e) { }
const sinf = a => SINF ? SINF(F(a)) : F(Math.sin(a));
class Shrapnel extends Subaddie {
  constructor(a, env) { super(a, env); this.f21 = true; this.name = 'shrapnel'; this.active = 2500; this.inited = false; this.u4C = 0; this.tick = 0; this.surf = this.pos[1]; }
  giveUp() { this.setStateDir(1, 0, 0); this.speed = F(this.rand.f2(1.5, 2.3)); this.randYaw(Math.trunc(this.yawIdeal), 0x87, 0xAF); this.u38_31 = 0x1E; }   // chShrapnel_func_802D0AB8
  die() { this.dead = true; this.collidable = false; }                                                    // chShrapnel_explode
  steps() { const dt = this.env.dt; const P = this.env.feet || this.env.player;
    if (!this.inited) { this.inited = true; this.u4C = 0; }
    this.u4C = F(this.u4C + dt); if (Math.max(0.25, (12.0 - this.speed) / 12.0) < this.u4C) { this.tick = this.tick ? 0 : 1; this.u4C = 0; }   // the ticking (sound only)
    this.lifetime = F(this.lifetime + dt); if (Math.PI <= this.lifetime) this.lifetime = F(this.lifetime - Math.PI);
    this.surf = F(this.waterY(this.pos) - 15); this.pos[1] = F(this.surf - F(sinf(F(this.lifetime * 4)) * 10));
    switch (this.state) {
      case 1: if (this.u38_31 !== 0) this.u38_31--; else if (this.nearActive(600) && this.playerInTerr()) { this.speed = 0; this.setStateDir(2, 0, 1); } break;
      case 2: this.yawIdeal = F(this.yawToPlayer()); this.turn(4); if (this.atYaw() && 250.0 > Math.abs(P[1] - this.surf)) { this.setState(3); this.anim.once = false; this.speed = 4; } break;
      case 3: this.yawIdeal = F(this.yawToPlayer()); this.turn(this.speed / 2); this.speed = F(Math.min(50.0, this.speed + dt));
        if (250.0 <= Math.abs(P[1] - this.surf) || this.move(4) !== 0) this.giveUp(); break;
      case 4: if (this.anim.stopped) this.dead = true; break; } }
  fromGame(g) { super.fromGame(g); const L = Buffer.from(g.local, 'hex'); this.tick = L.readInt32BE(0); this.surf = F(g.home[1]); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Shrapnel }; else root.Shrapnel = Shrapnel;
})(typeof self !== 'undefined' ? self : this);
