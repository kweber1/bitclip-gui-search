// gobi.js -- Claude 2026-11-30: Gobi the camel at his rock (src/GV/ch/gobi1.c, actor 0x12E), for his random numbers and animation:
// state 1 waits a random 2..10 s (chGobi1_setState: randf2) with animation 0xD9 (4 s), then state 2 plays 0xDA (5 s) once round and
// goes back to 1. Runs as the game does it (his ActorInfo has only update2: chGobi1_update), the skeletal animation after his code.
// Not modelled: the rock being broken (3, 4, 5), Banjo standing on him (6), his first-meeting text box, the sounds.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const tick = (o, k, dt) => { if (o[k] > 0) { o[k] = F(o[k] - dt); if (o[k] <= 0) { o[k] = 0; return true; } } return false; };   // ml_timer_update
class Gobi1 extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'gobi'; this.sk = new Skel(); this.t = { u4: 0, u8: 0, uC: 0, u10: 0, u14: 0 }; this.vinit = false; this.state = 0; this.collidable = true;
    this.anim = { id: 0xD9, t: 0, dur: 4, stopped: false }; }
  setGobi(n) { this.state = n; const sk = this.sk;
    if (n === 1) { sk.set(0xD9, 0.5, 4.0); this.t.u4 = F(this.rand.f2(2.0, 10.0)); }
    if (n === 2) { sk.set(0xDA, 1.0, 5.0); this.t.uC = F(0.9); }
    this.anim = { id: sk.id, t: sk.p, dur: sk.dur, stopped: false }; }
  update() { const dt = this.env.dt;
    if (!this.vinit) { this.vinit = true; this.t = { u4: 0, u8: 0, uC: 0, u10: 0, u14: 0 }; this.setGobi(1); this.sk.update(dt); return; }
    let n = 0; if (tick(this.t, 'u8', dt)) n = 5; tick(this.t, 'uC', dt); tick(this.t, 'u10', dt); tick(this.t, 'u14', dt);
    if (this.state === 2 && this.sk.loops > 0) n = 1;
    if (this.state === 1 && tick(this.t, 'u4', dt)) n = 2;
    if (n === 1 || n === 2) this.setGobi(n);
    this.sk.update(dt); this.anim.id = this.sk.id; this.anim.t = this.sk.p; }
  fromGame(g) { super.fromGame(g); const L = Buffer.from(g.local, 'hex'); this.t = { u4: F(L.readFloatBE(4)), u8: F(L.readFloatBE(8)), uC: F(L.readFloatBE(0xC)), u10: F(L.readFloatBE(0x10)), u14: F(L.readFloatBE(0x14)) };
    this.vinit = !!g.volatileInit; this.state = g.state; if (g.skel) { const k = g.skel; Object.assign(this.sk, { id: k.id, p: F(k.p), prev: F(k.prev), dur: F(k.dur), behavior: k.behavior || Skel.LOOP, loops: k.loops | 0 }); } }
  save() { const s = super.save(); s.sk = this.sk.save(); s.t = Object.assign({}, this.t); return s; }
  restore(s) { super.restore(s); this.sk = new Skel(); this.sk.restore(s.sk); this.t = Object.assign({}, s.t); }
  get hurtsPlayer() { return false; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Gobi1 }; else root.Gobi1 = Gobi1;
})(typeof self !== 'undefined' ? self : this);
