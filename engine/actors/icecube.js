// icecube.js -- Claude 2026-11-30: Ice cubes (actor 0x37D, Freezeezy Peak; src/core2/ch/icecube.c chicecube_update), the spinning blocks.
// See-through and harmless for its first second. When Banjo is within 900, active and in its territory it fades in (alert, 1.2 s)
// and slides at him spinning: speed +0.28 an update to 18, spin 1.5 x speed + 1 degrees an update, moving toward him plus a random
// sideways angle (randi2(-45, 45) every 16 updates) along movement row 0 (walls, territory). Beyond 1300 it slides home (slowing to
// 8), within 20 of home and facing its start it fades back (0.9999 backwards) and waits. Stopped by a wall: it waits. Hit: stunned
// 0.8 s. Killed: shatters; a big one (selector 2) breaks into two small cubes (their spawn's random numbers are drawn here, the small
// cubes are not added). Only updates while Banjo is within 3000. Random numbers in the game's order (sideways angles, the spin sound).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class IceCube extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'ice cube'; this.kind = a.selector | 0; this.vinit = false; this.alpha = 0x50; this.home = this.pos.slice(); }
  sees(d) { return this.nearActive(d) && this.playerInTerr(); }   // func_80359DF4
  fadeIn() { let done = false; if (0xFF < this.alpha + 0xA) { this.alpha = 0xFF; done = true; } else this.alpha += 0xA; return done; }
  fadeOut() { let done = false; if (this.alpha - 0xA < 0x50) { this.alpha = 0x50; done = true; } else this.alpha -= 0xA; return done; }
  go(t) { let y = F(Subaddie.yawTo(this.pos[0], this.pos[2], t[0], t[2])); if ((this.env.globalTimer & 0xF) === 4) this.vel[2] = this.rand.i2(-45, 45);   // func_80359F40
    const keep = this.yaw; this.yaw = F(y + this.vel[2]); const ok = this.move(0) === 0; this.yaw = keep; return ok; }
  spin() { const y0 = this.yaw; this.yaw = F(this.yaw + F(this.speed * 1.5 + 1.0)); if (360 < this.yaw) this.yaw = F(this.yaw - 360);   // func_8035A694 + func_8035A594
    for (const v of [60, 220]) if (v < this.yaw && y0 < v) this.rand.f2(1.6, 1.7); }
  rest() { this.setStateDir(1, 0.0001, 1); this.anim.once = true; this.u38_31 = 0; }                       // func_8035A998
  attack() { this.setStateDir(3, this.anim.t, 1); this.anim.once = false; this.u38_31 = 1; this.speed = 0; }   // func_8035A9E0
  ow() { this.vel[1] = 0.8; this.speed = 0; }
  die() { this.vel[1] = 0; this.collidable = false; this.dead = true; if (this.kind !== 1) for (let i = 0; i < 2; i++) { this.rand.f2(0.5, 0.6); this.rand.i2(0, 359); } }
  steps() { const dt = this.env.dt, A = this.anim; if (!this.near(3000)) return;
    if (!this.vinit) { this.vinit = true; this.collidable = false; this.alpha = 0x50; this.u38_31 = 0; this.lifetime = 1.0; }
    if (this.lifetime <= 0.0) { if (-99999.0 !== this.lifetime) { this.lifetime = -99999.0; this.collidable = true; this.home = this.pos.slice(); this.vel[0] = this.yaw; } }
    else this.lifetime = F(this.lifetime - dt);
    if (0.0 >= this.vel[1]) this.vel[1] = 0; else { this.vel[1] = F(this.vel[1] - dt); return; }
    switch (this.state) {
      case 1: A.t = 0; if (this.sees(900)) { this.setStateDir(2, 0.0001, 1); A.once = true; this.u38_31 = 1; } break;
      case 2: if (this.fadeIn() && 0.98 < A.t) this.attack(); break;
      case 3: A.t = F(0.999); this.speed = this.speed + 0.28 < 18.0 ? F(this.speed + 0.28) : 18; this.spin();
        if (!this.sees(1300)) { this.setStateDir(4, A.t, 1); A.once = false; this.u38_31 = 1; } else if (!this.go(this.env.feet || this.env.player)) this.rest(); break;
      case 4: A.t = F(0.999); this.speed = this.speed - 0.28 > 8.0 ? F(this.speed - 0.28) : 8; this.spin();
        if (this.sees(900)) this.attack();
        else if (F(F((this.pos[0] - this.home[0]) ** 2) + F((this.pos[2] - this.home[2]) ** 2)) < 400) { if (this.facingYaw(0xA, Math.trunc(this.vel[0]))) { this.setStateDir(5, 0.9999, 0); A.once = true; this.u38_31 = 1; } }
        else if (!this.go(this.home)) { this.setStateDir(5, 0.9999, 0); A.once = true; this.u38_31 = 1; } break;
      case 5: if (A.t < 0.1 && this.fadeOut()) this.rest(); break; } }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; this.home = g.home.map(F); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { IceCube }; else root.IceCube = IceCube;
})(typeof self !== 'undefined' ? self : this);
