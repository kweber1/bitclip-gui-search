// bat.js -- Claude 2026-11-30: Bats (actor 0x163, Mad Monster Mansion; src/core2/ch/bat.c chbat_update).
// Hangs at its roost until Banjo (+50) is in its territory within 800 and at least 40 below the roost; then drops (falling 2.5 more a
// update) and chases: turns 5 an update toward him, rolls into the turn (2 an update, up to 55), its speed and climb follow a random
// up/down choice (82 % / 92 % draws) from how far above or below him it is (aim 170 above his feet), forward along its facing (movement
// row 4: walls, territory) and up/down with a floor/ceiling line check (bounces off it x -3). Stopped while facing its target: speed 0
// and it roams (60 updates before it can chase again). Roaming: flies back toward its roost (aim 110 below it), turning away (90-180,
// then in 30 steps until 200 ahead is in its territory) when stopped; within 20 of its roost across it flies home and hangs again.
// Hit (ow): pauses 0.8 s. Killed: flips, falls (300 up, -1600 a second) and dies on the floor. Random numbers in the game's order,
// including the flap sound's pitch and the screech roll every 16 updates.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Bat extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'bat'; this.active = 2500; this.inited = false; this.cool = 0; this.roostYaw = this.yaw; this.home = this.pos.slice(); this.roll = 0; }
  vline(dy) { const W = this.env.world; if (!W || !W.mapLine) return false; const s = this.pos.slice(), e = [this.pos[0], F(this.pos[1] + dy), this.pos[2]]; return !!W.mapLine(s, e, [0, 0, 0], 0x5E0000); }   // func_8035FC98
  nearPlayer() { const p = this.env.feet || this.env.player; const q = [p[0], F(p[1] + 50), p[2]]; if (!(this.t25 < 1 || this.terrIndex(q, this.t25 - 1, this.t18 - 1) !== -1)) return false;   // chbat_nearPlayer
    if (this.u38_31 !== 0) { if (this.nearActive(0) && q[1] <= F(this.home[1] - 40)) return true; this.u38_31--; return false; }
    return this.nearActive(800) && q[1] <= F(this.home[1] - 40); }
  rollTo() { let d = F(this.yawIdeal - this.yaw); if (d >= 180) d = F(d - 360); if (d < -180) d = F(d + 360); this.vel[2] = F(-d);   // chbat_updateFlyingRoll
    if (this.roll < this.vel[2] && this.roll < 55) this.roll = F(this.roll + 2); if (this.vel[2] < this.roll && this.roll > -55) this.roll = F(this.roll - 2); }
  upDown(k) { if (k < 0 && this.rand.f() < 0.82) this.vel[1] = 0; else if (this.rand.f() < 0.92) this.vel[1] = 1; }   // func_8035FFAC
  climb(off, home) { const t = home ? this.home : (this.env.feet || this.env.player); const D1 = F((this.pos[0] - t[0]) ** 2), D2 = F((this.pos[2] - t[2]) ** 2); const dy = F(F(this.pos[1] - t[1]) - off);   // func_803603AC
    if (dy === 0 || F(D1 + D2) === 0) return 0; let v = F(-F(this.speed * dy) / F(D1 + D2)); if (v >= 4) v = 4; else if (v <= -4) v = -4; return v; }
  fly() { this.turn(5); this.rollTo(); this.speed = F(this.speed + F(this.vel[1] * 0.45 - 0.001 * this.speed)); if (this.speed > 13) this.speed = 13; if (this.speed < -13) this.speed = -13;   // func_80360198
    this.vel[0] = F(this.vel[0] + F(this.vel[1] * 0.9 - 0.6)); if (this.vel[0] > 6) this.vel[0] = 6; if (this.vel[0] < -6) this.vel[0] = -6;
    if (!this.vline(F(2 * this.vel[0]))) this.pos[1] = F(this.pos[1] + this.vel[0]); else { this.vel[0] = F(this.vel[0] * -3); this.pos[1] = F(this.pos[1] + this.vel[0]); }
    if (this.state === 4) { if (this.move(5) && this.atYaw()) { this.speed = 0; return false; } return true; }
    if (this.move(4)) { if (this.atYaw()) { this.speed = 0; return false; } } return true; }
  roam() { if (this.lifetime === 0) { this.yawIdeal = F(Subaddie.yawTo(this.pos[0], this.pos[2], this.home[0], this.home[2])); this.upDown(this.climb(-110, true)); }   // chbat_updateRoam
    else { this.turn(5); this.rollTo(); if (this.atYaw()) this.lifetime = 0; else return true; }
    for (let k = 0; !this.fly() && k < 1; k++) { this.lifetime = 45; this.randYaw(Math.trunc(this.yaw), 90, 180); let n = 0, ok;
      do { ok = this.terrAhead(Math.trunc(this.yawIdeal), 200); if (!ok) { n++; this.yawIdeal = F(this.yawIdeal + 30); if (this.yawIdeal >= 360) this.yawIdeal = F(this.yawIdeal - 360); } } while (!ok && n < 0xC); }
    if (this.pos[1] < F(this.home[1] - 110)) this.vel[1] = 1; else this.vel[1] = this.rand.i2(0, 0);
    if (this.pos[1] <= this.floorAt(this.pos)) this.vel[0] = 3; return true; }
  ow() { this.cool = F(0.8); }
  die() { this.setStateDir(7, 0.01, 1); this.anim.once = false; this.yaw = F(this.yaw + 180); this.speed = 20; this.vel[0] = 300; this.cool = 0; this.collidable = false; }
  steps() { const g = this.env.globalTimer, A = this.anim;
    if (!this.inited) { this.inited = true; this.speed = 0; this.vel[0] = 0; this.home = this.pos.slice(); this.roostYaw = this.yaw; }
    if (this.cool <= 0) this.cool = 0; else { this.cool = F(this.cool - this.env.dt); return; }
    const flap = () => { if (this.atAnim(0.5)) this.rand.f2(1.0, 1.2); };
    switch (this.state) {
      case 1: if (this.nearPlayer()) { this.setStateDir(2, 0.01, 1); A.once = true; this.speed = 5; } break;
      case 2: { let go = 0.98 < A.t; if (!go) { this.vel[0] = F(this.vel[0] - 2.5); if (this.vline(F(this.vel[0] * 2))) go = true; else this.pos[1] = F(this.pos[1] + this.vel[0]); }   // func_8035FD28
        if (go) { this.setState(3); A.once = false; this.speed = 5; } break; }
      case 3: A.dur = F(1.2 - this.vel[1]);
        if (!this.nearPlayer()) { this.setState(4); A.once = false; }
        else { this.yawIdeal = F(this.yawToPlayer()); this.upDown(this.climb(170, false)); if (!this.fly()) { this.setState(4); A.once = false; this.u38_31 = 0x3C; } else if (!(g & 0xF)) this.rand.f(); }
        flap(); break;
      case 4: if (this.nearPlayer()) { this.setState(3); A.once = false; this.speed = 5; }
        else if (F(F((this.pos[0] - this.home[0]) ** 2) + F((this.pos[2] - this.home[2]) ** 2)) < 400) { this.yawIdeal = this.roostYaw; this.setState(5); A.once = false; }
        else this.roam(); flap(); break;
      case 5: if (this.nearPlayer()) { this.setState(3); A.once = false; this.speed = 5; }
        else if (this.pos[1] < this.home[1] + 0.5 && this.home[1] - 0.5 < this.pos[1] && this.atYaw()) { this.setStateDir(6, 0.99, 0); A.once = true; }
        else { this.turn(5); const t = this.home[1]; if (this.pos[1] < t) { this.pos[1] = F(this.pos[1] + 2); if (t < this.pos[1]) this.pos[1] = t; } else if (t < this.pos[1]) { this.pos[1] = F(this.pos[1] - 2); if (this.pos[1] < t) this.pos[1] = t; }
          if (0 < this.roll) this.roll = F(this.roll - 2.0); else if (this.roll < 0) this.roll = F(this.roll + 2.0); } flap(); break;
      case 6: if (A.t < 0.01) { this.setState(1); A.once = false; } break;
      case 7: { const dt = this.env.dt; this.move(4); if (this.vline(F(this.vel[0] * dt))) { this.pos[1] = this.floorAt(this.pos); this.setStateDir(8, 0.01, 1); A.once = true; }
        else { this.pos[1] = F(this.pos[1] + F(this.vel[0] * dt)); this.vel[0] = F(this.vel[0] - F(1600 * dt)); } break; }
      case 8: if (this.atAnim(0.3)) this.dead = true; break; } }
  fromGame(g) { super.fromGame(g); const L = Buffer.from(g.local, 'hex'); this.cool = F(L.readFloatBE(0)); this.roostYaw = F(L.readFloatBE(4)); this.home = g.home.map(F); this.roll = F(g.roll); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Bat }; else root.Bat = Bat;
})(typeof self !== 'undefined' ? self : this);
