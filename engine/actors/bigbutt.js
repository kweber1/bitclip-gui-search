// bigbutt.js -- Claude 2026-11-30: Bigbutt (the bull, actor 0x4) and the small bull (0xE); port of src/core2/ch/bigbutt.c chbull_update.
// Eats (the animation swings back and forth, func_8032863C), wanders, sometimes trots; sees Banjo within 1200 -> turns to him, snorts
// three times (fewer when he is within 300), charges (speed 13, +0.15 per update, at most 30), and within 320 slides at him (+5.7) and
// slows down; touching Banjo while sliding fast and facing him = the attack (state 5). Hit once: ow (state 0xC); hit twice by a barge
// etc. (collision table): knocked down (0xD, 0xE for 4 s, then gets up). Random numbers are drawn in the game's order, including the
// sound pitches (crunch, moo, snort, slide) and the draw-time dust (chbull_draw, from the draw pass when drawn: drawFx).
// Not modelled: the dust particles' own random numbers, Banjo under water.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const FXM = typeof require !== 'undefined' ? require('../bkfx.js') : root.BKFX;
class Bigbutt extends Subaddie {
  constructor(a, env) { super(a, env); this.active = 3200; this.name = a.id === 0xE ? 'small bull' : 'bigbutt'; this.inited = false; }
  newSpeed() { this.speed = F(this.rand.f2(3.5, 4.9)); }                                                                  // func_802C5E80
  notice() { if (this.u38_31) { this.u38_31--; return; } if (this.nearActive(1200) && this.playerInTerr()) this.setState(8); }                 // func_802C5EB8
  lose() { if (!this.nearActive(1200) || !this.playerInTerr()) this.setStateDir(1, 0.16, 1); }                                                    // func_802C5F44
  turnAway() { this.setState(2); this.newSpeed(); this.randYaw(this.yawIdeal, 135, 175); this.u38_31 = 150; }           // func_802C5F94
  moo() { if (this.atAnim(0.4) && this.rand.f() < 0.14) this.rand.f2(0.9, 1.1); }                                         // func_802C5FF8
  blocked() { return this.move(0) !== 0; }                                                                                 // !func_80329030
  onTouchPlayer() { if (this.state === 4 && this.speed >= 5 && this.facingYaw(80, this.yawToPlayer())) { this.anim.once = true; this.setState(5); } }   // func_802C60AC
  ow() { this.setStateFwd(0xC); this.rand.f2(1.28, 1.37); }                                                               // func_802C6150
  die() { if (this.state !== 0xD && this.state !== 0xE && this.state !== 0xF) this.setStateFwd(0xD); }                  // chbigbutt_die: knocked down
  get hurtsPlayer() { return this.state !== 0xD && this.state !== 0xE && this.state !== 0xF; }
  // chbull_draw, run by the draw pass (engine/bkview.js) right after it is drawn: dust puffs (common particle 7, engine/bkfx.js) from its
  // model points as drawn: alert (state 6) at 0.65 from point 9; sliding (4) every other update from points 0xB, 0xA (or 8, 9 when the
  // camera sees its other side); eating (1) at 0.85 when the global timer & 0xE is 8, a 60 % roll, two puffs from point 5 towards 6 and 7
  drawFx(V) { const M = this.env.fx; if (!M) return; const BK = this.env.BK; const y = F(F(this.yaw) * (3.141592654 / 180.0)); const c = BK.lib_cosf(y), s = BK.lib_sinf(y);
    const sp34 = [F(F(-15.0 * s) + F(0.0 * c)), F(4.0), F(F(-15.0 * c) - F(0.0 * s))];   // ml_vec3f_yaw_rotate_copy((0, 4, -15), yaw)
    const ref = i => { const q = this.refPoint ? this.refPoint(i) : null; return q ? q.map(F) : this.pos.map(F); };
    const gt = this.env.drawGT != null ? this.env.drawGT : this.env.globalTimer;
    if (this.state === 6) { if (this.atAnim(0.65)) FXM.dust(M, ref(9), sp34, 60, 50); }
    else if (this.state === 4) { if ((gt & 1) === 1) { let v = Math.trunc(F(F(V.rot[1]) - F(this.yaw))); while (v < 0) v += 360; while (v >= 360) v -= 360;   // ml_isViewportYawWithOffsetNormalized
        const pts = v < 180 ? [0xB, 0xA] : [8, 9]; for (const i of pts) FXM.dust(M, ref(i), sp34, 170, 50); } }
    else if (this.state === 1) { if (this.atAnim(0.85) && (gt & 0xE) === 8 && this.rand.f() < 0.6) { const a = ref(5), b = ref(6), d = ref(7);
        const v1 = [0, 1, 2].map(k => F((b[k] - a[k]) * 0.2)), v2 = [0, 1, 2].map(k => F((d[k] - a[k]) * 0.2)); FXM.dust(M, a, v1, 200, 50); FXM.dust(M, a, v2, 200, 50); } } }
  steps() { if (!this.inited) { this.inited = true; return; } const g = this.env.globalTimer; const A = this.anim;
    switch (this.state) {
      case 1: { this.u10_12 = 3; const sp = this.pingPong(0.16, 0.55);
        if (this.atAnim(0.157) || this.atAnim(0.289) || this.atAnim(0.4) || this.atAnim(0.536)) this.rand.f2(0.93, 1.07);   // crunch
        if (sp === 2) this.restartMaybe(0.55, 1, 0.35);
        this.moo();
        if (this.pingPong(0.65, 0.99) >= 2 && !this.restartMaybe(0, -1, 0.45) && this.maybePos(2, 0, 0.58, -1)) { this.randYaw(Math.trunc(this.yaw), 10, 45); this.newSpeed(); }
        this.notice(); break; }
      case 2: this.moo(); this.turn(2); if (this.blocked() && this.facing(3)) this.randYaw(Math.trunc(this.yaw), 90, 150);
        if (!(g & 0xF)) this.randYaw(Math.trunc(this.yawIdeal), 10, 20);
        if (!(g & 7)) this.maybePos(1, 0.16, 0.02, 1);
        if (!(g & 0xF) && this.terrAhead(Math.trunc(this.yawIdeal), 150) && this.maybe(3, 0.13)) this.speed = F(this.rand.f2(7.1, 8.4));
        this.notice(); break;
      case 8: this.lose(); this.yawIdeal = F(this.yawToPlayer()); this.turn(4); if (this.facing(3)) this.setState(6); break;
      case 3: this.turn(3); if (this.blocked() && this.facing(3)) { this.randYaw(Math.trunc(this.yaw), 120, 180); this.setState(2); this.newSpeed(); }
        if (!(g & 0xF) && this.maybe(2, 0.08)) this.newSpeed();
        this.notice(); break;
      case 6: A.dur = F(this.anims[6][1] - (3 - this.u10_12) * 0.1085); this.yawIdeal = F(this.yawToPlayer());
        if (!this.facing(0x21)) this.setState(8);
        this.lose();
        if (this.atAnim(0.35)) { this.rand.f(); this.u10_12--; }   // snort, pitch randf()/10 + 1
        if (!this.terrAhead(Math.trunc(this.yaw), 20)) this.turnAway();
        if (this.u10_12 === 0 || (this.u10_12 < 3 && this.nearActive(300))) { this.setState(9); this.speed = F(13); }
        break;
      case 9: this.speed = F(this.speed + 0.15); if (30 < this.speed) this.speed = F(30);
        this.yawIdeal = F(this.yawToPlayer()); this.turn(9); if (this.blocked()) this.turnAway();
        if (this.nearActive(320)) { if (this.terrAhead(Math.trunc(this.yawIdeal), 200)) { A.once = true; this.setState(4); this.speed = F(this.speed + 5.7); this.rand.f(); } else this.turnAway(); }   // slide sound volume randf()*0.1 - 0.05 + 1
        break;
      case 4: if (A.t < 0.99) { this.yawIdeal = F(this.yawToPlayer()); this.turn(1); } this.move(0);
        if (0.99 <= A.t) { this.speed = F(Math.max(0, this.speed - (this.nearActive(250) ? 0.8 : 1.2))); if (this.speed === 0) { A.once = false; this.setStateDir(1, 0.65, 1); } }
        break;
      case 5: { A.once = true; const t = A.t; A.dur = F(this.anims[5][1] + (0.65 < t ? (t - 0.65) * 16 : 0)); if (this.atAnim(0.95)) { A.once = false; this.turnAway(); } break; }
      case 0xC: A.once = true; if (this.atAnim(0.95)) { this.setStateDir(1, 0.65, 1); A.once = false; } break;
      case 0xD: A.once = true; if (this.atAnim(0.95)) { this.setStateDir(0xE, 0.99, 1); this.lifetime = F(4); } break;
      case 0xE: A.once = true; this.lifetime = F(this.lifetime - this.env.dt); if (this.lifetime <= 0) { if (this.health) this.health[2] = 0x63; this.setStateFwd(0xF); } break;
      case 0xF: A.once = true; if (this.atAnim(0.95)) { this.setStateDir(1, 0.65, 1); A.once = false; } break; }
    this.markerId = this.state === 0xE ? 0x29E : (this.id === 0xE ? 9 : 3); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Bigbutt }; else root.Bigbutt = Bigbutt;
})(typeof self !== 'undefined' ? self : this);
