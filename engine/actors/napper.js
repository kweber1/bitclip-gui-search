// napper.js -- Claude 2026-11-30: Napper (actor 0x39, the sleeping ghost of Mad Monster Mansion's dining room 0x26; src/MMM/ch/napper.c and
// the room code src/MMM/code_3120.c). He floats 50 under the room's jiggy, asleep (animation 0xA3, 2.5 s). The room watches the floor
// under Banjo's feet (a line from 10 above to 10 below): a creaking board (triangle flag 0x08000000) wakes him (animation 0xA4, 5 s;
// solid, the jiggy is not). Awake, every 2-6 s (then 1-2 s) he looks: if Banjo is in front of him (higher z) within 600 he is alert
// for 4 s (animation 0xA6, solid) and then awake again. His eyes blink (0.1-0.2 s closed, 1.5-5 s open). Random numbers in the game's
// order. Not modelled: the texts and the end when the jiggy is taken.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
class Napper extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'napper'; this.sk = new Skel(); this.vinit = false; this.state = 0; this.t4 = 0; this.look = 0; this.blink = 1; this.open = 1; this.scale = 0.5; this.anim = { id: 0xA3, t: 0, dur: 2.5, stopped: false };
    if (env.napRoom == null) env.napRoom = 1; }
  setNext(n) { this.t4 = 0; this.collidable = false;
    if (n === 1) this.sk.set(0xA3, 0.2, 2.5);
    if (n === 2) { this.sk.set(0xA4, 0.2, 5.0); this.collidable = true; this.look = F(this.rand.f2(2.0, 6.0)); }
    if (n === 3) { this.sk.set(0xA5, 0.2, 1.5); this.sk.setBehavior(Skel.ONCE); }
    if (n === 5) { this.sk.set(0xA6, 2.0, 4.0); this.collidable = true; }
    this.state = n; }
  ow() { } die() { }
  roomCheck() { if (this.env.napRoom !== 1) return; const p = this.env.feet || this.env.player, W = this.env.world; if (!W || !W.mapLine) return;   // func_8038966C
    const t = W.mapLine([p[0], F(p[1] + 10), p[2]], [p[0], F(p[1] - 10), p[2]], [0, 0, 0], 0); if (t && ((t.flags << 4) | 0) < 0) this.env.napRoom = 2; }
  update() { if (this.dead) return; const dt = this.env.dt;
    if (!this.vinit) { this.vinit = true; this.scale = 0.5; this.open = 1; this.t4 = 0; this.look = 0; this.blink = 1; return; }
    if (this.state === 0) { const j = (this.env.setup || []).find(a => a.id === 0x46); if (j) { this.pos = [F(j.pos[0]), F(F(j.pos[1]) - 50), F(j.pos[2])]; this.setNext(1); } else this.dead = true; return; }
    this.roomCheck();
    const k = this.sk, a = k.prev, b = k.p; this.t4 = F(this.t4 + dt);
    if (this.state !== 1) { this.blink = F(this.blink - dt); if (this.blink <= 0) { this.open = 1 - this.open; this.blink = this.open === 0 ? F(this.rand.f2(0.1, 0.2)) : F(this.rand.f2(1.5, 5.0)); } }
    if (this.state === 1 && this.env.napRoom !== 1) this.setNext(2);
    if (this.state === 2 && this.look > 0) { this.look = F(this.look - dt); if (this.look <= 0) { this.look = 0; const p = this.env.feet || this.env.player; const d = [F(p[0] - this.pos[0]), F(p[1] - this.pos[1]), F(p[2] - this.pos[2])];
      if (0 < d[2] && Math.sqrt(F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2]))) < 600) this.setNext(5); else this.look = F(this.rand.f2(1.0, 2.0)); } }
    if (this.state === 5) { if (4.0 <= this.t4) this.setNext(2); if (a < 0.35 && 0.35 <= b) this.rand.f2(0.9, 1.1); }
    this.sk.update(dt); this.anim = { id: this.sk.id, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); s.room = this.env.napRoom; return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); this.env.napRoom = s.room; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Napper }; else root.Napper = Napper;
})(typeof self !== 'undefined' ? self : this);
