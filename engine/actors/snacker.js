// snacker.js -- Claude 2026-11-30: Snacker the shark (actor 0x68) and the code that brings him (src/core2/snackerctl.c, src/core2/ch/snacker.c).
// Treasure Trove Cove (0x07): while Banjo swims below 600, away from the sand castle (2478, 4586; 1750) and Blubber's ship (-400, 2315;
// 2000); Rusty Bucket Bay (0x31): while he swims inside the room's water volume. With no Snacker, a timer runs; past the delay (1 s, 60 s
// after Snacker was killed) one is spawned 1000 from Banjo at a random angle (randf2(0, 3.28) radians), 60 under the water surface
// there (no surface: tried again next update), unless the spot is blocked (line from Banjo, sphere at the spot: movement row 0xC/0x10).
// Snacker fades in (8 alpha an update, solid from 0x81), swims (movement row 9 / 15 in RBB: along yaw and pitch, 130 under the surface,
// walls), turns toward Banjo and charges: speed 9 rising by the time step to 50, turning at half the speed. When he bites Banjo while
// charging and facing him he eats (1.1 s), turns away (135-175) and waits 120 updates. Hit: hurt 0.53 s. Killed: gone, back 60 s later.
// He leaves (fades out) after 3.5 s with Banjo out of the water / too far (2000), or near the floor and the surface at once.
// Random numbers in the game's order. Not modelled: the texts, the music.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const SWIM = new Set([0x2B, 0x2C, 0x2D, 0x2E, 0x30, 0x39, 0x4C]);   // player_isSwimming
const ANIMS = [[0, 0], [0x78, 2.0], [0x78, 1.0], [0x78, 0.4], [0x78, 0.4], [0x154, 1.1], [0x78, 0.4], [0x78, 1.0], [0x273, 0.53], [0x274, 1.09]];
const clampPitch = a => (a >= 180 && a < 330) ? 330 : (a < 180 && a > 30) ? 30 : a;   // func_802E10F0
class Snacker extends Subaddie {
  constructor(env, pos, rbb, hp) { super({ id: 0x68, pos, yaw: 0, anims: ANIMS, start: 1, radius: 100 }, env); this.f21 = true; this.u154 = 0x085E0000; this.name = 'snacker'; this.rbb = rbb; this.row = rbb ? 15 : 9; this.ctl = 0; this.opa = 0; this.gone = 0;
    this.pitch = 0; this.pitchIdeal = 0; this.inited = false; this.markerId = 0x14; this.collidable = false; this.health = [hp, hp, hp]; }
  outOfWater() { const p = this.env.feet || this.env.player; const d2 = F(F(F((p[0] - this.pos[0]) ** 2) + F((p[1] - this.pos[1]) ** 2)) + F((p[2] - this.pos[2]) ** 2));   // func_802E0DC0
    return 4000000.0 < d2 || (F(this.pos[1] - this.floorAt(this.pos)) < 70 && F(this.waterY(this.pos) - this.pos[1]) < 70); }
  fade() { this.collidable = false; if (this.ctl !== 2) this.ctl = 2; }                                    // func_802E0EC8
  wait() { if (this.u38_31 !== 0) this.u38_31--; else { this.speed = 0; this.setStateDir(3, 0, -1); } }    // __chsnacker_start_dialog
  onTouchPlayer() { if (this.state === 4 && this.facingYaw(80, this.yawToPlayer())) { this.speed = 2; this.setStateDir(5, 0, -1); this.anim.once = true; } }   // __chsnacker_ow (he bit Banjo)
  ow() { this.setStateDir(8, 0, 1); this.anim.once = true; }                                              // func_802E1010
  die() { this.collidable = false; this.setStateDir(9, 0, 1); this.anim.once = true; }
  steps() { const dt = this.env.dt;
    if (!this.inited) this.inited = true;
    const cs = this.env.snackerState | 0;
    if (this.outOfWater() || (cs !== 1 && cs !== 2)) { this.gone = Math.min(3.5, F(this.gone + dt)); if (this.gone === 3.5) this.fade(); } else this.gone = 0;
    switch (this.state) {
      case 1: if (this.maybePos(2, 0, 0.03, 1)) this.speed = 4; this.wait(); break;
      case 2: this.turn(3); this.turnPitch(3); this.move(this.row); if (this.atYaw()) this.randYaw(Math.trunc(this.yaw), 0x5A, 0x96); this.maybePos(1, 0, 0.0075, 1); this.wait(); break;
      case 3: { const [pi, y] = this.anglesToPlayer(); this.yawIdeal = y; this.pitchIdeal = clampPitch(pi); this.turn(4); this.turnPitch(3); if (this.atYaw()) { this.setStateDir(4, 0, 1); this.speed = 9; } break; }
      case 4: { const [pi, y] = this.anglesToPlayer(); this.yawIdeal = y; this.pitchIdeal = clampPitch(pi); this.turn(this.speed / 2); this.turnPitch(this.speed / 2); this.speed = F(Math.min(50.0, this.speed + dt)); this.move(this.row); break; }
      case 5: if (this.atAnim(0.99)) { this.speed = 4; this.randYaw(Math.trunc(this.yawIdeal), 0x87, 0xAF); this.u38_31 = 0x78; this.setStateDir(2, 0, 1); this.anim.once = false; } this.move(this.row); break;
      case 8: if (this.anim.stopped) { this.speed = 4; this.setStateDir(2, 0, 1); this.anim.once = false; } break;
      case 9: if (this.anim.stopped) { this.env.snackerDelay = 60; this.env.snackerHp = 0x63; this.fade(); } break; }
    if (this.ctl === 0) { this.opa = Math.min(0xFF, this.opa + 8); if (this.opa >= 0x81) this.collidable = true; if (this.opa === 0xFF) this.ctl = 1; }
    else if (this.ctl === 2) { this.opa = Math.max(0, this.opa - 8); if (this.opa < 0x80) this.collidable = false; if (this.opa === 0) { this.dead = true; this.env.snackerHp = this.health[2]; } } }
}
// the controller: lives in the actor list (first), holds the Snacker as its child
class SnackerCtl {
  constructor(env, map) { this.env = env; this.map = map; this.rbb = map === 0x31; this.children = []; this.timer = 0; this.name = 'snacker control'; this.roomIndex = -1; this.dead = false; this.collidable = false; this.anim = { id: 0, t: 0 }; this.pos = [0, -1e6, 0]; this.yaw = 0; this.state = 0; this.pending = false;
    env.snackerDelay = 1; env.snackerHp = 0x63; }
  get hidden() { return true; }
  ctlState() { const P = this.env.P, p = this.env.feet || this.env.player; if (!P || !SWIM.has(P.state)) return 0;
    if (!this.rbb) { const far = (x, z, d) => !(F(F((p[0] - x) ** 2) + F((p[2] - z) ** 2)) < d * d); return p[1] < 600 && far(2478, 4586, 1750) && far(-400.0, 2315, 2000) ? 2 : 0; }
    return Subaddie.prototype.volume.call({ env: this.env }, this.env.player, 0) ? 1 : 0; }
  update() { }
  preUpdate() { this.children = this.children.filter(c => !c.dead); const st = this.ctlState(); this.env.snackerState = st;   // snackerctl_update + chsnacker_setControlState
    if (!this.children.length) { this.timer = F(this.timer + this.env.dt); if (this.env.snackerDelay < this.timer && st !== 0) { this.pending = true; this.env.snackerDelay = 1; } } }
  post() { if (!this.pending) return; this.pending = false; const p = (this.env.feet || this.env.player).slice();   // chSnacker_spawn (spawn queue, after the actors)
    const a = F(this.rand.f2(0.0, 3.28)); const c = SIN ? SIN.c(a) : F(Math.cos(a)), s = SIN ? SIN.s(a) : F(Math.sin(a)); p[0] = F(p[0] + 1000.0 * c); p[2] = F(p[2] + 1000.0 * s);
    const W = this.env.world; const st = [p[0], F(p[1] + 1000), p[2]], en = [p[0], F(p[1] - 1000), p[2]]; if (!W || !W.mapLine || !W.mapLine(st, en, [0, 0, 0], 0xF800FF0F)) return; p[1] = F(en[1] - 60);
    const k = new Snacker(this.env, p, this.rbb, this.env.snackerHp); k.mdl = this.mdl || null; k.radius = this.rad || 100;
    if (this.blocked(k)) return; this.timer = 0; k.move(k.row); this.children.unshift(k); }
  blocked(k) { const W = this.env.world; if (!W) return false; const a = this.env.player.slice(); const n = [0, 0, 0];   // func_8032BC90 (movement row 0xC / 0x10)
    if (W.line && W.line(a, k.pos.slice(), n, 0x085E0000)) return true; return !!(W.sphere && W.sphere(k.pos, k.radius, n, 0x085E0000)); }
  get rand() { return this.env.rand; }
  save() { return { timer: this.timer, pending: this.pending, d: this.env.snackerDelay, hp: this.env.snackerHp, c: this.children.map(c => c.save()) }; }
  restore(s) { this.timer = s.timer; this.pending = s.pending; this.env.snackerDelay = s.d; this.env.snackerHp = s.hp; this.children = s.c.map(x => { const k = new Snacker(this.env, x.pos, this.rbb, 0x63); k.restore(x); return k; }); }
  snapSnacker() { const k = this.children.find(c => !c.dead); return k ? [+k.pos[0].toFixed(1), +k.pos[1].toFixed(1), +k.pos[2].toFixed(1), +k.yaw.toFixed(1), +(k.pitch || 0).toFixed(1), k.anim.id, +k.anim.t.toFixed(4), k.opa] : null; }
}
SnackerCtl.MODEL = 0x3B0; SnackerCtl.ANIMS = [0x78, 0x154, 0x273, 0x274];
if (typeof module !== 'undefined' && module.exports) module.exports = { Snacker, SnackerCtl }; else { root.Snacker = Snacker; root.SnackerCtl = SnackerCtl; }
})(typeof self !== 'undefined' ? self : this);
