// bossboombox.js -- Claude 2026-11-30: the Boss Boom Box fight in Rusty Bucket Bay (map 0x3A; src/RBB/ch/bossboombox.c and its controller
// 0x2AD, src/RBB/ch/bossboomboxctrl.c). The controller spawns the largest box (0x281, scale 1.1). It waits until Banjo is within 1200, then
// plays its appear animation (2.4 s; the meeting dialog closes at once here, so the fight starts after it), then hops at Banjo: each hop
// (animation 0x147, 1 / speed x randf2(1, 1.1) s, moving from 10 % to 60 % of it) goes 300 / speed toward him on the floor (y 0), inside the
// room (x +-1400, z +-1200 less 300 x size), turning 90 degrees when he is more than 0.7 to its side; its hop line must be free in the shared
// list of reserved hop lines (func_803342AC, radius 400 x size, the small Boom Boxes use the same list), else up to 10 random tries within
// 300 x size, else it hops in place. Touching Banjo or being rolled/pecked into pushes it back (50 x (2 + the game's last hit value)); an
// attack that hurts it adds 5 (Banjo; 1 for an egg) and pushes it back, and when the sum reaches its limit (20, 15, 10, 5) it breaks: it
// slides 300 away from Banjo (animation 0x148) and splits into two of the next size (200 x size to each side, 80 x size up), which pop out
// in place (one hop animation) before they start hopping. The eighth smallest box broken brings the jiggy back.
// Random numbers: the hop lengths and tries and the landing sound pitch, in the game's order. Not modelled: the smoke and plank particles
// (they use random numbers too), Banjo being held still during the appear cutscene and dialog, the jiggy (hidden, then drawn where the game
// spawns it), the Furnace Fun version.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const { Skel } = typeof require !== 'undefined' ? require('./skel.js') : root;
const reserve = (typeof require !== 'undefined' ? require('./boombox.js').BoomBox : root.BoomBox).reserve;
const len = v => F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2]))));
const setLen = (v, l) => { const m = len(v); if (m !== 0) { const k = F(l / m); for (let i = 0; i < 3; i++) v[i] = F(v[i] * k); } return v; };   // ml_vec3f_set_length
// chBossBoomBoxTable: [size, speed divisor, hits to break, model selector, smoke count, sound pitch, volume]
const TAB = [[1.1, 1.0, 20, 1, 5, 0.9, 0.8], [0.75, 1.0, 15, 2, 4, 1.1, 0.9], [0.5, 2.0, 10, 2, 3, 1.3, 1.0], [0.25, 2.0, 5, 2, 2, 1.5, 1.1]].map(r => r.map(F));
const MODEL = 0x428, ANIMS = [0x146, 0x147, 0x148];
const free = (env, k) => { if (k) { const P = env.paths; if (P && P[k - 1]) P[k - 1].used = false; } };   // func_803343F8
class BossBoomBox extends Subaddie {
  constructor(k, pos, env) { super({ id: 0x281 + k, pos, yaw: 0, anims: [] }, env); this.k = k; this.name = 'boss boom box ' + ['largest', 'large', 'medium', 'small'][k]; this.markerId = 0x1A1 + k;
    this.state = 0; this.vinit = false; this.sk = new Skel(); this.dmg = 0; this.path = 0; this.cur = this.pos.slice(); this.tgt = this.pos.slice(); this.u24 = 0; this.turnTo = 0; this.t2 = -1; this.collidable = true; this.roomIndex = -1;
    this.anim = { id: 0, t: 0, dur: 1, stopped: true }; }
  get T() { return TAB[this.k]; }
  clamp(p) { const d = F(this.T[0] * 300);   // func_8038CA70
    if (F(p[0] - d) < -1400) p[0] = F(-1400 + d); if (1400 < F(p[0] + d)) p[0] = F(1400 - d); if (F(p[2] - d) < -1200) p[2] = F(-1200 + d); if (1200 < F(p[2] + d)) p[2] = F(1200 - d); }
  take() { const u = F(300 * this.T[0]); return reserve(this.env, [this.cur[0], F(this.cur[1] + u), this.cur[2]], [this.tgt[0], F(this.tgt[1] + u), this.tgt[2]], F(this.T[0] * 400)); }   // RBB_func_8038CBF0
  setNext(n) { const env = this.env, T = this.T; const pl = (env.feet || env.player).slice(); pl[1] = 0;   // chBossBoomBox_setState
    const v = [F(pl[0] - this.pos[0]), F(pl[1] - this.pos[1]), F(pl[2] - this.pos[2])];
    if (this.state === 2) env.bbJiggyHidden = true; if (this.state === 7) this.collidable = true;
    this.cur = this.pos.slice(); this.u24 = this.turnTo = this.yaw; this.state = n; free(env, this.path); this.path = 0;
    if (n === 1) { this.sk.set(0x146, 0, 2.0); this.sk.setBehavior(Skel.STOP); }
    if (n === 2) { this.sk.set(0x146, 0, 2.4); this.sk.setBehavior(Skel.ONCE); this.t2 = 0; }   // + music, cutscene camera, the meeting dialog at 2.4 s
    if (n === 3 || n === 4) { this.sk.set(0x147, 0.2, F((1.0 / T[1]) * this.rand.f2(1.0, 1.1))); this.sk.setBehavior(Skel.ONCE);
      setLen(v, n === 4 ? F(-50 * (2 + (env.d564 | 0))) : F(300.0 / T[1])); this.tgt = [F(v[0] + this.pos[0]), 0, F(v[2] + this.pos[2])]; this.clamp(this.tgt); }
    if (n === 5) { this.collidable = false; this.sk.set(0x148, 0.2, 1.0); this.sk.setBehavior(Skel.ONCE); setLen(v, -300); this.tgt = [F(v[0] + this.pos[0]), 0, F(v[2] + this.pos[2])]; this.clamp(this.tgt); }
    if (n === 6) { this.dead = true;   // func_80326310: removed
      if (this.k === 3) { if (++env.bbCount === 8) { env.bbDone = true; env.bbJiggy = [Math.trunc(this.pos[0]), Math.trunc(this.pos[1]) + 40, Math.trunc(this.pos[2])]; } }   // chbossboombox_respawnJiggy + the dialog
      else { const d = T[0]; for (const s of [1, -1]) (env.bbQueue || (env.bbQueue = [])).push([this.k + 1, [F(this.pos[0] + F(s * F(200 * d))), F(this.pos[1] + F(80 * d)), this.pos[2]]]); } }   // SPAWNQUEUE_ADD_ACTOR_F32 x 2
    if (n === 7) { this.collidable = false; this.sk.set(0x147, 0, 1.0); this.sk.setBehavior(Skel.ONCE); this.cur = this.pos.slice(); this.tgt = this.pos.slice(); this.path = this.take(); }
    if (n === 3 || n === 4 || n === 5) { this.path = this.take();
      if (this.path === 0) { const d = F(T[0] * 300); let i = 0;
        for (; i < 10; i++) { this.tgt[0] = F(this.cur[0] + this.rand.f2(-d, d)); this.tgt[2] = F(this.cur[2] + this.rand.f2(-d, d)); this.clamp(this.tgt); this.path = this.take(); if (this.path) break; }
        if (i === 10) this.tgt = [this.cur[0], 0, this.cur[2]]; } }
    if (n === 3) { const [, , side] = Subaddie.sideAngle(this.pos, F(this.yaw - 90), pl); if (0.7 < side) this.turnTo = F(this.turnTo + 90); else if (side < -0.7) this.turnTo = F(this.turnTo - 90); } }
  onTouchPlayer() { this.setNext(4); }   // chBossBoomBox_hitPlayer
  ow() { this.setNext(4); }
  die(P) { this.dmg += 5; this.setNext(this.dmg >= this.T[2] ? 5 : 4); }   // func_8038D7E8: Banjo's marker (id 0) adds 5, an egg (id 1) adds 1
  update() { if (this.dead) return; const env = this.env, dt = env.dt, p = env.feet || env.player, sk = this.sk;
    const fin = () => { sk.update(dt); this.anim = { id: sk.id, t: sk.p, dur: sk.dur, stopped: sk.behavior === Skel.STOP }; };
    if (!this.vinit) { this.vinit = true; this.dmg = 0; this.path = 0; this.scale = this.T[0]; if (this.k === 0) this.yaw = F(270);
      if (this.k === 0) { this.setNext(1); env.bbCount = 0; } else this.setNext(7); return fin(); }
    if (this.state === 2 && this.t2 >= 0) { this.t2 = F(this.t2 + dt); if (this.t2 >= 2.4) { this.t2 = -1; this.setNext(3); } }   // timedFunc at 2.4 s: the dialog (closed at once here), then func_8038CB68 -> state 3
    if (this.state === 1 && Math.hypot(this.pos[0] - p[0], this.pos[1] - p[1], this.pos[2] - p[2]) < 1200) this.setNext(2);
    if (this.state === 2 && sk.id === 0x146 && sk.loops > 0) { sk.set(0x147, 0.2, 1.0); sk.setBehavior(Skel.LOOP); }
    if ((this.state === 2 || this.state === 3 || this.state === 4) && sk.id === 0x147) { const a = sk.prev, b = sk.p;
      if (a < 0.6 && 0.6 <= b) this.rand.f2(-0.05, 0.05);   // the landing sound's pitch
      /* a < 0.1 <= b: the dust puff (func_8038C39C, particles not modelled) */ }
    if (this.state === 3 || this.state === 4) { const b = sk.p;
      if (0.1 <= b && b <= 0.6) { const t = F((b - 0.1) / 0.5); for (let i = 0; i < 3; i++) this.pos[i] = F(this.cur[i] + F(F(this.tgt[i] - this.cur[i]) * t)); this.yaw = F(this.u24 + F(t * F(this.turnTo - this.u24))); }
      if (sk.loops > 0) this.setNext(3); }
    if (this.state === 5) { if (sk.loops > 0) this.setNext(6); else { let t = sk.p; t = t <= 0.3 ? F(t / 0.3) : 1; for (let i = 0; i < 3; i++) this.pos[i] = F(this.cur[i] + F(F(this.tgt[i] - this.cur[i]) * t)); } }
    if (this.state === 7 && sk.loops > 0) this.setNext(3);
    if (!this.dead) fin(); }
  sel() { const d = this.T[3] | 0, w = this.state === 4 ? 2 : 1; return d === 1 ? { 1: 1, 2: w, 4: w, 5: w } : { 1: d, 3: w, 6: w, 7: w }; }   // chBossBoomBox_draw: appendage visibility
  save() { const s = super.save(); s.sk = this.sk.save(); delete s.bones; delete s.mdl; return s; }
  restore(s) { const k = s.sk; super.restore(Object.assign({}, s, { sk: undefined })); this.sk = new Skel(); this.sk.restore(k); }
}
// chBossBoomBoxCtrl: spawns the largest box at its own position; the boxes are its children here (updated newest first, as the game's
// actor array runs from the end), with the split boxes from the spawn queue added at the start of the next update
class BossBoomBoxCtrl extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'boss boom box control'; this.hidden = false; this.collidable = false; this.vinit = false; this.children = []; this.jiggyIndex = -1; env.d564 = env.d564 || 0; }
  ow() { } die() { } onTouchPlayer() { }
  add(k, pos) { const b = new BossBoomBox(k, pos, this.env); b.mdl = this.childMdl || null; b.radius = F(this.childR || 50); if (this.pose) b.bones = () => this.pose(b.sk.id, b.sk.p); this.children.unshift(b); return b; }
  preUpdate() { this.children = this.children.filter(c => !c.dead); const q = this.env.bbQueue; if (q && q.length) { for (const [k, pos] of q) this.add(k, pos); q.length = 0; } }
  update() { if (!this.vinit) { this.vinit = true; (this.env.bbQueue || (this.env.bbQueue = [])).push([0, this.pos.slice()]); this.state = 1; } }
  hides() { return this.env.bbJiggyHidden && this.jiggyIndex >= 0 ? [this.jiggyIndex] : []; }
  snapExtra() { const r = this.children.filter(c => !c.dead).map(c => [+(c.pos[0] - this.pos[0]).toFixed(2), +(c.pos[1] - this.pos[1]).toFixed(2), +(c.pos[2] - this.pos[2]).toFixed(2), +c.yaw.toFixed(1), 'mdl', MODEL, c.T[0], c.sk.id, +c.sk.p.toFixed(4), c.sel()]);
    const j = this.env.bbJiggy; if (j) r.push([j[0] - this.pos[0], j[1] - this.pos[1], j[2] - this.pos[2], 0, 'mdl', 0x35F, 1, 0, 0, null]); return r; }
  save() { return { vinit: this.vinit, state: this.state, c: this.children.map(c => c.save()), q: JSON.stringify(this.env.bbQueue || []), e: { n: this.env.bbCount, h: this.env.bbJiggyHidden, j: this.env.bbJiggy, d: this.env.bbDone, d564: this.env.d564 } }; }
  restore(s) { this.vinit = s.vinit; this.state = s.state; this.env.bbQueue = JSON.parse(s.q); Object.assign(this.env, { bbCount: s.e.n, bbJiggyHidden: s.e.h, bbJiggy: s.e.j, bbDone: s.e.d, d564: s.e.d564 });
    this.children = []; for (let i = s.c.length - 1; i >= 0; i--) { const x = s.c[i]; const b = this.add(x.k, x.pos); b.restore(x); } }
}
BossBoomBoxCtrl.CHILD_MODEL = MODEL; BossBoomBoxCtrl.ANIMS = ANIMS;
if (typeof module !== 'undefined' && module.exports) module.exports = { BossBoomBox, BossBoomBoxCtrl }; else { root.BossBoomBox = BossBoomBox; root.BossBoomBoxCtrl = BossBoomBoxCtrl; }
})(typeof self !== 'undefined' ? self : this);
