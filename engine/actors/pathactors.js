// pathactors.js -- Claude 2026-11-30: actors that move along one of the room's paths (engine/spline.js) with their own code around it.
//   Gloop (0xE6, src/core2/ch/gloop.c): swims his path (looped animation), blows a bubble while the path keeps him waiting (animation once).
//     The bubbles (0xE7) are not spawned here.
//   Magic carpet (0x123, src/GV/magiccarpet2.c) and leaf boat (0xF1, src/BGS/ch/leafboat.c): ride their path; where a key node makes them
//     wait they blink out (45 / 15 updates: the alpha pattern 0 0 0 1 1 1), stay away (not solid, not drawn) for the wait, blink back and
//     go on. Solid (their model's collision moves with them) while shown. The leaf boat bobs (10 x sin, its own speed randf2(80, 100)).
//     Not modelled: carrying Banjo along (a platform moving under him), the leaf boat's dip when he stands on it, the carpet's sparkles.
//   Rubee's egg pot (0x11D, src/GV/ch/eggpot.c): goes round its path at 100 (+ 40 per egg in it; none here), not solid.
(function (root) {
const F = Math.fround;
const { PathMover } = typeof require !== 'undefined' ? require('./pathmover.js') : root; const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Gloop extends PathMover {
  constructor(a, env) { super(a, env); this.name = 'gloop'; this.collidable = false; this.vinit = false; }
  update() { if (this.dead) return; if (!this.vinit) this.vinit = true; this.stepPath();
    if (this.state === 2) { this.anim.once = false; if (this.wait !== 0) { this.setState(4); this.anim.once = true; } }
    else if (this.state === 4) { this.anim.once = true; if (this.wait === 0) { this.setState(2); this.anim.once = false; }
      if (this.atAnim(0.6)) { const P = this.env.feet || this.env.player; if (P && Math.hypot(P[0] - this.pos[0], P[1] - this.pos[1], P[2] - this.pos[2]) < 1900) this.env.unsupported = (this.env.unsupported || 0) + 1;   // the bubble it blows (a new actor) is not simulated
        this.rand.f(); } }   // chgloop_update: the bubble sound's random pitch
    this.soundT = this.anim.t; this.animStep(); }   // sound_timer = the animation's timer before anctrl_update (code_9E370.c actor loop)
}
const BLINK = [0, 0, 0, 1, 1, 1];   // D_80390FF4 / D_80390DA0
class BlinkPlatform extends PathMover {
  constructor(a, env) { super(a, env); this.leaf = a.id === 0xF1; this.name = this.leaf ? 'leaf boat' : 'magic carpet'; this.N = this.leaf ? 15 : 45; this.collidable = false; this.cnt = 0; this.alpha = 255; this.shown = 1; this.solid = true; this.vinit = false; this.state = 1; if (!this.leaf) this.pitch = 0;
    this.L = { u0: [0, 0, 0], uC: [0, 0, 0], u18: [0, 0, 0], u24: [0, 0, 0], u30: [0, 0, 0], u3C: [0, 0, 0], u48: [0, 0, 0], u54: this.pos.slice(), u60: [0, this.yaw, 0], u6C: 90 }; this.life = 0; this.u10_12 = 0; this.w = [0, 0, 0]; }
  go(n) { if (this.leaf) this.state = n; else this.setStateDir(n, 0.02, 1); }   // subaddie_set_state / subaddie_set_state_with_direction(n, 0.02, forwards)
  update() { if (this.dead) return; const env = this.env, L = this.L;
    if (!this.vinit) { this.vinit = true; if (this.leaf) { L.u6C = F(this.rand.f2(80, 100)); for (const k of ['u0', 'uC', 'u18', 'u24', 'u30', 'u3C', 'u48']) L[k] = [0, 0, 0]; L.u54 = this.pos.slice(); L.u60 = [this.pitch || 0, this.yaw, this.roll || 0]; this.life = 0; this.cnt = 0; this.u10_12 = 0; } else this.cnt = 0; }
    if (this.leaf) { this.pos = L.u54.slice(); this.pitch = L.u60[0]; this.yaw = L.u60[1]; this.roll = L.u60[2]; }
    if (this.state === 1) { this.stepPath(); this.solid = true; this.shown = 1; this.alpha = 255; if (this.wait !== 0) { this.go(2); if (!this.leaf) this.anim.stopped = true; } }
    else if (this.state === 2) { if (this.leaf) this.stepPath(); this.solid = true; this.shown = 1; if (this.N <= this.cnt) { this.go(3); this.cnt = 0; } else { this.alpha = (this.alpha + (BLINK[Math.trunc(this.cnt) % 6] ? 0x55 : -0x55)) & 0xFF; this.cnt = F(this.cnt + 1); } }
    else if (this.state === 3) { this.stepPath(); this.solid = false; this.shown = 0; this.alpha = 0; if (this.wait === 0) this.go(4); }
    else if (this.state === 4) { this.solid = true; this.shown = 1; if (this.N <= this.cnt) { this.go(1); if (!this.leaf) { this.anim.stopped = false; this.anim.once = false; } this.cnt = 0; } else { this.alpha = (this.alpha + (BLINK[5 - (Math.trunc(this.cnt) % 6)] ? 0x55 : -0x55)) & 0xFF; this.cnt = F(this.cnt + 1); } }
    if (this.leaf) { L.u54 = this.pos.slice(); L.u60 = [this.pitch || 0, this.yaw, this.roll || 0]; this.life = F(this.life + env.dt);   // the bob and sway (chLeafBoat_update; Banjo standing on it is not modelled)
      L.uC = [0, 0, 0]; if (!this.u10_12) { if (L.u24[1] > 5.0) L.u30[1] = 0; } else L.u30[1] = F(10); this.u10_12 = 0;
      const a = ((this.life * L.u6C) / 180.0) * 3.141592654; L.u18[1] = F(10 * F(Math.sin(a))); this.w = [F(4.5 * F(Math.cos(a))), F(2 * F(Math.sin(a))), this.w[2]];
      for (let k = 0; k < 3; k++) this.pos[k] = F(this.pos[k] + F(F(F(L.u3C[k] + L.u24[k]) + L.u18[k])));
      L.u0[2] = F(L.u0[2] + F((L.uC[2] - L.u0[2]) * 0.075)); L.u0[0] = F(L.u0[0] + F((L.uC[0] - L.u0[0]) * 0.075)); L.u24[1] = F(L.u24[1] + F((L.u30[1] - L.u24[1]) * 0.2));
      const r = [F(F(L.u48[0] + this.w[0]) + L.u0[0]), F(F(L.u48[1] + this.w[1]) + L.u0[1]), F(F(L.u48[2] + this.w[2]) + L.u0[2])]; this.pitch = F(this.pitch + r[0]); this.yaw = F(this.yaw + r[1]); this.roll = F((this.roll || 0) + r[2]); }
    else { this.pitch = 0; if (this.shadow) { const y = this.floorAt(this.pos); this.shadow.pos = [this.pos[0], F(y + 60.0), this.pos[2]]; this.shadow.yaw = this.yaw; } }   // the shadow under the carpet (magiccarpet2.c: mapModel_getFloorY + 60; its random retries when the line misses)
    this.hidden = this.leaf ? !(this.shown && this.alpha > 0x80) : !this.shown; this.placeProp(); this.animStep(); }
  fromGame(g) { PathMover.prototype.fromGame.call(this, g); this.vinit = !!g.volatileInit || !!g.initialized; this.cnt = F(g.vel[0]); if (g.alpha != null) this.alpha = g.alpha; this.roll = F(g.roll || 0);
    if (this.leaf) { const b = Buffer.from(g.local, 'hex'); const v = o => [F(b.readFloatBE(o)), F(b.readFloatBE(o + 4)), F(b.readFloatBE(o + 8))]; const L = this.L;
      L.u0 = v(0); L.uC = v(0xC); L.u18 = v(0x18); L.u24 = v(0x24); L.u30 = v(0x30); L.u3C = v(0x3C); L.u48 = v(0x48); L.u54 = v(0x54); L.u60 = v(0x60); L.u6C = F(b.readFloatBE(0x6C)); this.life = F(g.lifetime); this.u10_12 = g.u10_12 | 0; this.w = [F(g.home[0]), F(g.home[1]), F(g.home[2])]; this.vinit = !!g.initialized; }
    this.shown = this.state === 3 ? 0 : 1; }
}
BlinkPlatform.MOVING_SOLID = true;
// the magic carpet's shadow (src/GV/magiccarpetshadow.c, actor 0x122): the carpet places it; it is an actor of its own in the actor array
// (its marker changes cube in its own turn of the update loop: engine/actors/mapactors.js moveCube)
class CarpetShadow extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'carpet shadow'; this.collidable = false; }
  update() { }
}
Object.defineProperty(CarpetShadow.prototype, 'hurtsPlayer', { get() { return false; } });
// Banjo's shadow (src/core2/code_43800.c, actor 0x17): its update puts it at Banjo (as the actors see him) moved 180 toward the camera
// of the last draw; its marker changes cube from there (the draw then moves the model under Banjo, which the marker does not follow)
class PlayerShadow extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'banjo shadow'; this.collidable = false; }
  update() { const p = this.env.pBefore, v = this.env.viewBefore; if (!p) return; const q = p.map(F); if (!v) { this.pos = q; return; }
    const d = [F(v[0] - q[0]), F(v[1] - q[1]), F(v[2] - q[2])]; const l = F(Math.sqrt(F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2]))));
    const k = l !== 0 ? F(180.0 / l) : F(1); this.pos = [F(q[0] + F(d[0] * k)), F(q[1] + F(d[1] * k)), F(q[2] + F(d[2] * k))]; }   // ml_vec3f_set_length_copy
}
Object.defineProperty(PlayerShadow.prototype, 'hurtsPlayer', { get() { return false; } }); PlayerShadow.prototype.yawFromDraw = true;   // (its draw turns it to the floor under Banjo: not simulated)
class EggPot extends PathMover {
  constructor(a, env) { super(a, env); this.name = "rubee's egg pot"; this.solid = false; this.collidable = false; }
  update() { if (this.dead) return; this.speed = F(100 + 40 * (this.env.eggPot | 0)); this.stepPath(); this.animStep(); }
}
for (const K of [Gloop, BlinkPlatform, EggPot]) Object.defineProperty(K.prototype, 'hurtsPlayer', { get() { return false; } });   // touching them does not hurt Banjo
const SHADOW = { CarpetShadow };
const PATH_CLASSES = { 0xE6: Gloop, 0x123: BlinkPlatform, 0xF1: BlinkPlatform, 0x11D: EggPot };
if (typeof module !== 'undefined' && module.exports) module.exports = { Gloop, BlinkPlatform, EggPot, PATH_CLASSES, CarpetShadow, PlayerShadow }; else Object.assign(root, { Gloop, BlinkPlatform, EggPot });
})(typeof self !== 'undefined' ? self : this);
