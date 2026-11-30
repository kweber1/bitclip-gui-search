// beeswarm.js -- Claude 2026-11-30: bee swarms (actor 0x34D, src/core2/ch/beeswarm.c chBeeSwarm_update), the swarm that comes out of a
// broken beehive (or flies free) and chases Banjo. The swarm point flies to a target with the game's steering (chBeeSwarm_802CF1C8:
// pulled toward it, top speed 50-100 idle / 400 chasing) and bounces off the room's walls (moving sphere 75, state 6). Its bees
// (the setup's selector = how many) each steer around it the same way. States: 1 in its hive (until the hive is broken), 2/5 hovering
// 250 above home, 3 flying at Banjo once he is in its territory within 900 (not in water), 4 on him: a sting (hazard, rebound 0xD)
// every 0.5 s unless he does the Wonderwing, which kills a bee every 0.2 s; all bees gone -> the swarm is gone.
// Random numbers in the game's order: the bees' start offsets and targets, the swarm's targets and speeds, the dying bees' sound pitch.
// Not modelled: the first-meeting text, the slalom / puzzle-room special cases, the dying bees' particles (their own random numbers),
// and the bees only steering while drawn on screen (taken as always drawn).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
let ACOS = null; try { if (typeof require !== 'undefined') ACOS = require('../bkcol.js').ml_acosf; } catch (e) { }
const len = v => F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2]))));
const dist = (a, b) => len([F(a[0] - b[0]), F(a[1] - b[1]), F(a[2] - b[2])]);
const WW = new Set([0x1A, 0x1B, 0x1C, 0x1D, 0x1E, 0xA4, 0xA5]);
function scaleTo(v, l, to) { if (l !== 0) { const k = F(to / l); v[0] = F(v[0] * k); v[1] = F(v[1] * k); v[2] = F(v[2] * k); } }   // chBeeSwarm_802CF174
function steer(t, p, v, sp, near, dt, ang) {   // chBeeSwarm_802CF1C8
  const a = [F(t[0] - p[0]), F(t[1] - p[1]), F(t[2] - p[2])]; let l = len(a); scaleTo(a, l, l < F(2 * near) ? F(8 * sp) : F(2 * sp));
  for (let i = 0; i < 3; i++) p[i] = F(p[i] + F(F(v[i] * dt) + F(F(a[i] * dt) * dt)));
  for (let i = 0; i < 3; i++) v[i] = F(v[i] + F(a[i] * dt)); l = len(v); if (sp < l) scaleTo(v, l, sp);
  if (ang) { const dx = F(0 - v[0]), dz = F(0 - v[2]); const h = F(Math.sqrt(F(F(dx * dx) + F(dz * dz)))); let o = 0;   // ml_horizontal_and_vertical_angles (the yaw it is drawn with)
    if (h > 0.01) { o = ACOS ? ACOS(F(dx / h)) : F(Math.acos(dx / h) * 180 / Math.PI); if (dz < 0) o = F(180 - o); if (dx < 0) o = F(360 - o); } ang[1] = o; } }
