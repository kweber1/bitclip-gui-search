// rbb.js -- Claude 2026-11-30: Rusty Bucket Bay actors with random numbers.
// Snorkel (actor 0x1C8, src/RBB/ch/dolphin.c func_8038B900, update2 only): stuck under the anchor (state 1, animation 0x13F, 5.5 s).
//   While drawn the update before (marker unk14_21), on updates whose global timer has bits 4 and 2 set, a 90 % roll; inside the
//   animation's breathing ranges a bubble rises from his model point 5 (engine/bkpart.js bubbles: 17 numbers, ceiling y -1300, a
//   ripple where it pops). His two "wah" sounds at animation 0.22 and 0.54 draw randf2 for their pitch.
//   Not modelled: being freed (anchor) and leaving (states 2, 3), his first-meeting text box.
// Bell buoy (actor 0x296, src/RBB/ch/bellbuoy.c chBellBuoy_update): bobs (sin / cos of its own random rate 80..100) and carries the
//   Jinjo standing on it (found on its second update within 300); its bell (1.5..2.5 s) and creak (3.5..5.5 s) draw randf2 each time.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const BK = typeof require !== 'undefined' ? require('../bkcol.js') : root.BK; const PART = typeof require !== 'undefined' ? require('../bkpart.js') : root.BKPART;
const BAD_PI = 3.141592654, BAD_DTOR = BAD_PI / 180.0;
const tick = (o, k, dt) => { if (o[k] > 0) { o[k] = F(o[k] - dt); if (o[k] <= 0) { o[k] = 0; return true; } } return false; };   // ml_timer_update
const inR = (p, a, b) => a <= p && p <= b;
class Snorkel extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'snorkel'; this.sk = new Skel(); this.vinit = false; this.state = 0; this.anim = { id: 0x13F, t: 0, dur: 5.5, stopped: false }; }
  get hurtsPlayer() { return false; }
  setSn(n) { if (n === 1) this.sk.set(0x13F, 0, 5.5); this.state = n; this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  update() { const gt = this.env.globalTimer | 0;
    if (this._dr && this._dr.drawn) { const p = this.sk.p;
      if ((gt & 16) && (gt & 4) && this.rand.f() < 0.90) {
        if ((this.state === 3 && inR(p, 0.255, 0.856)) || (this.state === 1 && (inR(p, 0.053, 0.35) || inR(p, 0.39, 0.44999999999999996) || inR(p, 0.45999999999999996, 0.52) || inR(p, 0.54, 0.73) || inR(p, 0.76, 0.8200000000000001) || inR(p, 0.84, 0.9) || inR(p, 0.94, 1.0)))) {
          const at = (this.refPoint && this.refPoint(5)) || this.pos; const M = this.env.pem;
          if (M) { const e = PART.bubbles(M, at, 0.0, -1300.0); Object.assign(e, { scale0: [F(0.04), F(0.04)], scale1: [F(0.18), F(0.18)], spawn: [F(-10), 0, F(-10), F(10), F(20), F(10)], vel: [0, F(31), 0, 0, F(37), 0], spherical: false }); e.emitN(1); } } } }
    if (!this.vinit) { this.vinit = true; this.pos = [F(-5100), F(-2600), F(1460)]; this.yaw = 0; this.setSn(1); }
    else { const a = this.sk.prev, b = this.sk.p;
      if (a < 0.22 && 0.22 <= b) this.rand.f2(0.8, 0.9);
      if (a < 0.54 && 0.54 <= b) this.rand.f2(0.9, 1.0); }
    this.sk.update(this.env.dt); this.anim.id = this.sk.id; this.anim.t = this.sk.p; }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; this.state = g.state; if (g.skel) { const k = g.skel; Object.assign(this.sk, { id: k.id, p: F(k.p), prev: F(k.prev), dur: F(k.dur), behavior: k.behavior || Skel.LOOP, loops: k.loops | 0 }); } }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; }
  restore(s) { super.restore(s); this.sk = new Skel(); this.sk.restore(s.sk); }
}
class BellBuoy extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'bell buoy'; this.vinit = false; this.L = null; this.jinjo = null; this.pitch = 0; this.roll = 0; this.anim = { id: 0x16A, t: 0, dur: 1.2, stopped: false }; this.sk = new Skel(); }
  get hurtsPlayer() { return false; }
  findJinjo() { const L = this.env.list || []; let best = null, bd = 0; for (const id of [0x5E, 0x5F, 0x60, 0x61, 0x62]) { best = null; bd = 0;
      for (const h of L) { if (h.id !== id || h.dead) continue; const d = Math.hypot(h.pos[0] - this.pos[0], h.pos[1] - this.pos[1], h.pos[2] - this.pos[2]); if (!best || d < bd) { best = h; bd = d; } }
      if (best && bd < 300.0) return best; } return null; }
  update() { const dt = this.env.dt; if (this._jm) { this._jm = false; this.jinjo = this.findJinjo(); } let L = this.L;
    if (!this.vinit) { this.vinit = true; L = this.L = { u0: this.rand.f2(80.0, 100.0), u20: 0, t: [0, F(1), F(0.5)], p: this.pos.slice(), r: [F(this.pitch || 0), F(this.yaw), F(this.roll || 0)] }; this.jinjo = null; this.sk.set(0x16A, 0, 1.2); this.state = 1; }
    if (++L.u20 === 2) { const j = this.findJinjo(); if (j) { this.jinjo = j; j.pos = this.pos.slice(); } }
    if (tick(L.t, 1, dt)) { L.t[1] = this.rand.f2(1.5, 2.5); }
    if (tick(L.t, 2, dt)) { L.t[2] = this.rand.f2(3.5, 5.5); this.rand.f2(1.1, 1.2); }
    L.t[0] = F(L.t[0] + dt); const a = F(F(L.t[0] * L.u0) / 180.0 * BAD_PI);
    const dy = F(BK.lib_sinf(a) * 10.0), rx = F(BK.lib_cosf(a) * 7.5), ry = F(BK.lib_sinf(a) * 3.0);
    this.pos = [L.p[0], F(L.p[1] + dy), L.p[2]]; const nr = [F(L.r[0] + rx), F(L.r[1] + ry), F(L.r[2] + 0)]; this.pitch = nr[0]; this.yaw = nr[1]; this.roll = nr[2];
    const j = this.jinjo; if (j) { if (!(j.state < 7)) this.jinjo = null; else { j.pitch = nr[0]; j.roll = nr[2];
        let v = [0, F(48), 0]; { const pr = F(this.pitch * BAD_DTOR), c = BK.lib_cosf(pr), s = BK.lib_sinf(pr); v = [v[0], F(F(v[1] * c) - F(v[2] * s)), F(F(v[1] * s) + F(v[2] * c))]; }
        { const yr = F(this.yaw * BAD_DTOR), c = BK.lib_cosf(yr), s = BK.lib_sinf(yr); v = [F(F(v[2] * s) + F(v[0] * c)), v[1], F(F(v[2] * c) - F(v[0] * s))]; }
        j.pos = [F(v[0] + this.pos[0]), F(v[1] + this.pos[1]), F(v[2] + this.pos[2])]; } }
    this.sk.update(dt); this.anim.t = this.sk.p; }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; if (g.roll != null) this.roll = F(g.roll); const B = Buffer.from(g.local, 'hex'); const f = o => F(B.readFloatBE(o));
    this.L = { u0: f(0), u20: B.readInt32BE(0x20), t: [f(0x24), f(0x28), f(0x2C)], p: [f(8), f(0xC), f(0x10)], r: [f(0x14), f(0x18), f(0x1C)] }; this._jm = B.readUInt32BE(4) !== 0;
    if (g.skel) { const k = g.skel; Object.assign(this.sk, { id: k.id, p: F(k.p), prev: F(k.prev), dur: F(k.dur), behavior: k.behavior || Skel.LOOP, loops: k.loops | 0 }); } }
  save() { const s = super.save(); s.L = this.L ? { u0: this.L.u0, u20: this.L.u20, t: this.L.t.slice(), p: this.L.p.slice(), r: this.L.r.slice() } : null; s.sk = this.sk.save(); s.jinjo = null; s._j = this.jinjo ? (this.env.list || []).indexOf(this.jinjo) : -1; return s; }
  restore(s) { const j = s._j; s = Object.assign({}, s); delete s._j; super.restore(s); this.L = s.L ? { u0: s.L.u0, u20: s.L.u20, t: s.L.t.slice(), p: s.L.p.slice(), r: s.L.r.slice() } : null; this.sk = new Skel(); this.sk.restore(s.sk); this.jinjo = j >= 0 ? (this.env.list || [])[j] : null; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Snorkel, BellBuoy }; else Object.assign(root, { Snorkel, BellBuoy });
})(typeof self !== 'undefined' ? self : this);
