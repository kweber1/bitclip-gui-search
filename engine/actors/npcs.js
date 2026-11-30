// npcs.js -- Claude 2026-11-30: characters that start a conversation or a minigame. The simulator cannot play a cutscene, so the update one
// starts marks Banjo (`P.cutscene = name`); the route search drops moves that do that (engine/bkchain.js, like a pad-edge jump).
//   Tiptup (0x27A, src/BGS/ch/tiptup.c): turns to Banjo (5 x side angle an update), taps his foot (idle 9 s / tapping 4 s, waits
//     randf2(5, 15) s); Banjo (not transformed) within 300 starts his dialog.
//   Mr. Vile (0x13A, src/BGS/ch/mrvile.c) and his game (0x138, src/BGS/mrvileminigame.c): he wanders (random points within 500 of the
//     room's centre, speed up to 200, turning 200 x side angle a second, on the floor: 0 / the floor between 80 and 125 / 125); Banjo coming
//     within 300 starts the dialog. The minigame itself (yumblies and grumblies) is not simulated.
//   Bottles (0x37A, src/core2/ch/mole.c): hidden in his molehill, turning to Banjo 4 degrees an update; B pressed within 250 while Banjo
//     stands (not transformed, nothing else going on) brings him out (the move lesson or the refresher).
(function (root) {
const F = Math.fround; const BAD_DTOR = 3.141592654 / 180.0;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
function cutscene(env, name) { if (env.P) env.P.cutscene = env.P.cutscene || name; env.cutscenes = (env.cutscenes || 0) + 1; }
const GROUP0 = new Set([1, 2, 3, 4, 7, 0xC, 0x1F, 0x20]);
const banjoForm = P => !P || !P.form || P.form === 'banjo';
class Tiptup extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'tiptup'; this.sk = new Skel(); this.vinit = false; this.timerA = 0; this.state = 0; }
  get hurtsPlayer() { return false; }
  setNext(n) { this.state = n; this.timerA = 0; if (n === 1 || n === 2) { this.sk.set(0x12B, 1.0, 9.0); if (n === 1) this.timerA = F(this.rand.f2(5, 15)); } }
  update() { const env = this.env, dt = env.dt, p = env.feet || env.player, sk = this.sk;
    if (!this.vinit) { this.vinit = true; this.setNext(1); }
    else { if (sk.id === 0x12C && sk.loops > 0) { sk.set(0x12B, 1.0, 9.0); this.timerA = F(this.rand.f2(5, 15)); }
      if (this.timerA > 0) { this.timerA = F(this.timerA - dt); if (this.timerA <= 0) { this.timerA = 0; sk.set(0x12C, 1.0, 4.0); } }
      const [, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), p); this.yaw = F(this.yaw + F(5 * side));
      if (this.state === 1 && dist(this.pos, p) < 300 && banjoForm(env.P)) { this.setNext(2); cutscene(env, 'tiptup'); this.state = 4; } }   // the lesson dialog, then his tune (not simulated)
    sk.update(dt); this.anim = { id: sk.id, t: sk.p, dur: sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
class MrVile extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'mr. vile'; this.sk = new Skel(); this.vinit = false; this.inRange = 0; this.act = 100; this.maxSpeed = 0; this.eat = 0; this.tgt = [0, 0, 0]; this.spd = 0; this.rot = [0, 0, 0]; this.state = 0; }
  get hurtsPlayer() { return false; }
  setAct(n) { this.eat = 0; if (n === 101) { this.spd = 0; this.rot = [0, 0, 0]; this.sk.set(0xE1, 0.1, 1.0); } if (n === 102) { if (this.spd < 100) this.spd = F(100); this.sk.set(0xE0, 0.1, 0.5); } this.act = n; }   // chMrVile_setAction
  setNext(n) { if (n === 1 || n === 2) this.setAct(101); if (n === 5) { this.tgt = [0, 0, 0]; this.setAct(102); } this.state = n; }
  move() { const dt = this.env.dt; if (this.eat > 0) { this.eat = F(this.eat - dt); if (this.eat < 0) this.eat = 0; }   // func_8038BDD4
    if (this.act === 102 || this.act === 103 || this.act === 104) { const d = F(this.spd * dt), a = F(this.yaw * BAD_DTOR); this.pos[0] = F(this.pos[0] + F(d * F(Math.sin(a)))); this.pos[2] = F(this.pos[2] + F(d * F(Math.cos(a))));
      this.pitch = F((this.pitch || 0) + F(this.rot[0] * dt)); this.yaw = F(this.yaw + F(this.rot[1] * dt)); this.roll = F((this.roll || 0) + F(this.rot[2] * dt));
      const [h, fr, side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), this.tgt);
      if (fr > 0 && h > 200) this.spd = F(this.spd + F(100 * dt)); if (fr < 0 && h > 100) this.spd = F(this.spd - F(100 * dt));
      this.spd = this.spd < 10 ? F(10) : this.maxSpeed < this.spd ? this.maxSpeed : this.spd; this.sk.setDuration(F((200.0 / this.spd) * 0.5)); this.rot[1] = F(side * 200);
      const fy = this.floorAt(this.pos); this.pos[1] = fy > 125 ? F(125) : fy > 80 ? fy : 0; } }
  update() { const env = this.env, p = env.feet || env.player;
    if (!this.vinit) { this.vinit = true; this.inRange = 0; this.act = 100; this.setAct(101); this.setNext(1); return this.fin(); }
    const d = dist(this.pos, p); this.inRange = d <= 300 ? (this.inRange === 0 ? 1 : 2) : 0;
    if (this.state === 2) { const [h, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), p); if ((h > 50 && 0.05 < side) || side < -0.05) this.yaw = F(this.yaw + F(side * 20)); else this.setNext(1); }
    if (this.state === 5) { this.maxSpeed = F(200); if (dist(this.pos, this.tgt) < 100) this.tgt = [F(this.rand.f2(-500, 500)), 0, F(this.rand.f2(-500, 500))]; }
    this.move(); this.fin(); }
  fin() { this.sk.update(this.env.dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
class MrVileGame extends Subaddie {   // chMrVileMinigame_update: idle -> Mr. Vile wanders; Banjo comes within 300 -> the yes / no dialog (closes at once: "no")
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = "mr. vile's game"; this.hidden = true; this.collidable = false; this.vinit = false; this.state = 0; }
  get hurtsPlayer() { return false; } ow() { } die() { } onTouchPlayer() { }
  vile() { return this.env.list && this.env.list.find(h => h instanceof MrVile); }
  update() { const V = this.vile(); if (!this.vinit) { this.vinit = true; this.state = 1; if (V) V.setNext(5); return; }
    if (this.state === 1 && V && V.inRange === 1) { V.setNext(2); cutscene(this.env, 'mr. vile'); V.setNext(5); } }   // state 2 yes / no -> 3 decline -> 1 idle walking
}
class Mole extends Subaddie {   // Bottles
  constructor(a, env) { super(a, env); this.name = 'bottles'; this.sel = a.selector | 0; this.vinit = false; this.collidable = false; this.hidden = true; }
  get hurtsPlayer() { return false; } ow() { } die() { } onTouchPlayer() { }
  update() { const env = this.env, P = env.P, p = env.feet || env.player; if (this.sel < 8 || this.sel >= 0x13) return;
    if (this.state === 1) { this.setYawIdeal(this.yawToPlayer());   /* subaddie_getYawToPlayer: whole degrees to his model point (BizHawk, Gobi's Valley) */ this.turn(4);
      const stable = P && P.grounded && !P.inWater, idleGroup = P && GROUP0.has(P.state);   // player_movementGroup() == 0 (approximated: standing, walking, crouching, skidding, landing)
      if (stable && banjoForm(P) && idleGroup && Math.sqrt((this.pos[0] - p[0]) ** 2 + (this.pos[1] - p[1]) ** 2 + (this.pos[2] - p[2]) ** 2) < 250) {
        const prev = !!(P.keyPrev && P.keyPrev.B); P.keyBlock = Object.assign(P.keyBlock || {}, { B: 2 });   // func_8028EFC8: B taken from Banjo next update; true if it was taken this update
        if (prev && P.keys && P.keys.B && P.keys.B[2] === 1) { cutscene(env, 'bottles'); this.state = 2; this.hidden = false; } } }
    this.animStep(); }
}
class ChoirTurtle extends Subaddie {   // src/BGS/ch/choirturtle.c: idles (random speed and start), squished when hit (its "ow"), back to idle; singing needs Tiptup's game
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'choir turtle'; this.sk = new Skel(); this.vinit = false; this.n = 0; }
  get hurtsPlayer() { return false; }
  setNext(n) { if (n === 1) { this.sk.set(0x12D, 0.2, F(this.rand.f2(2.0, 2.5))); this.sk.setProgress(F(this.rand.f2(0, 1))); } if (n === 3) this.sk.set(0x12F, 0.1, 1.75); this.state = n; }
  ow() { if (this.state !== 3) this.setNext(3); } die() { }
  update() { if (!this.vinit) { this.vinit = true; this.n = 0; this.setNext(1); return this.fin(); } this.n++;
    if ((this.state === 2 || this.state === 3) && this.sk.loops > 0) this.setNext(1); this.fin(); }
  fin() { this.sk.update(this.env.dt); if (this.state === 3 && this.sk.crossed(0.9)) this.rand.f2(1.0, 1.2);   /* skeletalAnim_setCallback_1 at 0.9: the pop sound's pitch */ this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
const NPC = { 0x27B: ChoirTurtle, 0x27C: ChoirTurtle, 0x27D: ChoirTurtle, 0x27E: ChoirTurtle, 0x27F: ChoirTurtle, 0x280: ChoirTurtle, 0x27A: Tiptup, 0x13A: MrVile, 0x138: MrVileGame, 0x37A: Mole };
if (typeof module !== 'undefined' && module.exports) module.exports = { Tiptup, MrVile, MrVileGame, Mole, NPC }; else Object.assign(root, { Tiptup, MrVile, MrVileGame, Mole });
})(typeof self !== 'undefined' ? self : this);
