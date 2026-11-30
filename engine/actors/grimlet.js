// grimlet.js -- Claude 2026-11-30: Grimlets (actor 0x1C6, the pipe snakes of Rusty Bucket Bay; src/RBB/ch/grimlet.c chGrimlet_update).
// Its head (bone 1) turns toward Banjo (200 x side angle a second) while he is within 600 in front and below 200 x scale above it, and
// back at 30 a second otherwise. When he is within 400, within 0.8 side angle and within 100 in height it lunges (animation 0x137,
// 0.8 s): the neck stretches toward him (bone 1 and bone 0x12 moved forward by a share of his distance, out to 60 % of the lunge and
// back), so its hitboxes reach him. No random numbers. The stretch is the draw function's bone override, as in the game (only while
// drawn there; taken as always drawn here).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const BAD_DTOR = 3.141592654 / 180.0;
class Grimlet extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'grimlet'; this.scale = F(a.scale || 1); this.sk = new Skel(); this.vinit = false; this.state = 0; this.head = 0; this.app = 0; this.reach = 0; this.last = 0; this.sq = 0; this.hit5 = 0; this.anim = { id: 0x137, t: 0, dur: 0.8, stopped: true }; }
  get hidden() { return this.state === 0; }
  setNext(n) { this.hit5 = 0; if (n === 2) { this.sk.set(0x137, 0, 0.8); this.sk.setBehavior(Skel.ONCE); } this.state = n; }
  boneOvr() { const a = F(this.head * BAD_DTOR), c = SIN ? SIN.c(a) : F(Math.cos(a)), s = SIN ? SIN.s(a) : F(Math.sin(a)); const z = F((this.reach * 0.5) / 200.0);   // chGrimlet_draw
    return { 1: { rot: [0, this.head, 0], move: [F(z * s), 0, F(z * c)] }, 0x12: { move: [0, 0, F(this.reach / 200)] } }; }
  onTouchPlayer() { this.hit5 = 1; }                                                                     // RBB_func_80388430
  ow() { } die() { }
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player;
    if (!this.vinit) { this.vinit = true; this.head = 0; this.app = 0; this.reach = 0; this.last = 0; this.sq = 0; this.setNext(1); }
    let [h, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), p);
    if (h < 600) this.app = 1; else { this.app = F(this.app - dt); this.app = Math.max(0, this.app); }
    this.last = h; this.sq = F(this.sq + dt);
    if (h < 600 && -1 < side && side < 1 && p[1] < F(this.pos[1] + F(this.scale * 200))) { [h, , side] = Subaddie.sideAngle(this.pos, F(F(this.yaw - 90) + this.head), p); this.head = F(this.head + F(F(side * 200) * dt)); if (1 < this.sq && (side < -0.1 || 0.1 < side)) this.sq = 0; }
    else if (0 < this.head) { this.head = F(this.head - F(30 * dt)); this.head = Math.max(0, this.head); } else if (this.head < 0) { this.head = F(this.head + F(30 * dt)); this.head = Math.min(0, this.head); }
    if (this.state === 1 && h < 400 && -0.8 <= side && side <= 0.8 && (p[1] - this.pos[1]) < 100 && -100 < (p[1] - this.pos[1])) this.setNext(2);
    if (this.state === 2) { const b = this.sk.p; const k = 0.6 <= b ? F(1.0 - 2 * (b - 0.6)) : F(b * 1.6666666666666667); this.reach = F(k * h); if (this.sk.loops > 0) this.setNext(1); }
    this.sk.update(dt); this.anim = { id: 0x137, t: this.sk.p, dur: 0.8, stopped: this.sk.behavior !== Skel.ONCE }; }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.head = F(L.readFloatBE(0)); this.hit5 = L[5]; this.app = F(L.readFloatBE(8)); this.reach = F(L.readFloatBE(0xC)); this.last = F(L.readFloatBE(0x10)); this.sq = F(L.readFloatBE(0x14));
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 2, loops: g.skel.loops }); this.anim = { id: 0x137, t: this.sk.p, dur: 0.8, stopped: this.sk.behavior !== Skel.ONCE }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Grimlet }; else root.Grimlet = Grimlet;
})(typeof self !== 'undefined' ? self : this);
