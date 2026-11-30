// humanoid.js -- Claude 2026-11-30: the game's "humanoid baddie" AI: Grublin (Mumbo's Mountain), Gruntlings (red / blue / black, Gruntilda's
// Lair), and the others that use humanoidBaddie_update. Ported from the decompilation:
//   src/core2/code_53C10.c  humanoidBaddie_update and helpers (wander, turn toward Banjo, alert, chase, bump)
//   src/MM/ch/grublin.c, src/lair/ch/gruntling.c   per-type numbers (speeds, alert counts, turn rates)
//   src/core2/code_9E370.c  subaddie_* helpers, actor update loop order (last spawned first; AI only when Banjo is within ActorInfo.unk18)
//   src/core2/code_A4D00.c  movement step table D_8036E5D0 row 0x11: forward by speed along yaw, fall onto the map's floor
// Exact: the states and their order, every random draw (randf / randf2 through the game's generator, in the game's order), turning
// (func_80328DCC), timers (unk38_31, globalTimer masks), animation timers and "animation is at" tests, distances (900 to notice
// Banjo, 250 to charge), forward step, the floor fall (map collision only, filter 0x5E0000).
// Simplified (not exact yet): wall contact (func_8032BD88 slides a sphere through three passes; here one moving-sphere test),
// bumping into each other (func_8032C9C0). Hits and deaths: engine/actors/collide.js. Sound effects have no effect on movement.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const ST = { IDLE1: 1, IDLE2: 2, RANDOM_CHASE: 3, ALERT: 4, DIE: 5, TURN: 6, CHASE: 7, IDLE8: 8, INVULN: 9, EXIT_INVULN: 10 };
const TYPES = {   // actor id -> numbers from its _initialize (Humanoid_Baddies_Actor local unk0..unkB, yaw = alert count)
  0x006: { name: 'grublin', unk0: 1.5, unk4: 2.3, unk8: 5, unk9: 7, alert: 2, unkA: 9, unkB: 9, active: 2500 },
  0x350: { name: 'seaman grublin', unk0: 4, unk4: 8, unk8: 6, unk9: 0xA, unkA: 0xE, unkB: 9, alert: 1, active: 2500, owTurns: true },   // seamangrublin.c (Rusty Bucket Bay)
  0x375: { name: 'grublin hood', unk0: 5, unk4: 8, unk8: 6, unk9: 0xC, unkA: 0x10, unkB: 8, alert: 1, active: 2500, owTurns: true },      // grublinhood.c (Click Clock Wood)
  0x34E: { name: 'limbo', unk0: 3, unk4: 6, unk8: 4, unk9: 8, unkA: 0xA, unkB: 7, alert: 1, active: 2500, invuln: true },                   // skeleton.c (Mad Monster Mansion): falls apart when hit, 3-6 s
  0x34F: { name: 'mum-mum', unk0: 2, unk4: 4, unk8: 3, unk9: 6, unkA: 8, unkB: 4, alert: 0, active: 2500, invuln: true, invulnSolid: true },  // mummum.c (Gobi's Valley): curls into a ball (still solid, MARKER_298)
  0x367: { name: 'gruntling red', b: 2 }, 0x3BF: { name: 'gruntling blue', b: 1 }, 0x3C0: { name: 'gruntling black', b: 0 } };
