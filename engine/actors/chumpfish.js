// chumpfish.js -- Claude 2026-11-30: Chump fish (actor 0xA, src/core2/ch/chumpfish.c chchumpfish_update), the biting fish in water.
// They swim along their facing and pitch (movement row 0xF: 3D forward, kept 130 under the water surface, walls, inside the room's
// water volume; row 8 in Gruntilda's statue room), wander (random turns, 1 % a update), and when Banjo swims within 500 (in their
// water) they turn and dash at him (state 4), then chase (5) and bite (6) within 300. Hit while chasing: they turn away (ow, 120
// updates before they look again). Random numbers in the game's order, including the 1 % bubble roll every update.
// Not modelled: the bubbles themselves (particles, only while on screen).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const clampPitch = a => (a >= 180 && a < 330) ? 330 : (a < 180 && a > 30) ? 30 : a;   // func_8035D590
const SWIMMING = new Set([0x2B, 0x2C, 0x2D, 0x2E, 0x30, 0x39, 0x4C]);                      // player_isSwimming
class ChumpFish extends Subaddie {
  constructor(a, env) { super(a, env); this.f21 = true; this.name = 'chump fish'; this.active = 3000; this.pitch = 0; this.pitchIdeal = 0; this.inited = false; this.bub = 0; this.row = 0xF; }
  get markerId() { return this.state === 5 || this.state === 6 ? 0x173 : 0x69; } set markerId(v) { }
  get hurtsPlayer() { return this.state === 6 || this.state === 5; }
  wantsPlayer() { const P = this.env.P; if (this.u38_31 !== 0) { this.u38_31--; return; }   // func_8035D65C
    if (this.nearActive(500) && P && SWIMMING.has(P.state) && (this.row === 8 || this.volume(this.env.feet || this.env.player, this.t18))) { this.speed = 2; this.setStateDir(4, 0, -1); } }
  turnAway(t) { this.setStateDir(3, 0, -1); this.speed = 2; this.setYawIdeal(F(F(this.rand.f2(-45, 45)) + F(this.yaw + 180))); this.setPitchIdeal(clampPitch(F(F(this.rand.f2(-45, 45)) + F(360 - this.pitch)))); if (t) this.u38_31 = 0x78; }   // func_8035D6FC / func_8035D7CC
  ow() { if (this.state >= 5 && this.facingYaw(0x50, this.yawToPlayer())) this.turnAway(true); }   // chchumpfish_ow
  die() { this.setStateDir(7, 0, -1); this.anim.once = true; this.collidable = false; }
  steps() { const g = this.env.globalTimer;
    if (!this.inited) { this.inited = true; this.speed = 4; this.row = this.env.map === 0x71 ? 8 : 0xF; this.move(this.row); }
    if (this.rand.f() < 0.01) this.bub = 5; if (this.bub !== 0 && !(g & 0xF)) this.bub--;
    switch (this.state) {
      case 1: this.turn(0.5); this.turnPitch(0.5); this.move(this.row); if (this.maybe(2, 0.05)) this.speed = 4; this.wantsPlayer(); break;
      case 2: { this.turn(0.5); this.turnPitch(0.5); if (this.atYaw() && this.rand.f() < 0.01) this.setYawIdeal(F(this.yaw + F(this.rand.f2(-45, 45))));
        if (this.atPitch() && this.rand.f() < 0.01) this.setPitchIdeal(clampPitch(F(this.pitch + F(this.rand.f2(-45, 45)))));
        const f = this.move(this.row); if (f & ~2) this.turnAway(false); if (f & 2) this.setPitchIdeal(0);
        if (this.maybePos(1, 0, 0.005, 1)) this.speed = 2; this.wantsPlayer(); break; }
      case 3: this.turn(3); this.turnPitch(3); this.move(this.row); if (this.atYaw() && this.atPitch()) { this.setStateDir(2, 0, -1); this.speed = 4; } break;
      case 4: { const [p, y] = this.anglesToPlayer(); this.setYawIdeal(y); this.setPitchIdeal(clampPitch(p)); this.turn(10); this.turnPitch(10); this.move(this.row);
        if (this.atYaw() && this.atPitch()) { this.setStateDir(5, 0, -1); this.speed = 10.5; } break; }
      case 5: case 6: { const [p, y] = this.anglesToPlayer(); this.setYawIdeal(y); this.setPitchIdeal(clampPitch(p)); this.turn(10); this.turnPitch(10);
        const near = this.nearActive(300); if (this.state === 5 && near) this.setStateDir(6, 0, -1); if (this.state === 6 && !near) this.setStateDir(5, 0, -1);
        if (this.move(this.row) & ~2) this.turnAway(false); break; }
      case 7: if (this.atAnim(0.5)) this.dead = true; break; } }
  fromGame(g) { super.fromGame(g); this.inited = !!g.initialized; const L = Buffer.from(g.local, 'hex'); this.bub = L.readInt32BE(0); this.row = L.readInt32BE(4) || 0xF; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { ChumpFish }; else root.ChumpFish = ChumpFish;
})(typeof self !== 'undefined' ? self : this);
