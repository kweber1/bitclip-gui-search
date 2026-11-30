// slappa.js -- Claude 2026-11-30: Slappas (actor 0x120, the sand hands of Gobi's Valley; src/GV/ch/slappa.c chSlappa_update).
// Under the sand it slides back to its spot (speed 18, movement row 0). When Banjo is within 800, active and in its territory (and 2 s
// after it last went down) it rises facing him (0.8 s), then chases at 16 (turning 8 an update, row 0) until he is within 175: it waits
// 20 updates turning to him and slaps (0.8 s), lies flat 75 updates, gets up and chases again. Beyond 1100, or stopped by a wall while
// facing him, it goes back under (1.4 s). Killed: gone 240 updates later. Only updates while Banjo is within 4500.
// No random numbers of its own except a sound pitch when it touches Banjo; the sand dust is particles (their own random numbers, not
// modelled, and in the game they come every update while it chases, so the random sequence is not followed here).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Slappa extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'slappa'; this.inited = false; this.vinit = false; this.home = this.pos.slice(); this.u1C = [0, 0, 240]; }
  onTouchPlayer() { this.rand.f2(0.95, 1.05); }                                                           // func_8038B0BC
  ow() { } die() { this.collidable = false; this.setStateDir(9, 0.00001, 1); this.anim.once = true; this.u1C[0] = 0; }   // func_8038AFF4
  chase() { this.setStateDir(3, 0.00001, 1); this.anim.once = false; this.speed = 16; this.u1C[0] = 1; }   // func_8038AF10
  follow(rate, sp) { this.speed = sp; this.yawIdeal = F(this.yawToPlayer()); this.turn(rate); return !(this.move(0) !== 0 && this.atYaw()); }   // func_8038AF78
  steps() {
    if (!this.inited) { this.inited = true; this.u38_31 = 0; this.u1C = [0, 0, 240]; this.home = this.pos.slice(); }
    if (!this.vinit) { this.vinit = true; if (this.state === 0xA) { this.dead = true; return; } this.collidable = true; this.u1C[1] = 0; }
    if (!this.near(4500)) return;
    const A = this.anim;
    switch (this.state) {
      case 1: if (0.0 < this.u1C[1]) this.u1C[1] = F(Math.max(this.u1C[1] - this.env.dt, 0.0));
        if (this.u1C[1] === 0.0 && this.nearActive(0x320) && this.playerInTerr()) { this.setStateDir(2, 0.00001, 1); A.once = true; this.yaw = F(this.yawToPlayer()); this.speed = 0; this.u1C[0] = 1; }
        else { this.yawIdeal = F(Subaddie.yawTo(this.pos[0], this.pos[2], this.home[0], this.home[2])); this.turn(18); this.speed = 18; this.move(0); A.t = 0; } break;
      case 2: if (0.98 < A.t) this.chase(); else { this.yawIdeal = F(this.yawToPlayer()); this.turn(8); } break;
      case 3: if (this.nearActive(175)) { this.setStateDir(4, 0.00001, 1); A.once = false; this.u1C[0] = 1; }
        else if (!this.nearActive(1100) || !this.follow(8, 16)) { this.setStateDir(8, 0.00001, 1); A.once = true; this.u1C[0] = 1; } break;
      case 4: this.yawIdeal = F(this.yawToPlayer()); this.turn(8); if (this.u38_31 >= 20) { this.setStateDir(5, 0.00001, 1); A.once = true; this.u38_31 = 0; this.u1C[0] = 1; } else this.u38_31++; break;
      case 5: if (0.98 < A.t) { this.setStateDir(6, 0.99, 0); A.once = true; this.lifetime = 0; this.u1C[0] = 1; } break;
      case 6: if (75.0 <= this.lifetime) { this.setStateDir(7, 0.00001, 1); A.once = true; this.u1C[0] = 1; } else this.lifetime = F(this.lifetime + 1); break;
      case 7: if (0.98 < A.t) this.chase(); break;
      case 8: if (0.98 < A.t) { this.setStateDir(1, 0.00001, 1); this.u1C[0] = 0; this.u1C[1] = 2; } break;
      case 9: this.setState(0xA); break;
      case 0xA: if (0.0 !== this.u1C[2]) this.u1C[2] = F(this.u1C[2] - 1); else this.dead = true; break; } }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; this.home = g.vel.map(F); this.u1C = g.home.map(F); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Slappa }; else root.Slappa = Slappa;
})(typeof self !== 'undefined' ? self : this);