class BeeSwarm extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'bee swarm'; this.n = a.selector | 0; this.bees = []; this.home = this.pos.slice(); this.target = this.pos.slice(); this.sp = 0;
    this.shadowY = this.pos[1]; this.inited = false; this.vinited = false; this.prev6 = 0; this.hive = null; this.hiveState = null; this.drawn = true; this.lifetime = 0; this.collidable = false; this.vel = [0, 0, 0]; this.anim = { id: 0, t: 0, dur: 1, stopped: true }; }
  pick(t, d, lo, hi) { let i = 0; const c = [0, 0, 0]; do { c[0] = F(this.rand.f2(-d, d)); c[1] = F(this.rand.f2(-d, d)); c[2] = F(this.rand.f2(-d, d)); i++; } while (i < 10 && dist(t, c) < d); return [c, F(this.rand.f2(lo, hi))]; }   // func_802CEDE4
  beeTarget(b) { const s = this.state; const [c, v] = this.pick(b.p, s === 4 ? 50 : s === 3 ? 100 : 150, s === 1 ? 100 : 200, s === 1 ? 200 : 400); b.t = c; b.a[2] = v; }   // func_802CEEA4
  swarmTarget(at, d) { const rel = [F(this.pos[0] - at[0]), F(this.pos[1] - at[1]), F(this.pos[2] - at[2])]; const s5 = this.state === 5;   // func_802CEF54
    const [c, v] = this.pick(rel, d, s5 ? 200 : 50, s5 ? 200 : 100); this.target = [F(c[0] + at[0]), F(c[1] + at[1]), F(c[2] + at[2])]; this.sp = v; }
  playerPt() { const f = this.env.feet || this.env.player; return [f[0], F(f[1] + 100), f[2]]; }   // func_8028E9C4(5) for Banjo
  chaseOk() { return this.playerInTerr() && this.nearActive(900) && !this.env.water; }
  get hidden() { return this.dead; }
  ow() { } die() { }
  update() { if (this.dead) return; const dt = this.env.dt, W = this.env.world; let first = false;
    if (!this.inited) { this.inited = true; first = true; const h = this.findHive(); this.hive = h; this.shadowY = this.pos[1];
      this.home = (h ? h.pos : this.pos).slice(); this.home[1] = F(this.home[1] + 250); this.pos = this.home.slice();
      if (W && W.mapLine) { const s = [this.pos[0], F(this.pos[1] + 50), this.pos[2]], e = [this.pos[0], F(this.pos[1] - 500), this.pos[2]]; if (W.mapLine(s, e, [0, 0, 0], 0x5E0000)) this.shadowY = e[1]; } }
    if (!this.vinited) { this.vinited = true; if (!first) this.hive = this.findHive(); this.hiveState = this.hive ? this.hive.state : null; this.drawn = true;
      this.state = this.hive ? 1 : 2; this.lifetime = 0; this.bees = [];   // chBeeSwarm_802CF040
      for (let i = 0; i < this.n; i++) { const b = { p: [F(this.rand.f2(-150, 150)), F(this.rand.f2(-150, 150)), F(this.rand.f2(-150, 150))], v: [0, 0, 0], t: [0, 0, 0], a: [0, 0, 0] }; this.bees.push(b); this.beeTarget(b); }
      this.vel = [0, 1, 0]; this.swarmTarget(this.home, 100); }
    if (!this.near(4000)) return;
    if (this.state !== 7) { const s = this.pos.slice(), e = [F(this.pos[0] + F(this.vel[0] * dt)), F(this.pos[1] + F(this.vel[1] * dt)), F(this.pos[2] + F(this.vel[2] * dt))], n = [0, 0, 0];
      if (W && W.mapMovingSphere && W.mapMovingSphere(s, e, 75, n, 3, 0)) { const l = len(n) || 1; n[0] = F(n[0] / l); n[1] = F(n[1] / l); n[2] = F(n[2] / l);   // bounce off the wall
        const k = F(F(F(F(this.vel[0] * n[0]) + F(this.vel[1] * n[1])) + F(this.vel[2] * n[2])) * -1.5); for (let i = 0; i < 3; i++) this.vel[i] = F(this.vel[i] + F(n[i] * k));
        this.target = [0, 1, 2].map(i => F(this.pos[i] + F(n[i] * 37.5))); if (this.state !== 6) { this.prev6 = this.state; this.state = 6; } }
      steer(this.target, this.pos, this.vel, this.sp, 100, dt, null); }
    const pb = this.playerPt(); const P = this.env.P;
    switch (this.state) {
      case 1: if (!this.hive || this.hive.dead || this.hive.state !== this.hiveState) this.state = 2;   // chBeeSwarm_802CF5E4: the hive was broken
        if (dist(this.pos, this.target) < 50) this.swarmTarget(this.home, 100); break;
      case 2: if (dist(this.pos, this.target) < 50) this.swarmTarget(this.home, 100); if (this.chaseOk()) this.state = 3; break;   // chBeeSwarm_802CF518
      case 3: this.target = [pb[0], F(pb[1] + 50), pb[2]]; this.sp = 400; if (dist(this.pos, this.target) < 100) { this.swarmTarget(pb, 50); this.state = 4; } this.leave(); break;
      case 4: { pb[1] = F(pb[1] + 50); this.lifetime = F(this.lifetime + dt); const ww = P && WW.has(P.state);
        if (this.lifetime - 0.5 > 0 && this.bees.length > 0 && !ww) { this.sting(P); this.lifetime = F(this.lifetime - 0.5); }
        if (this.lifetime > 0.2 && ww && this.bees.length > 0) { this.bees.pop(); this.rand.f2(1.75, 1.85); this.lifetime = F(this.lifetime - 0.2); }   // a bee dies (chBeeSwarm_802CF610)
        if (this.bees.length === 0) { this.dead = true; return; }
        if (dist(this.pos, this.target) < 50) this.swarmTarget(pb, 50); if (dist(this.pos, pb) > 100) this.state = 3; this.leave(); break; }
      case 5: if (dist(this.pos, this.target) < 50) this.state = 2; if (this.chaseOk()) this.state = 3; break;
      case 6: if (dist(this.pos, this.target) < 50) this.state = this.prev6; break;
    }
    if (this.drawn) for (const b of this.bees) { steer(b.t, b.p, b.v, b.a[2], 150, dt, b.a); if (dist(b.p, b.t) < 50) this.beeTarget(b); }   // chBeeSwarm_802CF434
    this.drawn = false; }   // (local->unk5 = 0: the draw sets it again)
  // chBeeSwarm_draw: each bee is a model drawn at the swarm + its offset (scale 0.25): any drawn sets local->unk5 (approximation: the bee's point in the view)
  drawFx(V) { const VWm = require('../bkview.js'); const d = this._dr || {}; const ln = d.ln || 141, gn = d.gn || 141; const dd = (d.u58 & 4) && !((d.flags | 0) & 0x600) ? 3700 : 30000;   // __marker_draw: 3700 when unk58_2
    if (process.env.BEE_TRACE) { const c = this.bees.map(b => [F(this.pos[0] + b.p[0]), F(this.pos[1] + b.p[1]), F(this.pos[2] + b.p[2])]); console.log('    bees draw gt ' + this.env.globalTimer + ' swarm ' + this.pos.map(Math.round) + ' n ' + this.bees.length + ' drawn ' + c.filter(p => VWm.modelDrawn(V, p, F(0.25), ln, gn, dd, F(1))).length + ' dd ' + dd + ' cam ' + V.pos.map(Math.round) + ' nearest ' + Math.min(...c.map(p => Math.hypot(p[0] - V.pos[0], p[1] - V.pos[1], p[2] - V.pos[2]))).toFixed(0)); }
    let k = 0; for (const b of this.bees) { const p = [F(this.pos[0] + b.p[0]), F(this.pos[1] + b.p[1]), F(this.pos[2] + b.p[2])]; if (VWm.modelDrawn(V, p, F(0.25), ln, gn, k === 0 ? dd : 30000, F(1))) { this.drawn = true; return; } k++; } }   // (modelRender_reset after each draw puts the draw distance back to 30000: only the first bee has the marker's 3700)   // modelRender_draw(bee, scale 0.25)
  leave() { if (!this.chaseOk()) { this.state = 5; this.swarmTarget(this.home, 100); } }   // chBeeSwarm_802CF57C
  sting(P) { const e = this.env; if (!P || !P.hit || e.iframes > 0 || P.state === 0xE || P.state === 0x56) return; P.hit(this.pos.slice(), 0xD); e.iframes = F(1.0); e.hits = (e.hits || 0) + 1; e.lastTouch = { actor: this.roomIndex, sting: true }; }   // player_checkHazardInterrupt(0xD)
  findHive() { let best = null, bd = Infinity; for (const h of this.env.list || []) if (h.id === 0x12 && !h.dead) { const d = dist(this.pos, h.pos); if (d < bd) { bd = d; best = h; } } return bd <= 500 ? best : null; }   // actorArray_findClosestActorFromActorId
  fromGame(g) { super.fromGame(g); this.inited = true; this.vinited = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.n = L.readInt32BE(0); this.home = [0xC, 0x10, 0x14].map(o => F(L.readFloatBE(o))); this.shadowY = F(L.readFloatBE(0x18));
    this.target = g.home.map(F); this.sp = F(g.speed); this.bees = []; for (let i = 0; i < this.n; i++) { const q = g.bees && g.bees[i]; this.bees.push(q ? { p: q.slice(0, 3).map(F), v: q.slice(3, 6).map(F), t: q.slice(6, 9).map(F), a: q.slice(9, 12).map(F) } : { p: [0, 0, 0], v: [0, 0, 0], t: [0, 0, 0], a: [0, 0, 200] }); }   // the bees (bkstate.js: local->unk8)
    this.drawn = !!L[5];   // local->unk5: a bee was drawn (set by the draw, cleared at the end of the update)
    this.hive = this.findHive(); this.hiveState = this.hive ? this.hive.state : null; }
  snapExtra() { return this.bees.map(b => [Math.round(b.p[0]), Math.round(b.p[1]), Math.round(b.p[2]), Math.round(b.a[1])]); }
  save() { const s = super.save(); s.bees = JSON.parse(JSON.stringify(this.bees)); s.hive = undefined; return s; }
  restore(s) { const h = this.hive; super.restore(Object.assign({}, s, { hive: undefined })); this.bees = JSON.parse(JSON.stringify(s.bees)); this.hive = h; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { BeeSwarm }; else root.BeeSwarm = BeeSwarm;
})(typeof self !== 'undefined' ? self : this);
