// teehee.js -- Claude 2026-11-30: Teehees (actor 0xCA, src/core2/ch/ghost.c chTeehee_update), the ghosts of Mad Monster Mansion:
// bob up and down, wait 1-4.5 s, drift off on a random heading (speed 4), turn back at their territory's edge; see Banjo within
// 600 x scale inside their territory -> alert (turn to him), then chase at speed 12, following his height; touching him makes them
// pause 1 s (chTeehee_hitPlayer); killed by the moves in the collision table. Random numbers in the game's order (wait times, headings,
// sound pitches). Not modelled: the dust they burst into (particles).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Teehee extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'teehee'; this.active = 6500; this.sc = F(a.scale || 1); this.inited = false; this.w0 = 0; this.w4 = 0; this.home = 0; }
  init() { this.inited = true; this.collidable = true; this.vel = [0, 0, 0]; this.vel[2] = 0; this.lifetime = 0; this.home = F(this.pos[1] + F(this.sc * 100));
    this.vel[1] = F(this.sc * 2.0); this.vel[0] = this.home; this.w0 = F(this.rand.f2(1, 4.5)); }
  bob() { const s = this.sc; if (this.vel[0] < this.home) this.vel[0] = F(this.vel[0] + s); else if (this.home < this.vel[0]) this.vel[0] = F(this.vel[0] - s);   // func_8035B49C
    this.vel[1] = F(this.vel[1] + (0 <= this.vel[2] ? -(0.1 * s) : 0.1 * s)); this.vel[2] = F(this.vel[2] + this.vel[1]); this.pos[1] = F(this.vel[2] + this.vel[0]); }
  follow() { const s2 = F(2 * s(this)); const py = (this.env.feet || this.env.player)[1];   // func_8035B56C: rise or sink to Banjo's height
    if (this.pos[1] < py) { if (F(this.pos[1] + s2) < py) { this.pos[1] = F(this.pos[1] + s2); this.vel[0] = F(this.vel[0] + s2); } else { this.vel[0] = F(this.vel[0] + F(py - this.pos[1])); this.pos[1] = F(py); } }
    else if (py < this.pos[1]) { if (py < F(this.pos[1] - s2)) { this.pos[1] = F(this.pos[1] - s2); this.vel[0] = F(this.vel[0] - s2); } else { this.vel[0] = F(this.vel[0] - F(this.pos[1] - py)); this.pos[1] = F(py); } } }
  sees() { return this.nearActive(Math.trunc(this.sc * 600)) && this.playerInTerr(); }                                        // func_8035B3E4
  go(rate) { this.turn(rate); return !(this.move(6) !== 0 && this.facing(3)); }                                               // func_8035B444
  idle() { this.setStateDir(1, 0.01, 1); this.anim.once = false; this.w0 = F(this.rand.f2(1, 4.5)); }                         // func_8035B674
  alert() { this.setStateDir(2, 0.01, 1); this.anim.once = true; this.speed = F(1); this.rand.f2(1, 1.2); }                 // func_8035B6CC
  chase() { this.setStateDir(3, 0.01, 1); this.anim.once = false; this.speed = F(12); this.rand.f2(1, 1.2); }               // func_8035B75C
  drift() { this.setStateDir(4, 0.01, 1); this.anim.once = false; this.randYaw(Math.trunc(this.yawIdeal), 0xA, 0x1E); this.speed = F(4); this.w4 = F(this.rand.f2(2, 4.5)); }   // func_8035B824
  back() { this.setStateDir(5, 0.01, 1); this.anim.once = false; this.randYaw(Math.trunc(this.yawIdeal), 0xE1, 0x87); }     // func_8035B8A8
  ow() { this.lifetime = F(1); }                                                                                              // chTeehee_hitPlayer
  die() { this.setStateDir(6, 0.01, 1); this.anim.once = true; this.collidable = false; this.dead = true; }                   // chTeehee_die (removed at once)
  get hurtsPlayer() { return this.state !== 6; }
  steps() { if (!this.inited) this.init(); const dt = this.env.dt, g = this.env.globalTimer;
    if (0.0 < this.lifetime - dt) { this.lifetime = F(this.lifetime - dt); return; }
    switch (this.state) {
      case 1: this.bob(); if (this.sees()) this.alert(); else if (0.0 < this.w0 - dt) this.w0 = F(this.w0 - dt); else this.drift(); break;
      case 2: this.yawIdeal = F(this.yawToPlayer()); this.go(4); if (this.atAnim(0.99)) this.chase(); break;
      case 3: this.follow(); if ((g & 0x3F) === 7 && this.rand.f() < 0.7) this.rand.f2(1, 1.2); this.yawIdeal = F(this.yawToPlayer()); if (!this.sees() || !this.go(5)) this.idle(); break;
      case 4: this.bob(); if (!this.go(2)) this.back(); else if (this.w4 - dt <= 0.0) this.idle(); else this.w4 = F(this.w4 - dt); break;
      case 5: this.bob(); this.turn(3); if (this.facing(3)) this.idle(); break; } }
  fromGame(g) { super.fromGame(g); const L = Buffer.from(g.local, 'hex'); this.w0 = F(L.readFloatBE(0)); this.w4 = F(L.readFloatBE(4)); this.home = F(g.home[0]); this.inited = !!g.volatileInit; this.sc = F(g.scale || 1); }
}
function s(t) { return t.sc; }
if (typeof module !== 'undefined' && module.exports) module.exports = { Teehee }; else root.Teehee = Teehee;
})(typeof self !== 'undefined' ? self : this);
