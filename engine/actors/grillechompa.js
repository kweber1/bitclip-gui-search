// grillechompa.js -- Claude 2026-11-30: Grille Chompa (Clanker's Cavern, Rusty Bucket Bay kitchen); src/core2/ch/grillechompa.c.
// It sits in its grille: wakes when Banjo is within 400 x scale, waits (0.5-1 s random after an attack), and when he is within 300 x scale
// it bites after 0.2 s (bite animation ASSET_15A, random length 2.3-2.7 s); it can hurt Banjo until 59 % of the bite. Back to sleep
// beyond 500 x scale. Random draws in the game's order, including the bite sound's random pitch (randf2(0.95, 1.05) at 11 %, 32 %
// and 53 % of the bite). Exact except the RBB-kitchen side test is left out (only bites when Banjo is in front of it there).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class GrilleChompa extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'grille chompa'; this.scale = F(a.scale || 1); this.wait = 0; this.attacking = false;
    this.sk = { id: 0x15A, p: F(0.99), prev: F(0.99), dur: F(2.5), behavior: 'stopped', loops: 0 }; this.state = 0; this.setNext(1); this.anim = { id: 0x15A, t: this.sk.p, dur: 2.5, stopped: true }; }
  setNext(n) { const sk = this.sk; this.attacking = false;
    if (n === 1 || n === 2) { Object.assign(sk, { id: 0x15A, p: F(0.99), prev: F(0.99), dur: F(2.5), behavior: 'stopped', loops: 0 }); this.wait = this.state === 4 ? F(this.rand.f2(0.5, 1.0)) : 0; }
    if (n === 3) this.wait = F(0.2);
    if (n === 4) { this.attacking = true; Object.assign(sk, { id: 0x15A, p: 0, prev: 0, loops: 0, behavior: 'once' }); sk.dur = F(this.rand.f2(2.3, 2.7)); }
    if (n === 5) Object.assign(sk, { id: 0x15B, p: 0, prev: 0, dur: F(2.0), behavior: 'once', loops: 0 });
    this.state = n; }
  get hurtsPlayer() { return this.state === 4 && this.attacking; }
  fromGame(g) { super.fromGame(g); const L = Buffer.from(g.local, 'hex'); this.wait = F(L.readFloatBE(0)); if (g.skel) { const k = g.skel; Object.assign(this.sk, { id: k.id, p: F(k.p), prev: F(k.prev), dur: F(k.dur), behavior: k.behavior === 2 ? 'once' : k.behavior === 4 ? 'stopped' : 'loop', loops: k.loops }); this.attacking = this.state === 4 && g.marker === 0x29; } }
  get collidable() { return this.state === 4; } set collidable(v) { }                               // actor_collisionOn only while attacking (chGrilleChompa_setNextState)
  get markerId() { return this.state === 4 && this.attacking ? 0x29 : 0x1CF; } set markerId(v) { }   // MARKER_29 until 0.59 of the bite, then MARKER_1CF
  ow() { } die() { this.setNext(5); }                                         // func_80356BF4 (sound), func_80356C24
  update() { const dt = this.env.dt, p = this.env.player; const d = Math.hypot(this.pos[0] - p[0], this.pos[1] - p[1], this.pos[2] - p[2]); const s = this.scale;
    if (this.state === 1 && d < s * 400) this.setNext(2);
    if (this.state === 2) { if (0 < this.wait) this.wait = F(this.wait - dt); else if (d < s * 300) this.setNext(3); else if (s * 500 < d) this.setNext(1); }
    if (this.state === 3) { this.wait = F(this.wait - dt); if (this.wait <= 0) { this.wait = 0; this.setNext(4); } }
    if (this.state === 4) { const a = this.sk.prev, b = this.sk.p; if (a < 0.59 && 0.59 <= b) this.attacking = false;
      for (const x of [0.11, 0.32, 0.53]) if (a < x && x <= b) this.rand.f2(0.95, 1.05);   // the bite sound's random pitch
      if (this.sk.loops > 0) this.setNext(2); }
    if (this.state === 5 && this.sk.loops > 0) this.setNext(6);
    const sk = this.sk; sk.prev = sk.p; if (sk.behavior === 'once' && sk.loops === 0) { sk.p = F(sk.p + F(dt / sk.dur)); if (sk.p >= 1) { sk.p = F(0.99999); sk.loops++; } }   // skeletalAnim_update after the AI
    this.anim = { id: sk.id, t: sk.p, dur: sk.dur, stopped: sk.behavior !== 'once' }; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { GrilleChompa }; else root.GrilleChompa = GrilleChompa;
})(typeof self !== 'undefined' ? self : this);