for (const k of [0x367, 0x3BF, 0x3C0]) { const t = TYPES[k], b = t.b; Object.assign(t, { owTurns: true, unk0: 5 - b, unk4: 8 - b * 2, unk8: 6 - b, unk9: 0xC - b * 2, unkA: 0x10 - b * 3, unkB: 8 - b, alert: 1, active: 2500 }); }
class Humanoid extends Subaddie {
  // a = { id, pos, yaw, anims: [[asset, duration], ...] (ActorInfo animation list), start (state), radius }
  constructor(a, env) { super(a, env); const T = TYPES[a.id]; if (!T) throw new Error('not a humanoid baddie: 0x' + a.id.toString(16)); this.T = T; this.active = T.active; }
  newSpeed() { this.speed = F(this.rand.f2(this.T.unk0, this.T.unk4)); }   // func_802DAE10
  turnAround() { this.setState(ST.IDLE2); this.newSpeed(); this.randYaw(this.yawIdeal, Math.trunc(this.yaw + 160) % 360, Math.trunc(this.yaw + 200) % 360); this.u38_31 = 90; }   // func_802DAE40
  onTouchPlayer() { if (this.state === ST.CHASE && this.speed >= 3 && this.facingYaw(80, this.yawToPlayer())) this.turnAround(); }   // func_802DB440
  get hurtsPlayer() { return this.state !== ST.DIE && this.state !== ST.INVULN; }
  ow() { if (this.T.invuln) { this.setStateDir(ST.INVULN, 0, 1); this.anim.once = true; this.collidable = !!this.T.invulnSolid; this.lifetime = F(this.rand.f2(3, 6)); return; }   // humanoidBaddie_enterInvulnerableState
    if (this.T.owTurns) this.turnAround(); }
  get markerId() { return this.id === 0x34F ? (this.state === ST.INVULN ? 0x298 : 0x219) : this._mk; } set markerId(v) { this._mk = v; }   // chMumMum_update                                                    // humanoidBaddie_ow (Gruntlings; Grublins have none)
  die() { this.setStateDir(ST.DIE, 0); this.anim.once = true; this.collidable = false; }             // chGrublin_die / chGruntling_die
  // func_802DAFBC: move, and turn away from what it ran into
  stepMove() { let t = this.anim.t + 0.0333; if (t >= 1) t -= 1; const f = this.move(0x11); if (this.u38_31 === 0 && this.u38_0) this.u38_0 = false; if (f === 0 || this.u38_0) return false;
    if (f & 4) { const q = this.env.bumpProp || this.pos; const sp34 = Subaddie.yawTo(q[0], q[2], this.pos[0], this.pos[2]);   // ran into another of its kind
      if (this.env.globalTimer - (this.lgt | 0) === 0x1E && F(sp34 - this.yawIdeal) < 15 && F(sp34 - this.yawIdeal) > -15) { const p = this.ahead(this.yaw, this.speed); this.pos[0] = p[0]; this.pos[2] = p[2]; }   // func_802DAF2C
      else this.randYaw(Math.trunc(sp34), 0, 0xF);
      this.u38_31 = 0x1E; this.u38_0 = true; this.lgt = this.env.globalTimer; }
    else if (f & 8) { this.newSpeed(); this.u38_31 = 90; this.setStateDir(ST.IDLE2, F(t)); this.randYaw(this.yawIdeal, 0xB3, 0xB4); this.u38_0 = true; }
    else { this.newSpeed(); this.u38_31 = 90; this.setStateDir(ST.IDLE8, F(t)); this.randYaw(this.yawIdeal, 120, 180); }
    return true; }
  steps() { if (this.env.lookAt) return; const g = this.env.globalTimer; if (this.u38_31) this.u38_31--;   // humanoidBaddie_update
    switch (this.state) {
      case ST.IDLE1: if (this.maybe(ST.IDLE2, 0.58)) { this.randYaw(Math.trunc(this.yaw), 0xA, 0x2D); this.newSpeed(); } break;
      case ST.IDLE8: this.turn(6); if (this.facing(3)) { let t = this.anim.t + 0.0333; if (t >= 1) t -= 1; this.setStateDir(ST.IDLE2, F(t)); this.yawIdeal = this.yaw; this.newSpeed(); } break;
      case ST.IDLE2: this.turn(2);
        if (this.u38_31 === 0) { if (!(g & 0xF)) this.randYaw(Math.trunc(this.yawIdeal), 0xA, 0x14); if (!(g & 7)) this.maybe(ST.IDLE1, 0.02);
          if (!(g & 0xF) && this.terrAhead(Math.trunc(this.yawIdeal), 0x96)) { if (this.maybe(ST.RANDOM_CHASE, 0.13)) this.speed = F(this.rand.f2(this.T.unk8, this.T.unk9)); }
          if (this.nearActive(900) && this.playerInTerr()) this.setState(ST.TURN); }
        this.stepMove(); break;
      case ST.TURN: if (!this.nearActive(900) || !this.playerInTerr()) this.setState(ST.IDLE1); this.yawIdeal = F(this.yawToPlayer()); this.turn(4); if (this.facing(3)) { this.u10_12 = this.T.alert; this.setState(ST.ALERT); } break;
      case ST.RANDOM_CHASE: this.turn(3); if (!(g & 0xF) && this.maybe(ST.IDLE2, 0.08)) this.newSpeed(); if (this.nearActive(900) && this.playerInTerr()) this.setState(ST.TURN); this.stepMove(); break;
      case ST.ALERT: if (this.u10_12 < this.T.alert) this.anim.dur = F(this.anims[4][1] - (this.T.alert - this.u10_12) * 0.1);
        this.yawIdeal = F(this.yawToPlayer()); if (!this.facing(0x21)) this.setState(ST.TURN); if (!this.nearActive(900) || !this.playerInTerr()) this.setState(ST.IDLE1);
        if (this.atAnim(0.5) && this.u10_12) this.u10_12--;
        if (this.u10_12 === 0 || (this.u10_12 < this.T.alert && this.nearActive(0xFA))) { this.setState(ST.CHASE); this.speed = F(this.T.unkA); this.u38_31 = 0; }
        if (!this.terrAhead(Math.trunc(this.yaw), 0x14)) this.turnAround();
        break;
      case ST.CHASE: if (this.u38_31 === 0 && (g & 0xF) === 9) this.yawIdeal = F(this.yawToPlayer()); this.turn(this.T.unkB); this.stepMove(); break;
      case ST.DIE: if (this.anim.stopped) this.dead = true; break;   // func_80326310: removed when the animation ends
      case ST.INVULN: if (this.lifetime > 0) { this.lifetime = F(this.lifetime - this.env.dt); break; } this.setStateDir(ST.EXIT_INVULN, 0); this.anim.once = true; break;
      case ST.EXIT_INVULN: if (this.anim.stopped) { this.setStateDir(ST.IDLE2, 0, 1); this.anim.once = false; this.collidable = true; } break; } }
}
Humanoid.TYPES = TYPES; Humanoid.ST = ST;
if (typeof module !== 'undefined' && module.exports) module.exports = { Humanoid }; else root.Humanoid = Humanoid;
})(typeof self !== 'undefined' ? self : this);
