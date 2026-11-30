// subaddie.js -- Claude 2026-11-30: what every simple enemy shares in the game (src/core2/code_9E370.c "subaddie" and code_A4D00.c movement):
// state + animation from the ActorInfo animation list, the random-chance state changes and random yaw picks (through the game's random
// generator, in the game's order), turning (func_80328DCC), distance tests, "animation is at" tests, and the movement steps of
// func_8032CA80 (forward along yaw, fall onto the map floor; walls: one moving-sphere test, simplified; territories: gccube.c lists from the setup, tools/room_actors.js).
// Subclasses (humanoid.js, crab.js, termite.js) port each actor's own update function.
(function (root) {
const F = Math.fround;
let ACOSF = null; try { if (typeof require !== 'undefined') ACOSF = require('../bkcol.js').ml_acosf; } catch (e) { }
function yawTo(x1, z1, x2, z2) { const dx = F(x2 - x1), dz = F(z2 - z1); const h = F(Math.sqrt(F(F(dz * dz) + F(dx * dx)))); if (!h) return 0;   // func_8025715C
  const s = F(F(100 * dx) / F(100 * h)); const t = ACOSF ? ACOSF(s) : F(Math.asin(Math.max(-1, Math.min(1, s))) * 180 / Math.PI);   // ml_acosf is a sine table
  if (dx >= 0) return dz < 0 ? F(180 - t) : t; return dz < 0 ? F(t + 180) : F(360 - t); }
const mapF = (v, a, b, c, d) => { if (b === a) return d; const r = F(F(F(F(v - a) / F(b - a)) * F(d - c)) + c); return c < d ? Math.min(Math.max(r, c), d) : Math.max(Math.min(r, c), d); };   // ml_map_f
// movement rows of D_8036E5D0 that these actors use: [forward, floor, actors, walls, -, territory]
const ROWS = { 0x0: [1, 1, 0, 1, 0, 1], 0x3: [1, 1, 0, 0, 0, 0], 0xD: [1, 1, 0, 1, 0, 1], 0x11: [1, 1, 1, 1, 0, 1] };
class Subaddie {
  constructor(a, env) { this.env = env; this.id = a.id; this.pos = a.pos.map(F); this.yaw = F(a.yaw); this.yawIdeal = F(a.yaw); this.state = a.start || 1; this.speed = 0;
    this.u38_31 = 0; this.u38_0 = false; this.u10_12 = 0; this.u170 = F(-10); this.lifetime = 0; this.anims = a.anims || []; this.radius = F(a.radius || 50); this.vel = [0, 0, 0];
    this.anim = { id: 0, dur: 1, t: 0, once: false, stopped: false, dir: 1 }; this.soundT = 0; this.setAnimForState(this.state, true); this.dead = false; }
  get rand() { return this.env.rand; }
  // territories (gccube.c): t25 = list + 1 (0 = none), t18 = circle + 1; set at spawn for actors with ACTOR_FLAG_UNKNOWN_0
  terrIndex(p, list, circle) { const T = this.env.terr && this.env.terr[list]; if (!T) return -1; const C = T.c;   // func_80307258
    const inC = c => F(F(F(p[0] - c[0]) * F(p[0] - c[0])) + F(F(p[2] - c[2]) * F(p[2] - c[2]))) < c[3] * c[3]; if (C[circle] && inC(C[circle])) return circle;
    for (let i = 0; i < C.length; i++) if (inC(C[i])) return i; return -1; }
  spawnTerr(p) { const L = this.env.terr || []; this.t25 = 0; this.t18 = 0;   // actor_new with ACTOR_FLAG_UNKNOWN_0: func_80306DDC + func_80307258
    for (let i = 0; i < L.length && !this.t25; i++) for (const c of L[i].c) if (c[1] - 150 < p[1] && p[1] < c[1] + 150 && (p[0] - c[0]) ** 2 + (p[2] - c[2]) ** 2 < c[3] * c[3]) { this.t25 = i + 1; break; }
    if (this.t25) this.t18 = this.terrIndex(p.map(F), this.t25 - 1, 0) + 1; }
  ahead(yaw, dist) { const a = F((yaw - 90) * Math.PI / 180); return [F(this.pos[0] + F(dist * Math.cos(a))), this.pos[1], F(this.pos[2] - F(dist * Math.sin(a)))]; }   // func_80328478
  terrAhead(yaw, dist) { return !this.t25 || this.terrIndex(this.ahead(yaw, dist), this.t25 - 1, this.t18 - 1) !== -1; }     // func_80329078
  playerInTerr() { return !this.t25 || this.terrIndex(this.env.player, this.t25 - 1, this.t18 - 1) !== -1; }                 // func_803292E0
  setAnimForState(s, start) { const A = this.anims[s]; if (A && A[0]) { this.anim.id = A[0]; this.anim.dur = A[1]; this.anim.stopped = false; this.anim.dir = 1; if (start) this.anim.t = 0; } else this.anim.stopped = true; }   // __subaddie_set_state (direction forwards)
  setState(s) { this.state = s; this.setAnimForState(s, true); }                                                                   // subaddie_set_state
  setStateDir(s, t, dir = -1) { this.state = s; this.setAnimForState(s, false); this.anim.t = F(t); if (dir !== -1) this.anim.dir = dir; this.soundT = F(t); }                     // subaddie_set_state_with_direction
  setStateFwd(s) { this.setStateDir(s, 0); }                                                                                        // subaddie_set_state_forward
  maybe(s, chance) { if (this.rand.f() < chance) { this.setState(s); return true; } return false; }                                 // subaddie_maybe_set_state
  maybePos(s, start, chance, dir = -1) { if (this.rand.f() < chance) { this.state = s; this.setAnimForState(s, true); this.anim.t = F(start); if (dir !== -1) this.anim.dir = dir; this.soundT = F(start); return true; } return false; }
  restartMaybe(start, dir, chance) { if (this.rand.f() < chance) { this.anim.t = F(start); if (dir !== -1) this.anim.dir = dir; this.soundT = F(start); this.anim.stopped = false; return true; } return false; }   // func_80328A2C
  pingPong(min, max) { const t = this.anim.t; if (t < min || max <= t) return -1; let d = this.anim.dir;   // func_8032863C: turn the animation round at the ends of [min, max)
    if ((d === 0 && min <= t && t < min + 0.015) || (d === 1 && t < max && max - 0.015 <= t)) { d = d ? 0 : 1; this.anim.dir = d; return d + 2; } return d; }   // ..._position_direction
  randYaw(base, min, max) { const f12 = F((this.rand.f() - 0.5) * (max - min) * 2); const ab = f12 >= 0 ? min : -min; let r = Math.trunc(ab + F(base + f12)); while (r < 0) r += 360; while (r >= 360) r -= 360; this.yawIdeal = F(r); }   // func_80328CEC
  turn(rate) { const a = this.yaw, b = this.yawIdeal; if (a === b) return; let d = F(b - a); if (d >= 180) d = F(d - 360); if (d < -180) d = F(d + 360); const r = Math.trunc(rate); d = d > 0 ? Math.min(d, r) : Math.max(d, -r); let y = F(d + a); while (y < 0) y = F(y + 360); while (y >= 360) y = F(y - 360); this.yaw = y; }   // subaddie_turnToYaw (divisor 1)
  near(dist) { const p = this.env.player; const dx = this.pos[0] - p[0], dy = this.pos[1] - p[1], dz = this.pos[2] - p[2]; return F(F(F(dx * dx) + F(dy * dy)) + F(dz * dz)) < dist * dist; }
  nearActive(dist) { return this.env.playerActive !== false && this.near(dist); }
  yawToPlayer() { const p = this.env.player; return Math.trunc(yawTo(this.pos[0], this.pos[2], p[0], p[2])); }
  facing(r) { const v = Math.trunc(this.yaw - this.yawIdeal); return -r <= v && v <= r; }
  facingYaw(r, y) { const v = Math.trunc(this.yaw - y); return -r <= v && v <= r; }
  atAnim(x) { const f2 = this.anim.t, s = this.soundT; if (f2 === s) return false; if (this.anim.dir !== 0) return s < f2 ? (s <= x && x < f2) : (s <= x || x < f2); return f2 < s ? (x <= s && f2 < x) : (x <= s || f2 < x); }   // actor_animationIsAt
  // func_8032CA80: returns the bits of the steps that hit something (0x8 walls, 0x20 territory, 0x4 another actor)
  move(row) { const R = ROWS[row] || ROWS[0]; const old = this.pos.slice(); let flags = 0; const W = this.env.world;
    if (R[0]) { const a = F((this.yaw - 90) * Math.PI / 180); this.pos[0] = F(this.pos[0] + F(this.speed * Math.cos(a))); this.pos[2] = F(this.pos[2] - F(this.speed * Math.sin(a))); }
    if (R[1] && W) { const h = F(this.radius / 3); const s = [this.pos[0], F(this.pos[1] + h), this.pos[2]], e = [this.pos[0], F(this.pos[1] + this.u170), this.pos[2]], n = [0, 0, 0];
      const dt = this.env.dt; this.u170 = (-h < F(dt * F(this.u170 * 40))) ? F(dt * F(this.u170 * 40)) : F(-h);
      const t = W.mapLine ? W.mapLine(s, e, n, 0x5E0000) : null; if (t) { this.u170 = F(-10); this.pos[0] = e[0]; this.pos[1] = e[1]; this.pos[2] = e[2]; } else this.pos[1] = F(Math.max(-100000, this.pos[1] + this.u170)); }
    const wallsHere = !this.t25 || !!((this.env.terr[this.t25 - 1] || { c: [] }).c[this.t18 - 1] || [])[4];   // func_8032C280 (func_80307390)
    if (R[3] && wallsHere && W && W.moving_sphere) { const r = this.radius, p1 = [old[0], F(old[1] + r), old[2]], p2 = [this.pos[0], F(this.pos[1] + r), this.pos[2]], n = [0, 0, 0];
      const t = W.moving_sphere(p1, p2, r, n, 3, 0x5E0000); if (t && Math.abs(n[1]) < 0.7) { this.pos[0] = p2[0]; this.pos[2] = p2[2]; flags |= 8; } }
    if (R[5] && this.t25) { const k = this.terrIndex(this.pos, this.t25 - 1, this.t18 - 1); if (k === -1) { this.pos = old.slice(); flags |= 0x20; } else this.t18 = k + 1; }   // func_8032C79C: stay inside the territory
    return flags; }
  // the game's actor loop (func_803268B4): AI when Banjo is within the ActorInfo activity distance, then the animation timer
  // the game's actor loop (func_803268B4): the AI runs on an actor's first update, and after that only while Banjo is within its activity
  // distance (ActorInfo unk18) and "active" (func_8028F098: not being hurt, talking, dying, jiggy / note-door dances); the animation always runs
  update() { if (this.dead) return; const run = !this.active || !this.seen || this.nearActive(this.active); this.seen = true;
    if (run) { this.steps(); this.soundT = this.anim.t; } this.animStep(); }
  steps() { }
  animStep() { const a = this.anim; if (a.stopped || !(a.dur > 0)) return; let d = F(this.env.dt / a.dur); if (a.dir === 0) d = -d; let t = F(a.t + d);   // anctrl looped / once updates
    if (a.once) { if (t < 0) { t = 0; a.stopped = true; } else if (t > 0.999999) { t = F(0.9999989867210388); a.stopped = true; } } else { if (t < 0) t = F(t + 1); t = F(t - Math.trunc(t)); } a.t = t; }
  onTouchPlayer() { }        // the actor's own touch script (turn away etc.)
  collide(t, P) { if (t === 0) this.onTouchPlayer(P); else if (t === 1) this.ow(P); else this.die(P); }   // marker_callCollisionFunc: touch / ow / die
  ow() { } die() { this.dead = true; }
  get hurtsPlayer() { return true; }
  // the actor as a savestate has it (bkstate.js actors[]): positions, state, counters, animation
  fromGame(g) { this.pos = g.pos.map(F); this.yaw = F(g.yaw); this.yawIdeal = F(g.yawIdeal); this.state = g.state; this.speed = F(g.speed); this.u38_31 = g.u38_31; this.u38_0 = !!g.u38_0; this.u10_12 = g.u10_12;
    this.lifetime = F(g.lifetime); this.soundT = F(g.soundT); if (g.t25 != null) { this.t25 = g.t25; this.t18 = g.t18; } this.vel = g.vel.map(F); this.health = [g.health[0], g.health[1], g.u166]; this.seen = true; this.collidable = !!g.collidable; if (g.marker) this.markerId = g.marker; this.inited = !!g.initialized;
    if (g.anim && g.anim.t != null) { const A = this.anim; A.id = g.anim.id; A.t = F(g.anim.t); A.dur = F(g.anim.dur); A.once = g.anim.type === 1; A.stopped = g.anim.type === 3; A.dir = g.anim.dir ? 1 : 0; } }
  save() { const s = {}; for (const k of Object.keys(this)) { if (k === 'env' || k === 'anims' || k === 'T') continue; const v = this[k]; s[k] = Array.isArray(v) ? v.slice() : (v && typeof v === 'object') ? Object.assign({}, v) : v; } return s; }
  restore(s) { for (const k in s) { const v = s[k]; this[k] = Array.isArray(v) ? v.slice() : (v && typeof v === 'object') ? Object.assign({}, v) : v; } }
}
Subaddie.yawTo = yawTo; Subaddie.mapF = mapF;
if (typeof module !== 'undefined' && module.exports) module.exports = { Subaddie, yawTo, mapF }; else root.Subaddie = Subaddie;
})(typeof self !== 'undefined' ? self : this);
