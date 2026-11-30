// conga.js -- Claude 2026-11-30: Conga (actor 0x8, Mumbo's Mountain; src/MM/ch/conga.c chConga_update) and his oranges (actor 0x14,
// src/MM/ch/orange.c), which are his children here.
// While Banjo is within 2100 and active he turns to him (3 an update), beats his chest at random (38 % at 66 % of his idle, keeps going
// 100 % / 40 % when Banjo is near or not), flips his idle animation at random, and when Banjo is within 1000, not hurt, not up the tree
// and not in the safe spot (node 0x150's circle) he throws oranges at the ground near him (at 56 % of the throw animation, from his hand,
// model point 5): the orange flies up 60 and falls 5 an update so that it comes down at Banjo's height where he stands (thrown at a
// random wild angle when Banjo is within 200 of him across), lands on the floor and lies there 4 updates harmful, then fades.
// Once Banjo has stood in the safe spot, each egg hit counts; that many oranges (up to 10) are then thrown at Banjo when he is up the
// tree (30 up instead of 60); three hits: he is beaten. Random numbers in the game's order (noises, flips, chest beats, wild throws).
// Not modelled: the texts, the jiggy he gives.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const INTR = new Set([0x0E, 0x34, 0x3C, 0x3F, 0x41, 0x44]);
class Orange extends Subaddie {
  constructor(env, pos, yaw) { super({ id: 0x14, pos, yaw, anims: [], start: 1, radius: 30 }, env); this.name = 'orange'; this.markerId = 0xC; this.collidable = true; this.landY = 0; this.fade = 0; this.state = 1; }
  ow() { } die() { }
  update() { if (this.dead) return;
    if (this.state === 1) { this.pos[0] = F(this.pos[0] + this.vel[0]); const vy = F(this.vel[1] - 5.0); this.vel[1] = vy; this.pos[1] = F(this.pos[1] + vy); this.pos[2] = F(this.pos[2] + this.vel[2]);
      const fy = this.floorAt(this.pos); if (this.pos[1] < fy) { this.pos[1] = fy; this.landY = fy; this.lifetime = 340; this.state = 2; } }
    else { if (this.lifetime < 324.0) this.collidable = false; this.lifetime = F(this.lifetime - 4.0); if (this.lifetime < 4.0) this.dead = true; } }
}
class Conga extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'conga'; this.inited = false; this.children = []; this.armed = 1; this.toThrow = 0; this.hits = 0; this.safe = null; this.met = false; }
  get hidden() { return false; }
  nearTree() { if (this.env.map !== 0x02 || !this.toThrow) return false; const p = this.env.feet || this.env.player; if (p[1] < 300 || 600 < p[1]) return false;   // __chConga_isPlayerNearCongaTree
    return !(52900.0 < F(F((p[0] - -5011.0) ** 2) + F((p[2] - 5029.0) ** 2))); }
  inSafe() { const s = this.safe; if (!s) return false; const p = (this.env.feet || this.env.player).map(v => Math.trunc(v)); return (s[0] - p[0]) ** 2 + (s[2] - p[2]) ** 2 < s[3] * s[3]; }   // func_8032A9E4
  face() { this.setYawIdeal(this.yawToPlayer()); this.turn(3); }                                          // func_80386FB0
  noise() { if ((this.env.globalTimer & 0xF) === 0xB && 0.85 < this.rand.f()) this.rand.f(); }          // __chConga_playRandomNoise
  busy() { const P = this.env.P; return !!(P && INTR.has(P.state)); }
  die() { if (this.armed === 1 && this.toThrow === 0) { this.armed = 0; if (this.env.congaSafe) this.hits++; this.toThrow = Math.min(this.hits, 0xA);   // func_80387168 (an egg hit him)
      if (this.hits === 3) this.setStateDir(8, 0, 1); else if (this.state !== 3 && this.state !== 8) { this.setStateDir(2, 0, 1); this.rand.f2(0.9, 1.1); } } }
  ow() { }
  throwOrange() { const p = this.env.feet || this.env.player; const at = this.refPoint ? this.refPoint(5) : null; const s = (at || [this.pos[0], F(this.pos[1] + 200), this.pos[2]]).map(v => F(Math.trunc(v)));   // __chConga_sendOrangeProjectile
    const st = this.state; if (this.toThrow && st === 7) this.toThrow--; const o = new Orange(this.env, s, this.yaw); o.mdl = this.orangeMdl || null; o.radius = this.orangeR || 30;
    o.vel = [F(p[0] - o.pos[0]), F(60.0 * (st === 7 ? 0.5 : 1.0)), F(p[2] - o.pos[2])];
    if (F(F((p[2] - this.pos[2]) ** 2) + F((p[0] - this.pos[0]) ** 2)) < 40000.0) { const a = F(this.rand.f2(2.4, 4.4)), b = F(this.rand.f2(2.4, 4.4));
      o.vel[0] = F(o.vel[0] * (this.rand.f() < 0.5 ? a : -a)); o.vel[1] = F(F(this.rand.f2(1.8, 2.2)) * 60.0); o.vel[2] = F(o.vel[2] * (this.rand.f() < 0.5 ? b : -b)); }
    let y = o.pos[1], vy = o.vel[1], n = 0; while (!(y < p[1] && vy < 0)) { vy = F(vy - 5.0); y = F(y + vy); n++; if (n > 10000) break; }
    o.vel[0] = F(o.vel[0] / n); o.vel[2] = F(o.vel[2] / n); this.children.unshift(o); }
  steps() { const A = this.anim; this.children = this.children.filter(c => !c.dead);
    if (!this.inited) { this.inited = true; this.armed = 1; const n = (this.env.setup || []).filter(a => a.id === 0x150).sort((a, b) => Math.hypot(a.pos[0] - this.pos[0], a.pos[2] - this.pos[2]) - Math.hypot(b.pos[0] - this.pos[0], b.pos[2] - this.pos[2]))[0];
      if (n) this.safe = [Math.trunc(n.pos[0]), Math.trunc(n.pos[1]), Math.trunc(n.pos[2]), n.selector | 0]; }
    if (!this.nearActive(2100) && this.state !== 2 && this.state !== 8) { if (this.state > 3 && this.state < 8) { A.once = false; this.setStateDir(1, 0.76, 1); } return; }
    const near = this.nearActive(1000);
    if (this.inSafe() && !this.met) { this.met = true; this.env.congaSafe = true; }
    switch (this.state) {
      case 1: A.once = false; this.face(); this.noise();
        if (this.atAnim(0.0) || this.atAnim(0.45)) { if (this.rand.f() < 0.2) A.dir = A.dir ? 0 : 1; }
        if (this.atAnim(0.66)) this.maybePos(6, 0, 0.38, 1);
        if (near && !this.busy() && !this.nearTree() && !this.inSafe()) this.setStateDir(4, 0, 1);
        if (!this.busy() && this.nearTree() && this.hits !== 0) this.setStateDir(7, 0, 1); break;
      case 6: this.armed = 1; A.once = true; this.noise(); if (A.dir === 1 && this.atAnim(0.0)) this.setStateDir(5, 0, 1); else if (A.dir === 0 && this.atAnim(0.001)) this.setStateDir(1, 0.76, 1); break;
      case 5: this.armed = 1; A.once = false; this.noise(); if (this.atAnim(0.99)) this.maybePos(6, 0.999, near ? 1.0 : 0.4, 0); break;
      case 4: this.face(); if (!near || this.nearTree()) this.setStateDir(1, 0, 1); break;
      case 2: A.once = true; if (this.atAnim(0.99)) this.setStateDir(1, 0, 1); break;
      case 8: A.once = true; if (this.atAnim(0.99)) this.setStateDir(3, 0, 1); break;
      case 3: A.once = false; break;
      case 7: if (this.toThrow === 0 && this.atAnim(0.97)) { this.armed = 1; this.setStateDir(6, 0, 1); } break; }
    if ((this.state === 4 && this.atAnim(0.56)) || (this.state === 7 && this.atAnim(0.468))) this.pendingThrow = true; }
  post() { if (this.pendingThrow) { this.pendingThrow = false; this.throwOrange(); } }                       // spawn queue: after the actors
  snapExtra() { return this.children.filter(c => !c.dead).map(c => [Math.round(c.pos[0] - this.pos[0]), Math.round(c.pos[1] - this.pos[1]), Math.round(c.pos[2] - this.pos[2]), Math.round(c.yaw), 'orange']); }
  save() { const s = super.save(); s.children = this.children.map(c => c.save()); return s; }
  restore(s) { super.restore(Object.assign({}, s, { children: undefined })); this.children = (s.children || []).map(x => { const o = new Orange(this.env, x.pos, x.yaw); o.restore(x); return o; }); }
}
Conga.ORANGE_MODEL = 0x2D2;
if (typeof module !== 'undefined' && module.exports) module.exports = { Conga, Orange }; else { root.Conga = Conga; root.Orange = Orange; }
})(typeof self !== 'undefined' ? self : this);
