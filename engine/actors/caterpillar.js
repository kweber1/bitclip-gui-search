// caterpillar.js -- Claude 2026-11-30: Caterpillars (actor 0x2A2, Click Clock Wood summer/autumn; src/CCW/ch/caterpillar.c chcaterpillar_update).
// It crawls about its spot: picks a random point within 300 (inside its territory, at least 50 away; 10 tries), crawls forward at 65 a
// second while its animation (0x18D, random 1.9-2.1 s, loops) is in its first 40 %, and turns toward the point after 65 %; on the floor
// (map floor within 50 of it). Banjo's feet within 50 picks it up (it is then carried: gone here). Random numbers in the game's order:
// the animation length, the new point (two draws per try), the squeak pitch at 10 % of each crawl, and the floor search when the first
// floor line misses (mapModel_getFloorYWithFilter's retries). Not modelled: carrying, tossing to Eeyrie. A fresh file has none
// (they need Eeyrie hatched): a savestate decides; without one they are shown crawling.
(function (root) {
const F = Math.fround; const BAD_DTOR = 3.141592654 / 180.0;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const sinf = a => SIN ? SIN.s(a) : F(Math.sin(a)), cosf = a => SIN ? SIN.c(a) : F(Math.cos(a));
const rot = (v, yaw) => { const a = F(F(yaw) * BAD_DTOR), c = cosf(a), s = sinf(a); return [F(F(v[2] * s) + F(v[0] * c)), v[1], F(F(v[2] * c) - F(v[0] * s))]; };   // ml_vec3f_yaw_rotate_copy
const dist = (a, b) => Math.sqrt(F(F(F((a[0] - b[0]) ** 2) + F((a[1] - b[1]) ** 2)) + F((a[2] - b[2]) ** 2)));
class Caterpillar extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'caterpillar'; this.sk = new Skel(); this.goal = this.pos.slice(); this.inited = false; this.state = 0; this.anim = { id: 0x18D, t: 0, dur: 2, stopped: false }; }
  setNext(n) { if (n === 1) this.sk.set(0x18D, 0, F(this.rand.f2(1.9, 2.1))); if (n === 5) { this.collidable = false; this.dead = true; } this.state = n; }   // chcaterpillar_setState
  get hidden() { return this.state === 5; }
  floorY(p) {   // func_8038A190: the map floor under p if it is within 50 of the caterpillar, else its own height
    const W = this.env.world; let y = null; if (W && W.mapLine) { const s = [p[0], F(p[1] + 200), p[2]], e = [p[0], F(p[1] - 2000), p[2]];
      if (W.mapLine(s, e, [0, 0, 0], 0x1E0000)) y = e[1];
      else for (let up = 150, dn = 1000; dn !== 51000 && y === null; dn += 2000, up += 300) { const s2 = [F(p[0] + F(this.rand.f2(-1, 1))), F(p[1] + up), F(p[2] + F(this.rand.f2(-1, 1)))], e2 = [F(p[0] + F(this.rand.f2(-1, 1))), F(p[1] - dn), F(p[2] + F(this.rand.f2(-1, 1)))]; if (W.mapLine(s2, e2, [0, 0, 0], 0x1E0000)) y = e2[1]; }
      if (y === null) y = 0; } else return this.pos[1];
    const cy = this.pos[1]; return (F(cy + 50) < y || y < F(cy - 50)) ? cy : F(y); }
  inTerr(p) { return this.t25 < 1 || this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }        // func_80329210
  ow() { } die() { }
  update() { if (this.dead) return; const dt = this.env.dt, P = this.env.feet || this.env.player;
    if (!this.inited) { this.inited = true; this.goal = this.pos.slice(); this.setNext(1); }
    if (this.state === 1) { const k = this.sk, a = k.prev, b = k.p;   // skeletalAnim_getProgressRange (as of the last update)
      if (dist(this.pos, this.goal) < 10) { let i = 0;
        for (; i < 10; i++) { this.goal = [F(F(this.rand.f2(-300, 300)) + this.pos[0]), this.pos[1], F(F(this.rand.f2(-300, 300)) + this.pos[2])]; if (!(dist(this.goal, this.pos) < 50) && this.inTerr(this.goal)) break; }
        if (i === 10) this.goal = this.pos.slice(); this.goal[1] = this.floorY(this.goal); }
      if (a <= 0.1 && 0.1 < b) this.rand.f2(0.78, 0.81);                                                    // squeak pitch
      if (0.65 < b) { const d = [F(this.goal[0] - this.pos[0]), 0, F(this.goal[2] - this.pos[2])], dir = rot([100, 0, 0], F(this.yaw - 90));   // func_80258A4C
        const fr = F(F(d[0] * dir[0]) + F(d[2] * dir[2])); const v = F(Math.sqrt(F(dir[2] * dir[2] + dir[0] * dir[0]))) * F(Math.sqrt(F(d[0] * d[0] + d[2] * d[2])));
        let side = v ? F(F(F(dir[2] * d[0]) - F(dir[0] * d[2])) / F(v)) : 0; if (fr < 0) side = side < 0 ? -1 : 1; this.yaw = F(this.yaw + F(F(side * 100) * dt)); }
      if (b <= 0.4) { const v = rot([65, 0, 0], F(this.yaw - 90)); this.pos[0] = F(this.pos[0] + F(dt * v[0])); this.pos[2] = F(this.pos[2] + F(dt * v[2])); this.pos[1] = this.floorY(this.pos); }
      if (dist(this.pos, P) < 50) { this.dead = true; this.collected = true; } }                      // picked up (bacarriedobj_incWithExtraSteps)
    this.sk.update(dt); this.anim = { id: 0x18D, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  fromGame(g) { super.fromGame(g); this.inited = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.goal = [0, 4, 8].map(o => F(L.readFloatBE(o)));
    if (g.skel) Object.assign(this.sk, { id: g.skel.id, p: F(g.skel.p), prev: F(g.skel.prev), dur: F(g.skel.dur), behavior: g.skel.behavior || 1, loops: g.skel.loops });
    if (this.state !== 1) this.dead = true; this.anim = { id: 0x18D, t: this.sk.p, dur: this.sk.dur, stopped: false }; }
  save() { const s = super.save(); s.sk = this.sk.save(); s.goal = this.goal.slice(); s.inited = this.inited; return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); this.goal = s.goal.slice(); this.inited = s.inited; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Caterpillar }; else root.Caterpillar = Caterpillar;
})(typeof self !== 'undefined' ? self : this);
