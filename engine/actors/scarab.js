// scarab.js -- Claude 2026-11-30: Scarab beetles (actor 0x380, Gobi's Valley; src/core2/ch/scarabbeetle.c chScarabBeetle_update).
// It flies in eased hops (func_802575BC: half a sine) inside its territory: wait 0-2 s, turn (1 s), then hop to a random point within
// 300 across and 100 up or down of its home height (home + 200), 10 tries, else home. When Banjo (+50) is in its territory below home
// + 300 and within 800 across, it turns to him twice as fast, opens its wings (0x23B to 57.5 %) and dives at him, steering at him for the
// first half of the dive; after three dives it rests 3.5 s rising slowly. Touching Banjo knocks him back (interrupt 0x21, rebound 1)
// and it rests 2 s; killed, it is flung away from him and falls. Random numbers in the game's order, including the buzz volume's
// wobble (its volume is followed here). Its hops end early where its sphere (50, 60 up) would touch the room or props.
// Assumed always drawn on screen (the game only checks the hop and only dives while it is).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
let SINF = null; try { if (typeof require !== 'undefined') SINF = require('../bkcol.js').lib_sinf; } catch (e) { }
const BAD_PI = 3.141592654; const sinf = a => SINF ? SINF(F(a)) : F(Math.sin(a));
const ease = v => F(F(sinf(F(F(v * BAD_PI) + F(-BAD_PI / 2))) + 1) / 2.0);   // func_802575BC
const lerp = (a, b, t) => [0, 1, 2].map(i => F(a[i] + F(F(b[i] - a[i]) * t)));
const s16 = v => ((Math.trunc(v) + 0x8000) & 0xFFFF) - 0x8000;
class Scarab extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'scarab beetle'; this.sk = new Skel(); this.vinit = false; this.state = 0;
    this.t = 0; this.from = this.pos.slice(); this.y0 = 0; this.to = this.pos.slice(); this.y1 = 0; this.wait = 0; this.fade = 0; this.home = [0, 0, 0]; this.up = 0; this.dives = 0; this.mode = 0; this.vol = null; this.anim = { id: 0x23A, t: 0, dur: 0.45, stopped: false }; }
  get hidden() { return this.state === 0; }
  inT(p) { return this.t25 < 1 || this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }
  aim(t) { const d = [F(t[0] - this.from[0]), 0, F(t[2] - this.from[2])]; let v = F(Subaddie.yawTo(0, 0, d[0], d[2])); const k = F(v - this.y0); if (k > 180) v = F(v - 360); else if (k < -180) v = F(v + 360); this.y1 = v; }   // func_80357E34
  hopTo(t) { this.mode = 2; this.t = 0; this.from = this.pos.slice(); this.to = t.slice(); let y = this.yaw; if (y >= 360) y = F(y - 360); if (y <= -360) y = F(y + 360); this.y0 = y; this.y1 = y;   // func_80357CD0
    const d = [F(this.to[0] - this.from[0]), 0, F(this.to[2] - this.from[2])]; let v = F(Subaddie.yawTo(0, 0, d[0], d[2])); if (F(v - this.y0) > 180) v = F(v - 360); if (F(v - this.y0) < -180) v = F(v + 360); this.y1 = v; }
  setNext(n) { const sk = this.sk; if (this.state === 0) { sk.set(0x23A, 0, 0.45); sk.setBehavior(Skel.LOOP); }   // func_80357F0C
    this.state = n; this.up = 0; this.wait = 0;
    if (n === 1) this.wait = F(this.rand.f2(0, 2));
    if (n === 2) { sk.set(0x23A, 0.3, 0.45); sk.setBehavior(Skel.LOOP); let t, i = 0;
      for (; i < 10; i++) { t = [this.pos[0], this.home[1], this.pos[2]]; t[0] = F(t[0] + F(this.rand.f2(-300, 300))); t[1] = F(t[1] + F(this.rand.f2(-100, 100))); t[2] = F(t[2] + F(this.rand.f2(-300, 300))); if (this.inT(t)) break; }
      if (i === 10) t = this.home.map(F); this.hopTo(t); }
    if (n === 3) { const p = this.env.feet || this.env.player; this.hopTo([p[0], F(p[1] + 50), p[2]]); }
    if (n === 5) { this.knock(); sk.set(0x23A, 0.4, 1.0); sk.setBehavior(Skel.LOOP); this.rand.f2(0.97, 1.05); this.mode = 0; this.wait = 2; }
    if (n === 4) this.wait = 3.5;
    if (n === 6) { this.collidable = false; sk.set(0x23D, 0.3, 0.45); sk.setBehavior(Skel.LOOP); this.up = 0x3E8; this.mode = 0; }
    if (n === 7) this.fade = 0;
    if (n === 8) this.dead = true; }
  knock() { const P = this.env.P, e = this.env; if (P && P.hit && e.iframes <= 0 && P.state !== 0xE && P.state !== 0x56) { P.hit(this.pos.slice(), 1); e.iframes = F(1.0); e.hits = (e.hits || 0) + 1; } }   // func_8028F55C(1): BS_INTR_21
  onTouchPlayer() { if (this.state < 5) this.setNext(5); } ow() { } die() { if (this.state < 6) this.setNext(6); }
  clear() { const W = this.env.world; if (!W || !W.sphere) return true; const p = lerp(this.from, this.to, ease(F(this.t + 0.05))); p[1] = F(p[1] + 60); return !W.sphere(p, 50, [0, 0, 0], 0); }   // func_80357C30
  update() { if (this.dead) return; const dt = this.env.dt, p = this.env.feet || this.env.player; let next = 0;
    if (!this.vinit) { this.vinit = true; this.dives = 0; this.mode = 0; this.wait = 0; this.home = this.pos.map(v => s16(v)); this.home[1] = s16(this.home[1] + 0xC8); this.vol = null; this.setNext(1); }
    if (!this.near(4000)) { this.vol = null; return; }
    if (this.vol === null) this.vol = F(0.9);   // func_803584BC: the buzz starts at 0.9
    if (this.state > 0 && this.state < 6) { let v = this.vol; const lo = this.mode === 1 ? 0.9 : 0.8, hi = this.mode === 1 ? 1.0 : 0.9;
      if (v < lo) v = F(v + 0.02); else if (hi < v) v = F(v - 0.02); else { v = F(v + F(this.rand.f2(-0.05, 0.05))); v = v < lo ? F(lo) : hi < v ? F(hi) : v; } this.vol = v; }
    if (this.t25) {
      if (this.wait > 0) { this.wait = F(this.wait - dt); if (this.wait <= 0) { this.wait = 0; next = 2; } }
      if (this.mode === 2) { this.t = F(this.t + (this.state === 3 ? 2 * dt : dt));
        if (this.t >= 1) { this.t = 1; if (this.state === 2) this.mode = 1; else if (this.state === 3) { if (this.sk.id !== 0x23B) { this.sk.set(0x23B, 0.2, 0.75); this.sk.setBehavior(Skel.ONCE); } else if (0.575 <= this.sk.p) this.mode = 1; } }
        if (this.mode === 2) this.yaw = F(this.y0 + F(ease(this.t) * F(this.y1 - this.y0))); else { this.t = 0; this.y0 = this.y1; } }
      if (this.mode === 1) { if (!this.clear() || (this.state === 3 && !this.inT(this.pos))) { this.to = this.pos.slice(); this.t = 1; }
        this.t = F(this.t + dt); if (this.t >= 1) { this.mode = 0; this.t = 1; } const e = ease(this.t); this.pos = lerp(this.from, this.to, e); this.yaw = F(this.y0 + F(e * F(this.y1 - this.y0)));
        if (this.sk.id === 0x23B && this.sk.loops > 0) { this.sk.set(0x23C, 0.1, 0.45); this.sk.setBehavior(Skel.LOOP); }
        if (this.mode === 0 || (this.sk.id === 0x23C && 0.7 <= this.t)) { this.sk.set(0x23A, 0.3, 0.45); this.sk.setBehavior(Skel.LOOP); }
        if (this.state === 3 && 0.0 <= this.t - 0.2) { const k = 0.8 < this.t ? 0 : F(1.0 - (this.t - 0.2) / 0.6); this.vol = F(1.0 + k * 0.3999999999999999); } }
      if (this.state === 1) { const q = [p[0], F(p[1] + 50), p[2]]; if (this.inT(q) && q[1] < this.home[1] + 300 && !this.env.lookAt) { const a = [0, q[1], q[2]], b = [0, this.pos[1], this.pos[2]]; if (Math.hypot(a[1] - b[1], a[2] - b[2]) < 800) next = 3; } }
      if (this.state === 2 && this.mode === 0) next = 1;
      if (this.state === 3) { if (this.mode === 0) { this.dives = (this.dives + 1) & 0xFF; if (this.dives === 3) { next = 4; this.dives = 0; } else next = 1; }
        else if (this.mode === 2 || this.t < 0.5) { this.from = this.from; this.aim([p[0], F(p[1] + 50), p[2]]); this.to = [p[0], F(p[1] + 50), p[2]]; } }
      if (this.state === 5 || this.state === 4) { this.pos[1] = F(this.pos[1] + F(50 * dt)); this.yaw = F(this.yaw + F(10 * dt)); }
      if (this.state === 6) { if (this.sk.id === 0x23D) { const v = [F(this.pos[0] - p[0]), 0, F(this.pos[2] - p[2])]; const m = F(Math.sqrt(F(F(v[0] * v[0]) + F(v[2] * v[2])))); if (m) { const k = F(F(200 * dt) / m); v[0] = F(v[0] * k); v[2] = F(v[2] * k); }
          this.pos[0] = F(this.pos[0] + v[0]); this.pos[2] = F(this.pos[2] + v[2]); this.pos[1] = F(this.pos[1] + F(this.up * dt)); this.up = s16(this.up - 3000 * dt);
          const fy = this.floorAt(this.pos); if (this.pos[1] < fy) { this.pos[1] = this.floorAt(this.pos); next = 7; } } else if (this.sk.loops > 0) next = 7; }
      if (this.state === 7) next = 8;
      if (next !== 0) this.setNext(next); }
    this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.t = F(L.readFloatBE(4)); this.from = [8, 0xC, 0x10].map(o => F(L.readFloatBE(o))); this.y0 = F(L.readFloatBE(0x14));
    this.to = [0x18, 0x1C, 0x20].map(o => F(L.readFloatBE(o))); this.y1 = F(L.readFloatBE(0x24)); this.wait = F(L.readFloatBE(0x28)); this.fade = F(L.readFloatBE(0x2C)); this.home = [L.readInt16BE(0x30), L.readInt16BE(0x32), L.readInt16BE(0x34)];
    this.up = L.readInt16BE(0x36); this.dives = L[0x38]; this.mode = L[0x39]; this.vol = L[0] ? F(0.85) : null;
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 1, loops: g.skel.loops }); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Scarab }; else root.Scarab = Scarab;
})(typeof self !== 'undefined' ? self : this);
