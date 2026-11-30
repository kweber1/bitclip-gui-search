// yellowflibbit.js -- Claude 2026-11-30: the yellow Flibbits' fight in Bubblegloop Swamp (actor 0x137, src/BGS/ch/yellowflibbit.c, and its
// controller 0x136, src/BGS/ch/frogminigame.c). The frogs hide on their spots (turning toward Banjo within 2000). When Banjo walks into the
// controller's territory (below y 500) the fight starts: the meeting dialog (here it closes at once), then while fewer than two frogs are
// out and some are waiting, one frog appears (0.5 s, a puff), hops at Banjo like the red Flibbit (210 a hop, toward him within 0.7 side
// angle, else in a random direction of its territory, else turns), and goes back into hiding when a hop ends on its spot. Killed: flies
// off and lies dead, then fades. All frogs killed: the jiggy (not simulated). Random numbers in the game's order (not the puff particles).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const { Flibbit } = typeof require !== 'undefined' ? require('./flibbit.js') : root;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const BAD_DTOR = 3.141592654 / 180.0; const s16 = v => { const t = Math.trunc(v); return ((t + 0x8000) & 0xFFFF) - 0x8000; };
const setLen = (v, l) => { const m = F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2])))); if (m !== 0) { const k = F(l / m); for (let i = 0; i < 3; i++) v[i] = F(v[i] * k); } return v; };
const frog = env => env.frog || (env.frog = { c: [0, 0, 0, 0], f12: 0, f10: 0 });   // D_80391240 counters and the two map flags, shared
class YellowFlibbit extends Flibbit {
  constructor(a, env) { super(a, env); this.name = 'yellow flibbit'; this.out = 0; this.hidden = true; }
  hop(t, big) { this.big = big ? 1 : 0; this.cur = this.pos.map(s16); this.tgt = t.map(s16); this.tgt[1] = s16(this.floorAt(t));   // func_8038D2F4
    this.sk.set(0xDB, 0.2, F(this.rand.f2(0.7, 0.8))); this.sk.setBehavior(Skel.ONCE); this.rand.f2(0.7, 1.3); this.rand.i2(25000, 27000); return true; }
  toPlayer() { const p = this.env.feet || this.env.player; const [, , side] = this.sa(p); if (this.inT(p) && -0.7 <= side && side <= 0.7) {   // func_8038D468
      const d = setLen([F(p[0] - this.pos[0]), F(p[1] - this.pos[1]), F(p[2] - this.pos[2])], 210); const t = [F(this.pos[0] + d[0]), F(this.pos[1] + d[1]), F(this.pos[2] + d[2])]; if (this.inT(t)) return this.hop(t, true); } return false; }
  toSpawn() { const sp = this.spawn.slice(); const [h, , side] = this.sa(sp); if (-0.9 <= side && side <= 0.9) { let t;   // func_8038D5A8
      if (252.0 < h) { const d = setLen([F(sp[0] - this.pos[0]), F(sp[1] - this.pos[1]), F(sp[2] - this.pos[2])], 210); t = [F(this.pos[0] + d[0]), F(this.pos[1] + d[1]), F(this.pos[2] + d[2])]; } else t = sp.slice();
      if (this.inT(t)) return this.hop(t, false); } return false; }
  anyway() { const p = this.env.feet || this.env.player; const [, , side] = this.sa(p);   // func_8038D768
    for (let i = 0; i < 10; i++) { const ph = i < 5 ? (side > 0 ? F(F(this.rand.f2(10, 90)) + this.yaw) : F(F(this.rand.f2(-90, -10)) + this.yaw)) : F(F(this.rand.f2(-110, 110)) + this.yaw);
      const a = F(ph * BAD_DTOR); const sn = SIN ? SIN.s(a) : F(Math.sin(a)), cs = SIN ? SIN.c(a) : F(Math.cos(a)); const t = [F(F(210 * sn) + this.pos[0]), this.pos[1], F(F(210 * cs) + this.pos[2])];
      if (this.inT(t)) return this.hop(t, false); } return false; }
  setNext(n) { const sk = this.sk, Fr = frog(this.env); this.big = 0; this.u18 = 0; this.croak = 0;   // chYellowFlibbit_setState (u18 = local unk1C, croak = unk28, u14 = unk18)
    if (n === 1) { if (this.state !== 0) Fr.c[2]++; this.collidable = false; }
    if (n === 2) { Fr.c[0]++; this.u18 = F(0.5); }
    if (n === 3) { sk.set(0xFA, 0.2, F(this.rand.f2(1, 2))); sk.setProgress(F(this.rand.f2(0, 0.9))); sk.setBehavior(Skel.LOOP); this.collidable = true; this.pos = this.spawn.map(F); this.croak = F(this.rand.f2(1, 3)); }
    if (n === 5) { if (Fr.f10) return this.setNext(4); if (!this.chooseHop()) { if (this.state !== 6) this.setNext(6); return; } }
    if (n === 6) { sk.set(0xFB, 0.2, 1.0); sk.setProgress(F(this.rand.f2(0, 1))); sk.setBehavior(Skel.LOOP); this.croak = F(this.rand.f2(1, 3)); }
    if (n === 7) { sk.set(0xFA, 0.2, F(this.rand.f2(1, 2))); sk.setProgress(F(this.rand.f2(0, 0.9))); sk.setBehavior(Skel.LOOP); this.pos[1] = this.floorAt(this.pos); this.u18 = 1; }
    if (n === 8) { sk.set(0x288, 0.1, 0.65); sk.setBehavior(Skel.ONCE); this.pos[1] = this.floorAt(this.pos); this.u18 = 1; }
    if (n === 9) { sk.set(0x112, 0.2, 0.4); this.collidable = false; Fr.c[1]++; this.u14 = 1000; }
    if (n === 10) { sk.set(0x113, 0.2, 1.0); sk.setBehavior(Skel.ONCE); }
    if (n === 11) this.dead = true;
    this.state = n; this.hidden = n < 3; }
  onTouchPlayer() { if (this.state < 9) this.setNext(7); } ow() { if (this.state < 9) this.setNext(8); } die() { if (this.state < 9) this.setNext(9); }
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player, Fr = frog(this.env);
    const fin = () => { this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; };
    if (!this.vinit) { this.vinit = true; this.out = 0; this.blink = [F(this.rand.f2(-2, -1)), F(this.rand.f2(-2, -1))]; this.spawn = this.pos.map(s16); this.state = 0; this.setNext(1); return fin(); }
    if (!this.out) { this.out = 1; Fr.c[3]++; }
    const pd = Math.sqrt(F(F(F((p[0] - this.pos[0]) ** 2) + F((p[1] - this.pos[1]) ** 2)) + F((p[2] - this.pos[2]) ** 2)));
    if (this.timer('croak')) { this.rand.f2(0.9, 1.1); this.rand.i2(12000, 19000); this.croak = F(this.rand.f2(1, 6)); }
    for (let i = 0; i < 2; i++) { this.blink[i] = F(this.blink[i] + dt); if (0.2 < this.blink[i]) this.blink[i] = F(this.rand.f2(-3, -1)); }
    if (this.state === 1) { if (Fr.f12) { Fr.f12 = 0; this.setNext(2); return fin(); }
      if (pd < 2000) { const [, , side] = this.sa(p); this.yaw = F(this.yaw + F(F(side * 90) * dt)); } }
    if (this.state === 2 && this.timer('u18')) this.setNext(3);
    if (this.state === 3) this.setNext(this.inT(p) ? 5 : 1);
    if (this.state === 4 && !Fr.f10) this.setNext(5);
    if (this.state === 5) { const k = this.sk, a = k.prev, b = k.p; if (a < 0.8 && 0.8 <= b) { this.rand.f2(0.8, 0.9); this.rand.i2(25000, 27000); }
      if (k.loops > 0) { const sp = this.spawn.map(F); if (Math.hypot(this.pos[0] - sp[0], this.pos[1] - sp[1], this.pos[2] - sp[2]) < 30) this.setNext(1); else this.setNext(5); }
      else if (0.2 <= b && b <= 0.8) { const t = F((b - 0.2) / 0.60000000000000009); for (let i = 0; i < 3; i++) this.pos[i] = F(this.cur[i] + F((this.tgt[i] - this.cur[i]) * t));
        if (this.big) this.pos[1] = F(this.pos[1] + (b <= 0.5 ? (b / 0.5) * 70.0 : (1.0 - (b - 0.5) / 0.5) * 70.0));
        const d = [this.tgt[0] - this.cur[0], this.tgt[1] - this.cur[1], this.tgt[2] - this.cur[2]]; const [, , side] = Subaddie.sideAngle([0, 0, 0], F(this.yaw - 90), d); this.yaw = F(this.yaw + F(F(side * 220) * dt)); } }
    if (this.state === 6) { const [, fr, side] = this.sa(p); this.yaw = F(this.yaw + F(F(side * 90) * dt));
      if (-0.4 <= side && side <= 0.4 && this.rand.f() > 0.5) this.setNext(5);
      if (fr < 0 && this.rand.f() > 0.5) this.setNext(5); }
    if ((this.state === 7 || this.state === 8) && this.timer('u18')) this.setNext(6);
    if (this.state === 9) { const v = setLen([F(this.pos[0] - p[0]), 0, F(this.pos[2] - p[2])], F(400 * dt)); for (let i = 0; i < 3; i++) this.pos[i] = F(this.pos[i] + v[i]);
      this.pos[1] = F(this.pos[1] + F(this.u14 * dt)); this.u14 = F(this.u14 - F(3000 * dt)); const fy = this.floorAt(this.pos); if (this.pos[1] < fy) { this.pos[1] = this.floorAt(this.pos); this.setNext(10); } }
    if (this.state === 10 && this.sk.loops > 0) this.setNext(11);
    fin(); }
  fromGame(g) { Subaddie.prototype.fromGame.call(this, g); this.vinit = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); const r = o => [L.readInt16BE(o), L.readInt16BE(o + 2), L.readInt16BE(o + 4)];   // ActorLocal_Yellow_Flibbit
    this.big = L[1]; this.out = L[2]; this.cur = r(4); this.tgt = r(10); this.spawn = r(16); this.u14 = F(L.readFloatBE(0x18)); this.u18 = F(L.readFloatBE(0x1C)); this.blink = [F(L.readFloatBE(0x20)), F(L.readFloatBE(0x24))]; this.croak = F(L.readFloatBE(0x28));
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 1, loops: g.skel.loops }); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; this.hidden = this.state < 3; this.collidable = this.state >= 3 && this.state < 9; }
}
// the fight's controller (chFrogMinigame): counts the frogs out (unk8) and waiting (unkC) from the frogs' counters, starts the fight when
// Banjo is in its territory below y 500, lets a frog out while fewer than two are out; the dialogs close at once here
class FrogFight extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'flibbit fight'; this.hidden = true; this.collidable = false; this.vinit = false; this.u0 = 0; this.out = 0; this.wait = 0; this.state = 1; }
  ow() { } die() { } onTouchPlayer() { }
  inT(p) { return this.t25 < 1 || this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }
  update() { const Fr = frog(this.env), p = this.env.feet || this.env.player;
    if (!this.vinit) { this.vinit = true; this.u0 = 0; this.out = 0; this.wait = 0; Fr.c = [0, 0, 0, 0]; Fr.f12 = 0; Fr.f10 = 0; this.state = 1; return; }
    if (Fr.c[0] > 0) { this.out += Fr.c[0]; this.wait -= Fr.c[0]; Fr.c[0] = 0; } if (Fr.c[1] > 0) { this.out -= Fr.c[1]; Fr.c[1] = 0; }
    if (Fr.c[2] > 0) { this.out -= Fr.c[2]; this.wait += Fr.c[2]; Fr.c[2] = 0; } if (Fr.c[3] > 0) { this.wait += Fr.c[3]; Fr.c[3] = 0; }
    const inR = p[1] < 500 && this.inT(p);
    if (this.state === 1 && inR && (this.out > 0 || this.wait > 0)) { Fr.f10 = 0; this.u0 = 1; this.state = 3; }   // ENTER_BATTLE: the dialog, closed at once -> BATTLE
    else if (this.state === 3) { if (!inR) this.state = 1; else if (this.out < 2 && this.wait > 0) Fr.f12 = 1; }
    if ((this.state === 1 || this.state === 3) && this.u0 && !this.out && !this.wait) this.state = 4; }   // every frog killed: the jiggy
}
if (typeof module !== 'undefined' && module.exports) module.exports = { YellowFlibbit, FrogFight }; else { root.YellowFlibbit = YellowFlibbit; root.FrogFight = FrogFight; }
})(typeof self !== 'undefined' ? self : this);
