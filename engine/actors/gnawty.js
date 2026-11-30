// gnawty.js -- Claude 2026-11-30: Gnawty swimming in Click Clock Wood's pond (actor 0x2AA; src/CCW/ch/swimminggnawty.c).
// He treads water in place (skeletal animation 0x289, 1.1 s loop) and turns toward Banjo: each update his yaw moves by 30 x the side
// angle to Banjo (func_80258A4C, radians) when Banjo is more than 100 away. When his swim starts he places 10 bubble calls at random
// points of the loop (10 random numbers); at each one he rolls a 35 % chance of a bubble (more numbers for the particle: not simulated).
// The game only turns him and makes bubbles on updates after he was drawn: here he is taken as drawn.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
class Gnawty extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'gnawty'; this.sk = new Skel(); this.inited = false; this.calls = []; this.anim = { id: 0, t: 0, dur: 1, stopped: false }; }
  ow() { } die() { } onTouchPlayer() { }
  fromGame(g) { super.fromGame(g); this.inited = !!g.volatileInit; if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 1, loops: g.skel.loops }); this.state = this.inited ? 1 : 0; }
  update() { if (this.dead) return;
    if (!this.inited) { this.inited = true; this.sk.set(0x289, 0.2, 1.1); this.calls = []; for (let i = 0; i < 10; i++) this.calls.push(this.rand.f()); this.state = 1; }
    else { if (this.state === 1) { const p = this.env.feet || this.env.player; const [h, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), p); if (h > 100) this.yaw = F(this.yaw + F(30 * side)); }
      for (const c of this.calls) if (this.sk.crossed(c)) this.rand.f(); }   // chGnawtySwimming_emitParticles
    this.sk.update(this.env.dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); return s; } restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Gnawty }; else root.Gnawty = Gnawty;
})(typeof self !== 'undefined' ? self : this);
