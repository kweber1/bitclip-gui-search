// snowman.js -- Claude 2026-11-30: Sir Slush (actor 0x124, Freezeezy Peak / Click Clock Wood winter; src/core2/ch/snowman.c chSnowman_update)
// and his snowballs (actor 0x125, src/core2/ch/snowball.c chSnowball_update), which are his children here.
// He turns to Banjo (6 an update) while Banjo is within 3150 and active (else he sinks into his hiding pose); when Banjo is 500-2750
// away (within 500 in height for selector 0x33), he faces him within 3 and is not under water, he throws (animation 0x109, 4 s): the
// snowball leaves his hand (model point 5) at 58 %, then 0.4 s of rest (counted every other update unless Banjo flies). The snowball
// notes Banjo's feet the update after it is thrown and flies the next one at where he will be (his movement over 21 or 43 updates
// ahead, by the global timer), 1/32 of the way an update plus 32 up, falling 2 an update; from its 6th update it tests the room and
// props with a moving sphere (1.2 x its size): it bursts on ground, or sinks in water (a random splash pitch). Gone after 6 s or below
// -1000. Touching Banjo hurts him (collision table) and bursts it. Random numbers in the game's order (his start animation time, the
// throw sound pitches). Not modelled: the hat he loses, the slalom / twinkly special cases.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const UNDER = new Set([0x2B, 0x2C, 0x30, 0x39]);
class Snowball extends Subaddie {
  constructor(a, env, pos) { super(Object.assign({ id: 0x125, pos: pos, yaw: 0, start: 1 }, a), env); this.name = 'snowball'; this.started = 0; this.noted = [0, 0, 0]; this.n = 0; this.inited = false; this.markerId = 0xB2; this.pitch = 0; this.collidable = true; }
  die() { this.dead = true; }                                                                             // __chSnowball_actorCollisionCallback
  update() { if (this.dead) return; const p = this.env.feet || this.env.player;
    if (!this.inited) { if (this.started === 0) { this.noted = p.slice(); this.started = 1; return; }
      this.inited = true; const q = [p[0], F(p[1] + 1), p[2]]; const k = (this.env.globalTimer & 1) ? 0x15 : 0x2B; const t = [0, 1, 2].map(i => F(q[i] + F(F(q[i] - this.noted[i]) * k)));
      this.vel = [F(F(t[0] - this.pos[0]) / 32), F(F(F(t[1] - this.pos[1]) / 32) - -32), F(F(t[2] - this.pos[2]) / 32)]; this.n = 0; this.lifetime = 6; }
    if (this.state === 1) { const s = this.pos.slice(); for (let i = 0; i < 3; i++) this.pos[i] = F(this.pos[i] + this.vel[i]); this.vel[1] = F(this.vel[1] - 2);
      this.pitch = F(this.pitch + 10); this.yaw = F(this.yaw + 10); if (this.pitch > 360) this.pitch = F(this.pitch - 360); if (this.yaw > 360) this.yaw = F(this.yaw - 360);
      if (this.n >= 6) { const W = this.env.world; const n = [0, 0, 0]; const t = W && W.moving_sphere ? W.moving_sphere(s, this.pos.slice(), F(this.radius * 1.2), n, 5, 0) : null;
        if (t) { if ((t.flags || 0) & 0x20000) { this.rand.f2(0.8, 1.2); this.collidable = false; this.state = 2; } else this.dead = true; return; } }
      this.n++; if (this.lifetime > 0) this.lifetime = F(this.lifetime - this.env.dt); else this.dead = true; if (this.pos[1] < -1000) this.dead = true; }
    else if (this.state === 2) { for (let i = 0; i < 3; i++) { this.vel[i] = F(this.vel[i] * 0.7); this.pos[i] = F(this.pos[i] + this.vel[i]); } } }
}
class Snowman extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'sir slush'; this.sel = a.selector | 0; this.vinit = false; this.rest = 0; this.inHand = 0; this.hat = 1; this.drawn = 0; this.children = []; this.ballR = 30; }
  markerFor(v) { return v === 0xB ? 0x287 : 0xB1; }   // __chSnowman_func_802E1F70
  water() { const P = this.env.P; return !!(P && UNDER.has(P.state)); }
  inRange() { const p = this.env.feet || this.env.player; if (this.sel === 0x33 && (F(this.pos[1] + 500) < p[1] || p[1] < F(this.pos[1] - 500))) return false; return this.nearActive(2750) && !this.nearActive(500); }
  zone() { if (this.env.map !== 0x46) return false; const p = this.env.feet || this.env.player; return (p[0] - 350) ** 2 + (p[2] - 65) ** 2 < 900 * 900; }   // __chSnowman_CCW_playerInProtectedZone
  aim() { this.yawIdeal = F(this.yawToPlayer()); this.turn(6); }
  idle() { this.setStateDir(1, 0.01, 1); this.anim.once = false; this.rest = 0.4; }
  die() { this.dead = true; this.collidable = false; }                                                    // __chSnowman_deathCallback
  throwBall() { const at = this.refPoint ? this.refPoint(5) : null; const p = at || [this.pos[0], F(this.pos[1] + 150), this.pos[2]];   // __chSnowman_spawnSnowball
    const b = new Snowball({ radius: this.ballR, anims: [] }, this.env, p.map(F)); b.mdl = this.ballMdl || null; b.scale = 1; this.children.unshift(b); }
  steps() { const dt = this.env.dt, A = this.anim; this.children = this.children.filter(c => !c.dead);
    if (!this.vinit) { this.vinit = true; this.collidable = true; this.inHand = 0; this.hat = 1; this.drawn = 0; this.rest = 0; A.t = F(this.rand.f()); }
    if (!this.near(4000)) return; this.drawn = 1;
    switch (this.state) {
      case 1: this.inHand = 0; this.hat = 1; this.aim();
        if (!this.nearActive(3150)) { this.setStateDir(3, 0.01, 1); A.once = true; }
        else if (0 < this.rest) { const P = this.env.P; if ((this.env.globalTimer & 1) || (P && (P.state === 0x23 || P.state === 0x24))) this.rest = F(this.rest - dt); }
        else if (this.inRange() && (F(this.yaw - this.yawIdeal) < 3 && -3 < F(this.yaw - this.yawIdeal)) && !this.water() && !this.zone()) { this.setStateDir(2, 0.01, 1); A.once = true; } break;
      case 2: if (!this.nearActive(3150)) { this.setStateDir(3, 0.01, 1); A.once = true; }
        else if (0.98 < A.t || !this.inRange() || this.water() || this.zone()) this.idle();
        else { if (A.t < 0.45) this.aim(); if (this.atAnim(0.15)) this.rand.f2(1.35, 1.5);
          if (this.atAnim(0.45)) this.inHand = 1; else if (this.atAnim(0.58) && this.drawn) { this.rand.f2(0.95, 1.05); this.throwBall(); this.inHand = 0; } } break;
      case 3: if (this.nearActive(3150)) this.idle(); break; } }
  snapExtra() { return this.children.filter(c => !c.dead).map(c => [Math.round(c.pos[0] - this.pos[0]), Math.round(c.pos[1] - this.pos[1]), Math.round(c.pos[2] - this.pos[2]), Math.round(c.yaw), 'ball']); }
  save() { const s = super.save(); s.children = this.children.map(c => c.save()); return s; }
  restore(s) { super.restore(Object.assign({}, s, { children: undefined })); this.children = (s.children || []).map(x => { const b = new Snowball({ radius: this.ballR, anims: [] }, this.env, x.pos); b.restore(x); return b; }); }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; const L = Buffer.from(g.local, 'hex'); this.rest = F(L.readFloatBE(4)); this.inHand = L[9]; this.hat = L[0xA]; this.drawn = L[0xB]; }
}
Snowman.BALL_MODEL = 0x378;
if (typeof module !== 'undefined' && module.exports) module.exports = { Snowman, Snowball }; else { root.Snowman = Snowman; root.Snowball = Snowball; }
})(typeof self !== 'undefined' ? self : this);
