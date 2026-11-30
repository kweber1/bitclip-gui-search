// flibbit.js -- Claude 2026-11-30: Flibbits (actor 0x133 red, Bubblegloop Swamp; src/BGS/ch/flibbit.c chFlibbit_update), the hopping frogs.
// Each sits on its spawn spot facing Banjo (90 x side angle a second within 2000). When Banjo is in its territory it hops (animation
// 0xDB, random 0.7-0.85 s, moving between 20 % and 80 % of it) 180 toward him when he is within 0.7 side angle in front (a high hop,
// +70 at the top), else 180 in a random direction inside the territory (10 tries), else turns in place (0xFB) and tries again; out of
// the territory it hops back toward its spot. Touching Banjo: it sits for 1 s (state 4); hit: ow 0.65 s; killed: flies away from him
// and falls, then lies dead. Random numbers in the game's order (hop lengths, directions, idle and blink timers, the croak sounds).
// Positions on the hop are whole numbers (the game keeps start, target and spot as s16).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const BAD_DTOR = 3.141592654 / 180.0; const s16 = v => { const t = Math.trunc(v); return ((t + 0x8000) & 0xFFFF) - 0x8000; };
const setLen = (v, l) => { const m = F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2])))); if (m !== 0) { const k = F(l / m); for (let i = 0; i < 3; i++) v[i] = F(v[i] * k); } return v; };
class Flibbit extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'flibbit'; this.sk = new Skel(); this.vinit = false; this.big = 0; this.cur = [0, 0, 0]; this.tgt = [0, 0, 0]; this.spawn = this.pos.map(s16);
    this.u14 = 0; this.u18 = 0; this.blink = [0, 0]; this.croak = 0; this.state = 0; this.anim = { id: 0xFA, t: 0, dur: 1.5, stopped: false }; }
  sa(t) { return Subaddie.sideAngle(this.pos, F(this.yaw - 90), t); }
  inT(p) { return this.t25 < 1 || this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }               // func_80329210
  hop(t, big) { this.big = big ? 1 : 0; this.cur = this.pos.map(s16); this.tgt = t.map(s16); this.tgt[1] = s16(this.floorAt(t));   // BGS_func_803863F0
    this.sk.set(0xDB, 0.2, F(big ? this.rand.f2(0.7, 0.8) : this.rand.f2(0.75, 0.85))); this.sk.setBehavior(Skel.ONCE); this.rand.f2(0.7, 1.3); this.rand.i2(0x61A8, 0x6978); return true; }
  toPlayer() { const p = this.env.feet || this.env.player; const [, , side] = this.sa(p); if (this.inT(p) && -0.7 <= side && side <= 0.7) {   // func_80386564
      const d = setLen([F(p[0] - this.pos[0]), F(p[1] - this.pos[1]), F(p[2] - this.pos[2])], 180); const t = [F(d[0] + this.pos[0]), F(d[1] + this.pos[1]), F(d[2] + this.pos[2])]; if (this.inT(t)) return this.hop(t, true); } return false; }
  toSpawn() { const sp = this.spawn.slice(); const [h, , side] = this.sa(sp); if (-0.9 <= side && side <= 0.9) { let t;   // func_803866A4
      if (h > 216.0) { const d = setLen([F(sp[0] - this.pos[0]), F(sp[1] - this.pos[1]), F(sp[2] - this.pos[2])], 180); t = [F(this.pos[0] + d[0]), F(this.pos[1] + d[1]), F(this.pos[2] + d[2])]; } else t = sp.slice();
      if (this.inT(t)) return this.hop(t, false); } return false; }
  anyway() { const p = this.env.feet || this.env.player; const [, , side] = this.sa(p);   // func_8038686C
    for (let i = 0; i < 10; i++) { const ph = i < 5 ? (side > 0 ? F(F(this.rand.f2(10, 90)) + this.yaw) : F(F(this.rand.f2(-90, -10)) + this.yaw)) : F(F(this.rand.f2(-110, 110)) + this.yaw);
      const a = F(ph * BAD_DTOR); const sn = SIN ? SIN.s(a) : F(Math.sin(a)), cs = SIN ? SIN.c(a) : F(Math.cos(a)); const t = [F(F(180 * sn) + this.pos[0]), this.pos[1], F(F(180 * cs) + this.pos[2])];
      if (this.inT(t)) return this.hop(t, false); } return false; }
  chooseHop() { const p = this.env.feet || this.env.player; let out;   // func_80386A34
    if (this.inT(p)) { if (!(out = this.toPlayer()) && 0.5 < this.rand.f()) return false; } else out = this.toSpawn();
    if (!out) out = this.anyway(); return out; }
  setNext(n) { const sk = this.sk; this.big = 0; this.u18 = 0; this.croak = 0;   // chFlibbit_setState
    if (n === 1) { sk.set(0xFA, 0.2, F(this.rand.f2(1, 2))); sk.setProgress(F(this.rand.f2(0, 0.9))); sk.setBehavior(Skel.LOOP); this.pos = this.spawn.map(F); this.croak = F(this.rand.f2(1, 3)); }
    if (n === 2 && !this.chooseHop()) { if (this.state !== 3) this.setNext(3); return; }
    if (n === 3) { sk.set(0xFB, 0.2, 1.0); sk.setProgress(F(this.rand.f2(0, 1))); sk.setBehavior(Skel.LOOP); this.croak = F(this.rand.f2(1, 3)); }
    if (n === 4) { sk.set(0xFA, 0.2, F(this.rand.f2(1, 2))); sk.setProgress(F(this.rand.f2(0, 0.9))); sk.setBehavior(Skel.LOOP); this.pos[1] = this.floorAt(this.pos); this.u18 = 1; }
    if (n === 5) { sk.set(0x288, 0.1, 0.65); sk.setBehavior(Skel.ONCE); this.pos[1] = this.floorAt(this.pos); this.u18 = 1; }
    if (n === 6) { sk.set(0x112, 0.2, 0.4); this.collidable = false; this.u14 = 1000; }
    if (n === 7) { sk.set(0x113, 0.2, 1.0); sk.setBehavior(Skel.ONCE); }
    if (n === 8) this.dead = true;
    this.state = n; }
  onTouchPlayer() { if (this.state < 6) this.setNext(4); } ow() { if (this.state < 6) this.setNext(5); } die() { if (this.state < 6) this.setNext(6); }
  timer(k) { if (this[k] > 0) { this[k] = F(this[k] - this.env.dt); if (this[k] <= 0) { this[k] = 0; return true; } } return false; }   // ml_timer_update
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player;
    if (!this.vinit) { this.vinit = true; this.blink = [F(this.rand.f2(-2, -1)), F(this.rand.f2(-2, -1))]; this.spawn = this.pos.map(s16); this.spawn[1] = s16(this.floorAt(this.pos)); this.setNext(1); }
    const pd = Math.sqrt(F(F(F((p[0] - this.pos[0]) ** 2) + F((p[1] - this.pos[1]) ** 2)) + F((p[2] - this.pos[2]) ** 2)));
    if (this.timer('croak')) { this.rand.f2(0.9, 1.1); this.rand.i2(12000, 19000); this.croak = F(this.rand.f2(1, 6)); }
    for (let i = 0; i < 2; i++) { this.blink[i] = F(this.blink[i] + dt); if (0.2 < this.blink[i]) this.blink[i] = F(this.rand.f2(-3, -1)); }
    const fin = () => { this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; };
    if (this.state === 1) { if (this.inT(p)) { this.setNext(2); return fin(); }
      if (pd < 2000) { const [, , side] = this.sa(p); this.yaw = F(this.yaw + F(F(side * 90) * dt)); } }
    if (this.state === 2) { const k = this.sk, a = k.prev, b = k.p; if (a < 0.8 && 0.8 <= b) { this.rand.f2(0.8, 0.9); this.rand.i2(25000, 27000); }
      if (k.loops > 0) { const sp = this.spawn.map(F); if (Math.hypot(this.pos[0] - sp[0], this.pos[1] - sp[1], this.pos[2] - sp[2]) < 30) this.setNext(1); else this.setNext(2); }
      else if (0.2 <= b && b <= 0.8) { const t = F((b - 0.2) / 0.60000000000000009); for (let i = 0; i < 3; i++) this.pos[i] = F(this.cur[i] + F((this.tgt[i] - this.cur[i]) * t));
        if (this.big) this.pos[1] = F(this.pos[1] + F(b <= 0.5 ? ((b - 0.2) / 0.3) * 70.0 : (1.0 - (b - 0.5) / 0.30000000000000004) * 70.0));
        const d = [this.tgt[0] - this.cur[0], this.tgt[1] - this.cur[1], this.tgt[2] - this.cur[2]]; const [, , side] = Subaddie.sideAngle([0, 0, 0], F(this.yaw - 90), d); this.yaw = F(this.yaw + F(F(side * 220) * dt)); } }
    if (this.state === 3) { const [, fr, side] = this.sa(p); this.yaw = F(this.yaw + F(F(side * 90) * dt));
      if (-0.4 <= side && side <= 0.4 && this.rand.f() > 0.5) this.setNext(2);
      if (fr < 0 && this.rand.f() > 0.5) this.setNext(2); }
    if (this.state === 4 || this.state === 5) { if (this.timer('u18')) this.setNext(3); }
    if (this.state === 6) { const v = setLen([F(this.pos[0] - p[0]), 0, F(this.pos[2] - p[2])], F(400 * dt)); for (let i = 0; i < 3; i++) this.pos[i] = F(this.pos[i] + v[i]);
      this.pos[1] = F(this.pos[1] + F(this.u14 * dt)); this.u14 = F(this.u14 - F(3000 * dt)); const fy = this.floorAt(this.pos); if (this.pos[1] < fy) { this.pos[1] = this.floorAt(this.pos); this.setNext(7); } }
    if (this.state === 7 && this.sk.loops > 0) this.setNext(8);
    fin(); }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.big = L[1]; const r = o => [L.readInt16BE(o), L.readInt16BE(o + 2), L.readInt16BE(o + 4)];
    this.cur = r(2); this.tgt = r(8); this.spawn = r(0xE); this.u14 = F(L.readFloatBE(0x14)); this.u18 = F(L.readFloatBE(0x18)); this.blink = [F(L.readFloatBE(0x1C)), F(L.readFloatBE(0x20))]; this.croak = F(L.readFloatBE(0x24));
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 1, loops: g.skel.loops }); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Flibbit }; else root.Flibbit = Flibbit;
})(typeof self !== 'undefined' ? self : this);
