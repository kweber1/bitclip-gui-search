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
// territories (setup volumes, func_80307258: not read yet, so they roam freely), bumping into each other (func_8032C9C0), hits and
// deaths (Banjo attacking them), the collision radius (taken from the model's size), sound effects (no effect on movement).
(function (root) {
const F = Math.fround;
const ST = { IDLE1: 1, IDLE2: 2, RANDOM_CHASE: 3, ALERT: 4, DIE: 5, TURN: 6, CHASE: 7, IDLE8: 8, INVULN: 9, EXIT_INVULN: 10 };
const TYPES = {   // actor id -> numbers from its _initialize (Humanoid_Baddies_Actor local unk0..unkB, yaw = alert count)
  0x006: { name: 'grublin', unk0: 1.5, unk4: 2.3, unk8: 5, unk9: 7, alert: 2, unkA: 9, unkB: 9, active: 2500 },
  0x367: { name: 'gruntling red', b: 2 }, 0x3BF: { name: 'gruntling blue', b: 1 }, 0x3C0: { name: 'gruntling black', b: 0 } };
for (const k of [0x367, 0x3BF, 0x3C0]) { const t = TYPES[k], b = t.b; Object.assign(t, { unk0: 5 - b, unk4: 8 - b * 2, unk8: 6 - b, unk9: 0xC - b * 2, unkA: 0x10 - b * 3, unkB: 8 - b, alert: 1, active: 2500 }); }
const TURN_DIV = [1000, 20, 10.5, 1];
let ACOSF = null; try { if (typeof require !== 'undefined') ACOSF = require('../bkcol.js').ml_acosf; } catch (e) { }
function yawTo(x1, z1, x2, z2) { const dx = F(x2 - x1), dz = F(z2 - z1); const h = F(Math.sqrt(F(F(dz * dz) + F(dx * dx)))); if (!h) return 0;   // func_8025715C via ml_acosf (degrees)
  const s = F(F(F(100 * dx) - 0) / F(F(Math.sqrt(10000)) * h)); const t = ACOSF ? ACOSF(s) : F(Math.asin(Math.max(-1, Math.min(1, s))) * 180 / Math.PI);   // the game's ml_acosf is a sine table (returns the arcsine)
  if (dx >= 0) return dz < 0 ? F(180 - t) : t; return dz < 0 ? F(t + 180) : F(360 - t); }
class Humanoid {
  // a = { id, pos, yaw, anims: [[asset, duration], ...] (ActorInfo animation list), start (state), radius }
  constructor(a, env) { const T = TYPES[a.id]; if (!T) throw new Error('not a humanoid baddie: 0x' + a.id.toString(16)); this.T = T; this.env = env; this.id = a.id;
    this.pos = a.pos.map(F); this.yaw = F(a.yaw); this.yawIdeal = F(a.yaw); this.state = a.start || ST.IDLE1; this.speed = 0; this.u38_31 = 0; this.u38_0 = false; this.u10_12 = 0; this.u170 = F(-10);
    this.lifetime = 0; this.timerG = 0; this.anims = a.anims; this.radius = F(a.radius || 60); this.init = false;
    this.anim = { id: 0, dur: 1, t: 0, once: false, stopped: false }; this.soundT = 0; this.setAnimForState(this.state, true); }
  setAnimForState(s, start) { const A = this.anims[s]; if (A && A[0]) { this.anim.id = A[0]; this.anim.dur = A[1]; this.anim.once = false; this.anim.stopped = false; if (start) this.anim.t = 0; } else { this.anim.stopped = true; } }
  setState(s) { this.state = s; this.setAnimForState(s, true); }                                      // subaddie_set_state (anctrl_start: timer 0)
  setStateDir(s, t) { this.state = s; this.setAnimForState(s, false); this.anim.t = F(t); this.soundT = F(t); }   // subaddie_set_state_with_direction
  maybe(s, chance) { if (this.env.rand.f() < chance) { this.setState(s); return true; } return false; }   // subaddie_maybe_set_state
  randYaw(base, min, max) { const f12 = F((this.env.rand.f() - 0.5) * (max - min) * 2); const ab = f12 >= 0 ? min : -min; let r = Math.trunc(ab + F(base + f12)); while (r < 0) r += 360; while (r >= 360) r -= 360; this.yawIdeal = F(r); }   // func_80328CEC
  turn(rate) { const a = this.yaw, b = this.yawIdeal; if (a === b) return; let d = F(b - a); if (d >= 180) d = F(d - 360); if (d < -180) d = F(d + 360); d = F(d / TURN_DIV[3]); const r = Math.trunc(rate); d = d > 0 ? Math.min(d, r) : Math.max(d, -r); let y = F(d + a); while (y < 0) y = F(y + 360); while (y >= 360) y = F(y - 360); this.yaw = y; }
  near(dist) { const p = this.env.player; const dx = this.pos[0] - p[0], dy = this.pos[1] - p[1], dz = this.pos[2] - p[2]; return F(F(F(dx * dx) + F(dy * dy)) + F(dz * dz)) < dist * dist; }   // subaddie_playerIsWithinSphere
  nearActive(dist) { return this.env.playerActive !== false && this.near(dist); }
  yawToPlayer() { const p = this.env.player; return Math.trunc(yawTo(this.pos[0], this.pos[2], p[0], p[2])); }
  facingYaw(r, y) { const v = Math.trunc(this.yaw - y); return -r <= v && v <= r; }   // func_803294F0
  facing(r) { const v = Math.trunc(this.yaw - this.yawIdeal); return -r <= v && v <= r; }
  atAnim(x) { const f2 = this.anim.t, s = this.soundT; if (f2 === s) return false; return s < f2 ? (s <= x && x < f2) : (s <= x || x < f2); }   // actor_animationIsAt (forwards)
  newSpeed() { this.speed = F(this.env.rand.f2(this.T.unk0, this.T.unk4)); }   // func_802DAE10
  turnAround() { this.setState(ST.IDLE2); this.newSpeed(); this.randYaw(this.yawIdeal, Math.trunc(this.yaw + 160) % 360, Math.trunc(this.yaw + 200) % 360); this.u38_31 = 90; }   // func_802DAE40
  // movement (func_8032CA80(this, 0x11)): forward, fall onto the floor, (actors), walls, (territory). Returns the step flags.
  move() { const old = this.pos.slice(); let flags = 0; const W = this.env.world;
    { const a = F((this.yaw - 90) * Math.PI / 180); const c = Math.cos(a), s = Math.sin(a); this.pos[0] = F(this.pos[0] + F(this.speed * c)); this.pos[2] = F(this.pos[2] - F(this.speed * s)); }   // func_8032C404 (ml_vec3f_yaw_rotate_copy)
    if (W) { const h = F(this.radius / 3); const s = [this.pos[0], F(this.pos[1] + h), this.pos[2]], e = [this.pos[0], F(this.pos[1] + this.u170), this.pos[2]], n = [0, 0, 0];   // func_8032C4AC
      const dt = this.env.dt; this.u170 = (-h < F(dt * F(this.u170 * 40))) ? F(dt * F(this.u170 * 40)) : F(-h);
      const t = W.mapLine ? W.mapLine(s, e, n, 0x5E0000) : null; if (t) { this.u170 = F(-10); this.pos[0] = e[0]; this.pos[1] = e[1]; this.pos[2] = e[2]; } else this.pos[1] = F(Math.max(-100000, this.pos[1] + this.u170)); }
    if (W && W.moving_sphere) { const r = this.radius, p1 = [old[0], F(old[1] + r), old[2]], p2 = [this.pos[0], F(this.pos[1] + r), this.pos[2]], n = [0, 0, 0];   // walls (simplified func_8032BD88)
      const t = W.moving_sphere(p1, p2, r, n, 3, 0x5E0000); if (t && Math.abs(n[1]) < 0.7) { this.pos[0] = p2[0]; this.pos[2] = p2[2]; flags |= 8; } }
    return flags; }
  // func_802DAFBC: move, and turn away from what it ran into
  stepMove() { let t = this.anim.t + 0.0333; if (t >= 1) t -= 1; const f = this.move(); if (this.u38_31 === 0 && this.u38_0) this.u38_0 = false; if (f === 0 || this.u38_0) return false;
    if (f & 4) { /* another baddie: not simulated */ }
    else if (f & 8) { this.newSpeed(); this.u38_31 = 90; this.setStateDir(ST.IDLE2, F(t)); this.randYaw(this.yawIdeal, 0xB3, 0xB4); this.u38_0 = true; }
    else { this.newSpeed(); this.u38_31 = 90; this.setStateDir(ST.IDLE8, F(t)); this.randYaw(this.yawIdeal, 120, 180); }
    return true; }
  steps() { if (this.env.lookAt) return; const g = this.env.globalTimer; if (this.u38_31) this.u38_31--;   // humanoidBaddie_update
    switch (this.state) {
      case ST.IDLE1: if (this.maybe(ST.IDLE2, 0.58)) { this.randYaw(Math.trunc(this.yaw), 0xA, 0x2D); this.newSpeed(); } break;
      case ST.IDLE8: this.turn(6); if (this.facing(3)) { let t = this.anim.t + 0.0333; if (t >= 1) t -= 1; this.setStateDir(ST.IDLE2, F(t)); this.yawIdeal = this.yaw; this.newSpeed(); } break;
      case ST.IDLE2: this.turn(2);
        if (this.u38_31 === 0) { if (!(g & 0xF)) this.randYaw(Math.trunc(this.yawIdeal), 0xA, 0x14); if (!(g & 7)) this.maybe(ST.IDLE1, 0.02);
          if (!(g & 0xF) /* && func_80329078: territory ahead (all open here) */) { if (this.maybe(ST.RANDOM_CHASE, 0.13)) this.speed = F(this.env.rand.f2(this.T.unk8, this.T.unk9)); }
          if (this.nearActive(900)) this.setState(ST.TURN); }
        this.stepMove(); break;
      case ST.TURN: if (!this.nearActive(900)) this.setState(ST.IDLE1); this.yawIdeal = F(this.yawToPlayer()); this.turn(4); if (this.facing(3)) { this.u10_12 = this.T.alert; this.setState(ST.ALERT); } break;
      case ST.RANDOM_CHASE: this.turn(3); if (!(g & 0xF) && this.maybe(ST.IDLE2, 0.08)) this.newSpeed(); if (this.nearActive(900)) this.setState(ST.TURN); this.stepMove(); break;
      case ST.ALERT: if (this.u10_12 < this.T.alert) this.anim.dur = F(this.anims[4][1] - (this.T.alert - this.u10_12) * 0.1);
        this.yawIdeal = F(this.yawToPlayer()); if (!this.facing(0x21)) this.setState(ST.TURN); if (!this.nearActive(900)) this.setState(ST.IDLE1);
        if (this.atAnim(0.5) && this.u10_12) this.u10_12--;
        if (this.u10_12 === 0 || (this.u10_12 < this.T.alert && this.nearActive(0xFA))) { this.setState(ST.CHASE); this.speed = F(this.T.unkA); this.u38_31 = 0; }
        break;   // (func_80329078 territory ahead: always open here)
      case ST.CHASE: if (this.u38_31 === 0 && (g & 0xF) === 9) this.yawIdeal = F(this.yawToPlayer()); this.turn(this.T.unkB); this.stepMove(); break;
      case ST.INVULN: if (this.lifetime > 0) { this.lifetime = F(this.lifetime - this.env.dt); break; } this.setStateDir(ST.EXIT_INVULN, 0); this.anim.once = true; break;
      case ST.EXIT_INVULN: if (this.anim.stopped) { this.setStateDir(ST.IDLE2, 0); this.anim.once = false; } break; } }
  // one game update for this actor (func_803268B4): AI if Banjo is within its activity range, then its animation timer
  update() { if (this.T.active && !this.near(this.T.active)) { this.animStep(); return; } this.steps(); this.soundT = this.anim.t; this.animStep(); }
  animStep() { const a = this.anim; if (a.stopped || !(a.dur > 0)) return; a.t = F(a.t + F(this.env.dt / a.dur)); if (a.t >= 1) { if (a.once) { a.t = F(0.99999); a.stopped = true; } else while (a.t >= 1) a.t = F(a.t - 1); } }
  save() { return { pos: this.pos.slice(), yaw: this.yaw, yawIdeal: this.yawIdeal, state: this.state, speed: this.speed, u38_31: this.u38_31, u38_0: this.u38_0, u10_12: this.u10_12, u170: this.u170, lifetime: this.lifetime, anim: Object.assign({}, this.anim), soundT: this.soundT }; }
  restore(s) { Object.assign(this, s, { pos: s.pos.slice(), anim: Object.assign({}, s.anim) }); }
}
Humanoid.TYPES = TYPES; Humanoid.ST = ST; Humanoid.yawTo = yawTo;
if (typeof module !== 'undefined' && module.exports) module.exports = { Humanoid }; else root.Humanoid = Humanoid;
})(typeof self !== 'undefined' ? self : this);
