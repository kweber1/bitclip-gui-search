// subaddie.js -- Claude 2026-11-30: what every simple enemy shares in the game (src/core2/code_9E370.c "subaddie" and code_A4D00.c movement):
// state + animation from the ActorInfo animation list, the random-chance state changes and random yaw picks (through the game's random
// generator, in the game's order), turning (func_80328DCC), distance tests, "animation is at" tests, and the movement steps of
// func_8032CA80 (forward along yaw, fall onto the map floor, walls (func_8032BD88), bumping another actor of the same kind; territories: gccube.c lists from the setup, tools/room_actors.js).
// Subclasses (humanoid.js, crab.js, termite.js) port each actor's own update function.
(function (root) {
const F = Math.fround; const BAD_DTOR = 3.141592654 / 180.0;
let ACOSF = null, SIN = null, BKM = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); ACOSF = bk.ml_acosf; SIN = { lib_sinf: bk.lib_sinf, lib_cosf: bk.lib_cosf }; BKM = bk.Mtx; } } catch (e) { }
function yawTo(x1, z1, x2, z2) { const dx = F(x2 - x1), dz = F(z2 - z1); const h = F(Math.sqrt(F(F(dz * dz) + F(dx * dx)))); if (!h) return 0;   // func_8025715C
  const s = F(F(100 * dx) / F(100 * h)); const t = ACOSF ? ACOSF(s) : F(Math.asin(Math.max(-1, Math.min(1, s))) * 180 / Math.PI);   // ml_acosf is a sine table
  if (dx >= 0) return dz < 0 ? F(180 - t) : t; return dz < 0 ? F(t + 180) : F(360 - t); }
const mapF = (v, a, b, c, d) => { if (b === a) return d; const r = F(F(F(F(v - a) / F(b - a)) * F(d - c)) + c); return c < d ? Math.min(Math.max(r, c), d) : Math.max(Math.min(r, c), d); };   // ml_map_f
// movement rows of D_8036E5D0 (code_A4D00.c): [forward, floor, actors, walls, -, territory]
//   forward 1 = func_8032C404 (along the yaw), 2 = func_8032C2F0 (along yaw and pitch: swimmers and fliers)
//   floor 1 = func_8032C4AC (fall onto the map floor), 2 = func_8032C660 (stay 130 under the water surface)
//   actors 1 = func_8032C9C0 (bump into one of its own kind)
//   walls 1 = func_8032C280 (func_8032BD88 where the territory circle allows), 2 = func_8032BD88 always, 3 = func_8032BC90 (not ported)
//   territory 1 = func_8032C79C (stay inside the territory circles), 2 = func_8032C6E0 (stay inside the room model's volume, e.g. its water)
const ROWS = { 0x0: [1, 1, 0, 1, 0, 1], 0x1: [1, 1, 0, 2, 0, 0], 0x2: [1, 1, 0, 0, 0, 1], 0x3: [1, 1, 0, 0, 0, 0], 0x4: [1, 0, 0, 1, 0, 1], 0x5: [1, 0, 0, 2, 0, 0], 0x6: [1, 0, 0, 0, 0, 1], 0x7: [1, 0, 0, 0, 0, 0],
  0x8: [2, 2, 0, 1, 0, 1], 0x9: [2, 2, 0, 2, 0, 0], 0xA: [2, 2, 0, 1, 1, 1], 0xB: [2, 2, 0, 2, 1, 0], 0xC: [0, 0, 0, 3, 0, 0], 0xD: [2, 1, 0, 1, 0, 2], 0xE: [2, 2, 0, 0, 0, 2], 0xF: [2, 2, 0, 2, 0, 2],
  0x10: [0, 0, 0, 3, 0, 2], 0x11: [1, 1, 1, 1, 0, 1], 0x12: [1, 1, 2, 1, 0, 1], 0x13: [1, 0, 0, 0, 0, 2] };
// func_80258A4C: [horizontal distance, distance in front (x100), side angle (-1..1; +-1 when behind)] of t seen from pos facing yaw
function sideAngle(pos, yaw, t) { const d = [F(t[0] - pos[0]), 0, F(t[2] - pos[2])]; const a = F(F(yaw) * BAD_DTOR), c = SIN ? SIN.lib_cosf(a) : F(Math.cos(a)), s = SIN ? SIN.lib_sinf(a) : F(Math.sin(a)); const dir = [F(F(0 * s) + F(100 * c)), 0, F(F(0 * c) - F(100 * s))];
  const h = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[2] * d[2])))); const fr = F(F(d[0] * dir[0]) + F(d[2] * dir[2])); const v = F(F(Math.sqrt(F(F(dir[2] * dir[2]) + F(dir[0] * dir[0])))) * h);
  let side = v ? F(F(F(dir[2] * d[0]) - F(dir[0] * d[2])) / v) : 0; if (fr < 0) side = side < 0 ? -1 : 1; return [h, fr, side]; }
// bundles (code_41FB0.c): gBundle_array rows [flags, count, vx, random vx, vy, random vy, vz, random vz, bounce, yaw]. A hit whose collision
// table entry has a knockback value (unkBit7) turns the actor itself into a bundle (func_8032B5C0: BUNDLE_18 + it, or BUNDLE_21 + it with
// ACTOR_FLAG_UNKNOWN_21): it then flies on that velocity after each update (bundle_update) whatever its own code does.
const BUNDLES = [[0x0021, 5, 125, 25, 725, 125, 125, 25, 0.6, 0], [0x0021, 5, 100, 50, 500, 250, 100, 50, 0.6, 0], [0x0021, 1, 0, 0, 550, 250, 200, 0, 0.6, 0], [0x0021, 1, 100, 50, 500, 250, 100, 50, 0.6, 0], [0x0021, 1, 100, 50, 500, 250, 100, 50, 0.6, 0], [0x0001, 3, 50, 150, 500, 250, 50, 150, 0.6, 0], [0x0021, 1, 100, 50, 500, 250, 100, 50, 0.6, 0], [0x0001, 1, 0, 0, 1000, 0, 0, 0, 0.6, 0], [0x0005, 1, 90, 0, 930, 0, 100, 0, 0.6, 0], [0x0049, 1, 0, 0, 1000, 0, 300, 0, 0.5, 0], [0x002D, 1, 0, 0, 200, 0, 0, 0, 0.2, 315], [0x0005, 5, 75, 0, 725, 0, 75, 0, 0.6, 0], [0x0005, 1, 0, 0, 1000, 0, 0, 0, 0.5, 0], [0x0009, 1, 0, 0, 200, 0, 300, 0, 0.6, 0], [0x0001, 1, 0, 350, 500, 500, 0, 350, 0.6, 0], [0x0001, 1, 0, 350, 500, 500, 0, 350, 0.6, 0], [0x0005, 1, 0, 0, 100, 0, 0, 0, 0.75, 0], [0x0005, 1, 0, 0, 200, 0, 0, 0, 0.6, 0], [0x0009, 1, 0, 0, 650, 0, 950, 0, 0.6, 0], [0x0001, 1, 125, 25, 725, 125, 125, 25, 0.6, 0], [0x0001, 1, 50, 150, 500, 250, 50, 150, 0.6, 0], [0x0065, 1, 90, 0, 930, 0, 100, 0, 0.7, 0], [0x0021, 1, 0, 0, 750, 250, 0, 0, 0.6, 0], [0x0021, 2, 50, 150, 500, 250, 50, 150, 0.6, 0], [0x0021, 3, 50, 150, 500, 250, 50, 150, 0.6, 0], [0x00A1, 1, 250, 0, 200, 0, 0, 0, 0.6, 0], [0x00A1, 1, 350, 0, 350, 0, 0, 0, 0.6, 0], [0x00A1, 1, 450, 0, 400, 0, 0, 0, 0.6, 0], [0x00A1, 1, 550, 0, 450, 0, 0, 0, 0.6, 0], [0x00A1, 1, 650, 0, 500, 0, 0, 0, 0.6, 0], [0x0021, 1, 0, 0, 0, 0, 0, 0, 0, 0], [0x0025, 1, 0, 0, 750, 500, 0, 0, 0.6, 0], [0x0129, 1, 0, 0, 2500, 0, 0, 0, 0.4, 0], [0x0081, 1, 220, 100, 350, 200, 220, 100, 0.6, 0], [0x02A1, 1, 250, 0, 200, 0, 0, 0, 0, 0], [0x02A1, 1, 350, 0, 350, 0, 0, 0, 0, 0], [0x02A1, 1, 450, 0, 400, 0, 0, 0, 0, 0], [0x02A1, 1, 550, 0, 450, 0, 0, 0, 0, 0], [0x02A1, 1, 650, 0, 500, 0, 0, 0, 0, 0]];
class Subaddie {
  constructor(a, env) { this.env = env; this.id = a.id; this.pos = a.pos.map(F); this.yaw = F(a.yaw); this.yawIdeal = F(a.yaw); this.state = a.start || 1; this.speed = 0;
    this.u38_31 = 0; this.u38_0 = false; this.u10_12 = 0; this.u170 = F(-10); this.lifetime = 0; this.anims = a.anims || []; this.radius = F(a.radius || 50); this.vel = [0, 0, 0];
    this.anim = { id: 0, dur: 1, t: 0, once: false, stopped: false, dir: 1 }; this.soundT = 0; this.setAnimForState(this.state, true); this.dead = false; }
  get rand() { return this.env.rand; }
  get propOff() { return !!this._propOff; }   // Claude 2026-11-30: its prop is switched off (prop isNotFeatherEggOrNote = 0, from the savestate): not updated (code_9E370.c actor loop)
  // __bundle_spawnWithFirstActor with this actor as the first (and only) actor (BizHawk, PAL, Gruntilda with bundle 0x24: the actor keeps
  // its yaw, where the US source sets the row's yaw, 0); g = env.bundleG (gBundle_yaw, gBundle_randomVelocity, D_80366C4C)
  bundleSpawn(idx) { const B = BUNDLES[idx], g = this.env.bundleG || (this.env.bundleG = { yaw: 0, rv: 1, c4c: 400 }); const r = this.rand;
    g.yaw = F(g.yaw + 360.0 / B[1]); while (360.0 <= g.yaw) g.yaw = F(g.yaw - 360.0);
    let v; if (g.rv !== 1) { v = [F(B[2] * g.rv), F(B[4] + F(r.f2(0, B[5]))), F(B[6] * g.rv)]; g.rv = 1; } else v = [F(B[2] + F(r.f2(0, B[3]))), F(B[4] + F(r.f2(0, B[5]))), F(B[6] + F(r.f2(0, B[7])))];
    const a = F(g.yaw * BAD_DTOR), c = SIN ? SIN.lib_cosf(a) : F(Math.cos(a)), sn = SIN ? SIN.lib_sinf(a) : F(Math.sin(a));   // ml_vec3f_yaw_rotate_copy
    v = [F(F(v[2] * sn) + F(v[0] * c)), v[1], F(F(v[2] * c) - F(v[0] * sn))]; g.c4c = F(-g.c4c);
    const yaw = (B[0] & 0x20) ? this.yaw : F(r.f2(0, 360)); this.yaw = yaw; const u2E = (B[0] & 1) ? (0.5 < r.f() ? 1 : 0) : 0;
    this.bundle = { idx, st: 1, u6: 1, px: this.pos[0], py: this.pos[1], pz: this.pos[2], vx: v[0], vy: v[1], vz: v[2], yaw, ys: g.c4c, el: 0, u2C: 0, u2D: 1, u2E }; this.isBundle = true;
    if (B[0] & 0x200) this.u5C = this.pos[1]; }
  // func_802C939C: the bundle's move from a to b against the map (a moving sphere of 2/3 its size, at that height, then a line)
  bundleHit(a, b, n) { const W = this.env.world; const B = BUNDLES[this.bundle.idx]; if (!W) return false;
    if (B[0] & 0x80) { if (this.t25) { if (this.terrIndex(b, this.t25 - 1, this.t18 - 1) === -1) { const d = [F(b[0] - a[0]), F(b[1] - a[1]), F(b[2] - a[2])]; const l = F(Math.sqrt(F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2])))); for (let k = 0; k < 3; k++) { n[k] = l ? F(d[k] / l) : d[k]; b[k] = a[k]; } return true; } }
      else if (this.t18 && this.volume && this.volume(b, this.t18) === 0) { const d = [F(b[0] - a[0]), F(b[1] - a[1]), F(b[2] - a[2])]; const l = F(Math.sqrt(F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2])))); for (let k = 0; k < 3; k++) { n[k] = l ? F(d[k] / l) : d[k]; b[k] = a[k]; } return true; } }
    const h = F(this.radius * 0.66666666); a[1] = F(a[1] + h); b[1] = F(b[1] + h); const filt = this.u154 != null ? this.u154 : 0x5E0000;
    let hit; if (B[0] & 8) { hit = W.mapMovingSphere ? W.mapMovingSphere(a, b, h, n, 3, filt) : null; if (!hit && W.mapLine) { hit = W.mapLine(a, b, n, filt); if (hit) for (let k = 0; k < 3; k++) b[k] = F(b[k] + n[k]); } }
    else { hit = W.moving_sphere ? W.moving_sphere(a, b, h, n, 3, filt) : null; if (!hit && W.line) { hit = W.line(a, b, n, filt); if (hit) for (let k = 0; k < 3; k++) b[k] = F(b[k] + n[k]); } }
    if (hit && this.bundle.u2D && this.modelAsset === 0x363) { const k = F(h / (1 << this.bundle.u6)); for (let i = 0; i < 3; i++) b[i] = F(b[i] + F(n[i] * k));   // a honeycomb: pushed off the hit by
      if (this.bundle.u6 === 5) this.bundle.u2D = 0; else hit = false; }   // 1/(2^unk6) of the sphere (unk6 stays 1 for its model): no bounce
    else this.bundle.u2D = 0;
    a[1] = F(a[1] - h); b[1] = F(b[1] - h); return !!hit; }
  // bundle_update (runs after the actor's update and after its marker took its position)
  bundleUpdate() { const b = this.bundle; if (!b) return; const B = BUNDLES[b.idx]; const dt = this.env.dt;
    if (b.st === 1) { b.el = F(b.el + dt); const prev = [b.px, b.py, b.pz]; const p = [F(b.px + F(b.vx * dt)), F(b.py + F(b.vy * dt)), F(b.pz + F(b.vz * dt))];
      if (1.2 < b.el) b.u2C = 1; const n = [0, 0, 0];
      if (!((B[0] & 0x40) && b.el < 1.2) && (this.bundleHit(prev, p, n) || ((B[0] & 0x200) && b.vy < -(F(B[5] / 2) + B[4])))) {
        if (B[0] & 0x204) { n[0] = 0; n[1] = 1; n[2] = 0; }
        let v = [F(-b.vx), F(-b.vy), F(-b.vz)]; const sp = F(F(F(v[0] * n[0]) + F(v[1] * n[1])) + F(v[2] * n[2])); const m = n.map(x => F(x * F(2 * sp))); v = [F(m[0] - v[0]), F(m[1] - v[1]), F(m[2] - v[2])];
        v = v.map(x => F(x * F(B[8]))); const spd = F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2]))));
        if ((spd < 200 && n[1] > 0.75) || spd < 10) { b.st = 2; b.u2C = 1; }
        if (B[0] & 0x200) p[1] = this.u5C; b.vx = v[0]; b.vy = v[1]; b.vz = v[2]; }
      else b.vy = (B[0] & 0x100) ? F(b.vy - 4000.0 * dt) : F(b.vy - 1500.0 * dt);
      b.px = p[0]; b.py = p[1]; b.pz = p[2]; this.pos = p.slice(); }
    else if (b.st === 2) { if (B[0] & 2) { let y = F(b.yaw + F(b.ys * dt)); while (y >= 360) y = F(y - 360); while (y < 0) y = F(y + 360); b.yaw = y; this.yaw = y; }
      if (Math.abs(b.ys) < 0.1) b.st = 3; } }

  // territories (gccube.c): t25 = list + 1 (0 = none), t18 = circle + 1; set at spawn for actors with ACTOR_FLAG_UNKNOWN_0
  terrIndex(p, list, circle) { const T = this.env.terr && this.env.terr[list]; if (!T) return -1; const C = T.c;   // func_80307258
    const inC = c => F(F(F(p[0] - c[0]) * F(p[0] - c[0])) + F(F(p[2] - c[2]) * F(p[2] - c[2]))) < c[3] * c[3]; if (C[circle] && inC(C[circle])) return circle;
    for (let i = 0; i < C.length; i++) if (inC(C[i])) return i; return -1; }
  spawnTerr(p) { const L = this.env.terr || []; this.t25 = 0; this.t18 = 0;   // actor_new with ACTOR_FLAG_UNKNOWN_0: func_80306DDC + func_80307258
    for (let i = 0; i < L.length && !this.t25; i++) for (const c of L[i].c) if (c[1] - 150 < p[1] && p[1] < c[1] + 150 && (p[0] - c[0]) ** 2 + (p[2] - c[2]) ** 2 < c[3] * c[3]) { this.t25 = i + 1; break; }
    if (this.t25) this.t18 = this.terrIndex(p.map(F), this.t25 - 1, 0) + 1; }
  ahead(yaw, dist) { const a = F(F(yaw - 90) * BAD_DTOR); const c = SIN ? SIN.lib_cosf(a) : F(Math.cos(a)), sn = SIN ? SIN.lib_sinf(a) : F(Math.sin(a)); return [F(this.pos[0] + F(F(0 * sn) + F(dist * c))), this.pos[1], F(this.pos[2] + F(F(0 * c) - F(dist * sn)))]; }   // func_80328478
  terrAhead(yaw, dist) { return !this.t25 || this.terrIndex(this.ahead(yaw, dist), this.t25 - 1, this.t18 - 1) !== -1; }     // func_80329078
  playerInTerr() { return !this.t25 || this.terrIndex(this.env.player, this.t25 - 1, this.t18 - 1) !== -1; }                 // func_803292E0
  setAnimForState(s, start) { const A = this.anims[s]; if (A && A[0]) { this.anim.id = A[0]; this.anim.dur = A[1]; this.anim.stopped = false; this.anim.dir = 1; if (start) this.anim.t = 0; } else this.anim.stopped = true; }   // __subaddie_set_state (direction forwards)
  setState(s) { this.state = s; this.setAnimForState(s, true); }                                                                   // subaddie_set_state
  setStateDir(s, t, dir = -1) { this.state = s; this.setAnimForState(s, false); this.anim.t = F(t); if (dir !== -1) this.anim.dir = dir; this.soundT = F(t); }                     // subaddie_set_state_with_direction
  setStateFwd(s) { this.setStateDir(s, 0); }                                                                                        // subaddie_set_state_forward
  // (the chance is an f32 parameter in the game: randf() < 0.02f, so it is compared as an f32)
  maybe(s, chance) { if (this.rand.f() < F(chance)) { this.setState(s); return true; } return false; }                                 // subaddie_maybe_set_state
  maybePos(s, start, chance, dir = -1) { if (this.rand.f() < F(chance)) { this.state = s; this.setAnimForState(s, true); this.anim.t = F(start); if (dir !== -1) this.anim.dir = dir; this.soundT = F(start); return true; } return false; }
  restartMaybe(start, dir, chance) { if (this.rand.f() < F(chance)) { this.anim.t = F(start); if (dir !== -1) this.anim.dir = dir; this.soundT = F(start); this.anim.stopped = false; return true; } return false; }   // func_80328A2C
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
    if (R[0] === 1) { const a = F(F(this.yaw - 90) * BAD_DTOR); const c = SIN ? SIN.lib_cosf(a) : F(Math.cos(a)), sn = SIN ? SIN.lib_sinf(a) : F(Math.sin(a));   // func_8032C404 (ml_vec3f_yaw_rotate_copy)
      this.pos[0] = F(this.pos[0] + F(F(0 * sn) + F(this.speed * c))); this.pos[2] = F(this.pos[2] + F(F(0 * c) - F(this.speed * sn))); }
    else if (R[0] === 2) { const v = this.fwd3d(); this.pos[0] = F(this.pos[0] + v[0]); this.pos[1] = F(this.pos[1] + v[1]); this.pos[2] = F(this.pos[2] + v[2]); }   // func_8032C2F0
    if (R[1] === 1 && W) { const h = F(this.radius / 3); const s = [this.pos[0], F(this.pos[1] + h), this.pos[2]], e = [this.pos[0], F(this.pos[1] + this.u170), this.pos[2]], n = [0, 0, 0];   // func_8032C4AC
      const dt = this.env.dt; const v = F(dt * (this.u170 * 40)); this.u170 = (-h < v) ? v : F(-h);
      const t = W.mapLine ? W.mapLine(s, e, n, 0x5E0000) : null; if (t) { this.u170 = F(-10); this.pos[0] = e[0]; this.pos[1] = e[1]; this.pos[2] = e[2]; } else this.pos[1] = F(Math.max(-100000, this.pos[1] + this.u170)); }
    else if (R[1] === 2) { const w = F(this.waterY(this.pos) - 130); if (!(w > this.pos[1])) this.pos[1] = w; if (w === this.pos[1]) flags |= 2; }   // func_8032C660
    if (R[2] && this.env.bump) { if (this.env.bump(this, old)) flags |= 4; }                                       // func_8032C9C0: another actor of the same kind
    const wallsHere = !this.t25 || !!((this.env.terr[this.t25 - 1] || { c: [] }).c[this.t18 - 1] || [])[4];   // func_8032C280 (func_80307390)
    if (((R[3] === 1 && wallsHere) || R[3] === 2) && W && W.moving_sphere) { if (this.wallStep(old, R[1] === 1)) flags |= 8; }
    if (R[5] === 1 && this.t25) { const k = this.terrIndex(this.pos, this.t25 - 1, this.t18 - 1); if (k === -1) { this.pos = old.slice(); flags |= 0x20; } else this.t18 = k + 1; }   // func_8032C79C: stay inside the territory
    else if (R[5] === 2) { const v = this.volume(this.pos, this.t18); if (this.t18 === 0) this.t18 = v; if (v === 0 && this.t18 !== 0) { this.pos = old.slice(); flags |= 0x20; } }   // func_8032C6E0
    return flags; }
  // func_8032C2F0: speed along the facing and pitch (core1_3250_guRotateRPYF(roll, 90 - yaw, pitch), first column)
  fwd3d() { const d = F(3.1415926 / 180.0); const r = F((this.roll || 0) * d), p = F(F(90 - this.yaw) * d), h = F((this.pitch || 0) * d); const s = this.speed;
    const sr = SIN ? SIN.lib_sinf(r) : F(Math.sin(r)), cr = SIN ? SIN.lib_cosf(r) : F(Math.cos(r)), sp = SIN ? SIN.lib_sinf(p) : F(Math.sin(p)), cp = SIN ? SIN.lib_cosf(p) : F(Math.cos(p)), sh = SIN ? SIN.lib_sinf(h) : F(Math.sin(h)), ch = SIN ? SIN.lib_cosf(h) : F(Math.cos(h));
    return [F(F(cp * ch) * s), F(F(F(F(sr * sp) * ch) - F(cr * sh)) * s), F(F(F(F(cr * sp) * ch) + F(sr * sh)) * s)]; }
  // mapModel_getWaterSurfaceY: the floor search with the water filter (0xF800FF0F), retries with random offsets when the first line misses
  waterY(p) { const W = this.env.world; if (!W || !W.mapLine) return F(p[1] + 1e6); const s = [p[0], F(p[1] + 200), p[2]], e = [p[0], F(p[1] - 2000), p[2]];
    if (W.mapLine(s, e, [0, 0, 0], 0xF800FF0F)) return e[1];
    for (let up = 150, dn = 1000; dn !== 51000; dn += 2000, up += 300) { const s2 = [F(p[0] + F(this.rand.f2(-1, 1))), F(p[1] + up), F(p[2] + F(this.rand.f2(-1, 1)))], e2 = [F(p[0] + F(this.rand.f2(-1, 1))), F(p[1] - dn), F(p[2] + F(this.rand.f2(-1, 1)))]; if (W.mapLine(s2, e2, [0, 0, 0], 0xF800FF0F)) return e2[1]; }
    return 0; }
  // func_80309D58: which of the room model's volumes (its BKModelUnk14List: boxes, cylinders, spheres) holds p (0 = none); k = only that one
  volume(p, k) { const H = this.env.mapHit; if (!H) return k || 1; const ok = v => v !== 0 && (k === 0 || k === v);
    for (const b of H.box) { if (!ok(b.v)) continue; const M = new BKM(); M.translate(b.c[0], b.c[1], b.c[2]); M.yaw(-b.rot[1]).pitch(-b.rot[0]).roll(-b.rot[2]); M.translate(-b.c[0], -b.c[1], -b.c[2]); const q = M.apply(p);
      let j = 0; for (; j < 3; j++) if (q[j] <= b.min[j] || b.max[j] <= q[j]) break; if (j === 3) return b.v; }
    for (const y of H.cyl) { if (!ok(y.v)) continue; const M = new BKM(); M.yaw(-y.rot[1]).pitch(-y.rot[0]).roll(-y.rot[2]); M.translate(-y.c[0], -y.c[1], -y.c[2]); const q = M.apply(p); const hh = F(y.h / 2);
      if (!(hh <= q[2]) && !(q[2] <= -hh) && !(F(y.r * y.r) <= F(F(q[0] * q[0]) + F(q[1] * q[1])))) return y.v; }
    for (const s of H.sph) { if (!ok(s.v)) continue; if (Math.hypot(s.c[0] - p[0], s.c[1] - p[1], s.c[2] - p[2]) < s.r) return s.v; }
    return 0; }
  // mapModel_getFloorY: the floor under p (line from 200 above to 2000 below, filter 0x1E0000), retries with random offsets; 0 if none
  floorAt(p) { const W = this.env.world; if (!W || !W.mapLine) return p[1]; const s = [p[0], F(p[1] + 200), p[2]], e = [p[0], F(p[1] - 2000), p[2]];
    if (W.mapLine(s, e, [0, 0, 0], 0x1E0000)) return e[1];
    for (let up = 150, dn = 1000; dn !== 51000; dn += 2000, up += 300) { const s2 = [F(p[0] + F(this.rand.f2(-1, 1))), F(p[1] + up), F(p[2] + F(this.rand.f2(-1, 1)))], e2 = [F(p[0] + F(this.rand.f2(-1, 1))), F(p[1] - dn), F(p[2] + F(this.rand.f2(-1, 1)))]; if (W.mapLine(s2, e2, [0, 0, 0], 0x1E0000)) return e2[1]; }
    return 0; }
  turnPitch(rate) { const y = this.yaw, yi = this.yawIdeal; this.yaw = this.pitch || 0; this.yawIdeal = this.pitchIdeal || 0; this.turn(rate); this.pitch = this.yaw; this.yaw = y; this.yawIdeal = yi; }   // func_80328FF0 (func_80328DCC on the pitch)
  setYawIdeal(a) { a = Math.trunc(a); while (a < 0) a += 360; while (a >= 360) a -= 360; this.yawIdeal = a; }   // subaddie_set_ideal_yaw
  setPitchIdeal(a) { a = Math.trunc(a); while (a < 0) a += 360; while (a >= 360) a -= 360; this.pitchIdeal = a; }   // func_80328CA8
  atYaw() { const v = Math.trunc(this.yaw - this.yawIdeal); return -3 <= v && v <= 3; }                       // func_80329480
  atPitch() { const v = Math.trunc((this.pitch || 0) - (this.pitchIdeal || 0)); return -3 <= v && v <= 3; }   // func_8032944C
  anglesToPlayer() { const p = this.env.feet || this.env.player; const dx = F(p[0] - this.pos[0]), dy = F(p[1] - this.pos[1]), dz = F(p[2] - this.pos[2]);   // func_803297FC (ml_horizontal_and_vertical_angles)
    const ft2 = F(F(dx * dx) + F(dz * dz)), h = F(Math.sqrt(ft2)); const acos = v => ACOSF ? ACOSF(v) : F(Math.acos(v) * 180 / Math.PI); let yaw = 0, pit = 0;
    if (h > 0.01) { yaw = acos(F(dx / h)); if (dz < 0) yaw = F(180 - yaw); if (dx < 0) yaw = F(360 - yaw); }
    const d = F(Math.sqrt(F(F(dy * dy) + ft2))); if (d > 0.01) { pit = acos(F(dy / d)); if (h < 0) pit = F(180 - pit); if (dy < 0) pit = F(360 - pit); }
    return [F(360 - pit), yaw]; }
  // func_8032BD88: the walls. A sphere (radius 0.6 x the actor's size, at its middle height) is pushed out of anything it overlaps at the
  // start, then slid from the start to the new place through up to three passes (line probe, moving sphere, func_802451A4 turns the
  // move along the wall). Three hits in a row: it stays where it was. Returns whether it hit a wall it was walking into (< 20 degrees off).
  wallStep(start, floorStep) { const W = this.env.world, filt = 0x5E0000; const r0 = this.radius; const st = start.slice();
    const rr = floorStep ? F(r0 * 0.6) : F(r0 * 0.5), hh = floorStep ? Math.max(this.cy || 0, F(rr * 1.25)) : (this.cy || 0);
    const back = [F(st[0] - this.pos[0]), F(st[1] - this.pos[1]), F(st[2] - this.pos[2])];
    { const c = [st[0], F(st[1] + hh), st[2]], n = [0, 0, 0]; if (W.sphere && W.sphere(c, rr, n, filt)) {   // func_80244F00
        for (let k = 0; k < 3; k++) st[k] = F(st[k] + F(1.3 * n[k]));
        if (floorStep) { const a = st.slice(), b = st.slice(); a[1] = F(a[1] + 100); b[1] = F(b[1] - 500); const n2 = [0, 0, 0]; const t = W.line(a, b, n2, filt); if (t && (!(n2[1] < 0) || (t.flags & 0x10000)) && st[1] < b[1]) st[1] = b[1]; } } }   // func_80244CD0
    const lim = F(F(rr * 2) - 4), lim2 = F(lim * lim); const P = []; let i = 0, last = null;
    for (; i < 3; i++) { const cur = {}; P.push(cur); if (i) { cur.t = P[i - 1].t.slice(); cur.s = P[i - 1].s.slice(); } else { cur.t = this.pos.slice(); cur.s = st.slice(); }
      const d = [0, 1, 2].map(k => F(cur.s[k] - cur.t[k])); if (lim2 < F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2]))) {   // func_80244E54 / func_80244D94: a line ahead, radius - 1 past the end
        const y0 = cur.t[1]; const a = [cur.s[0], F(cur.s[1] + hh), cur.s[2]], b = [cur.t[0], F(cur.t[1] + hh), cur.t[2]]; const dv = [F(b[0] - a[0]), F(b[1] - a[1]), F(b[2] - a[2])]; const L = F(Math.sqrt(F(F(F(dv[0] * dv[0]) + F(dv[1] * dv[1])) + F(dv[2] * dv[2]))));
        const ext = L ? dv.map(v => F(v * F(F(rr - 1) / L))) : dv.slice(); const e = [F(b[0] + ext[0]), F(b[1] + ext[1]), F(b[2] + ext[2])]; const n = [0, 0, 0];
        const t = W.line(a, e, n, filt); if (t) { cur.t = [F(e[0] - ext[0]), F(F(e[1] - ext[1]) - hh), F(e[2] - ext[2])]; if (n[1] >= 0 && n[1] < 0.02) cur.t[1] = y0; } }
      cur.a = [cur.s[0], F(cur.s[1] + hh), cur.s[2]]; cur.b = [cur.t[0], F(cur.t[1] + hh), cur.t[2]]; cur.n = [0, 0, 0];
      cur.hit = W.moving_sphere(cur.a, cur.b, rr, cur.n, 3, filt); if (!cur.hit) break; last = cur;
      if (i === 2 && cur.hit === P[0].hit && P[1].hit !== cur.hit) { const v = [F(cur.n[0] + P[1].n[0]), F(cur.n[1] + P[1].n[1]), F(cur.n[2] + P[1].n[2])]; const l = F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2])))); cur.n = l ? v.map(x => F(x * F(1 / l))) : v; }
      if (cur.n[0] || cur.n[1] || cur.n[2]) this.slideAlong(cur.s, cur.t, cur.a, cur.b, cur.n, i === 0); }
    if (i === 3) { this.pos = st.slice(); }
    else if (last) { this.pos = last.t.slice(); const L = F(Math.sqrt(F(F(F(back[0] * back[0]) + F(back[1] * back[1])) + F(back[2] * back[2]))));
      if (L !== 0 && F(F(F(F(last.n[0] * back[0]) + F(last.n[1] * back[1])) + F(last.n[2] * back[2])) / L) < 0.93969262) last = null; }
    return !!last; }
  // func_802451A4: turn the remaining move along the wall (the side is kept from the first pass, D_8027EF30)
  slideAlong(s, t, a, b, n) { const first = arguments[5]; const m = [F(t[0] - s[0]), F(t[1] - s[1]), F(t[2] - s[2])], q = [F(b[0] - a[0]), F(b[1] - a[1]), F(b[2] - a[2])], d = [F(m[0] - q[0]), F(m[1] - q[1]), F(m[2] - q[2])];
    const l2 = F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2])); const dn = l2 !== 0 ? d.map(v => F(v * F(1 / Math.sqrt(l2)))) : d.slice();
    const rot = (v, yaw) => { const y = F(yaw * BAD_DTOR); const c = SIN ? SIN.lib_cosf(y) : F(Math.cos(y)), sn = SIN ? SIN.lib_sinf(y) : F(Math.sin(y)); return [F(F(v[2] * sn) + F(v[0] * c)), v[1], F(F(v[2] * c) - F(v[0] * sn))]; };
    const side = rot(dn, 90); const dot = (u, v) => F(F(F(u[0] * v[0]) + F(u[1] * v[1])) + F(u[2] * v[2])); const k = dot(n, dn);
    if (first) this.env.wallSide = dot(n, side); const sg = (this.env.wallSide || 0) < 0 ? -1 : 1;
    const w = rot(n, F((sg * k) * 45.0)); let ph = F(-dot(w, d)); if (ph < 5) ph = F(5); for (let j = 0; j < 3; j++) t[j] = F(t[j] + F(ph * w[j])); }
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
  fromGame(g) { this.pos = g.pos.map(F); this.yaw = F(g.yaw); if (g.pitch != null) this.pitch = F(g.pitch); if (g.pitchIdeal != null) this.pitchIdeal = F(g.pitchIdeal); this.yawIdeal = F(g.yawIdeal); this.state = g.state; this.speed = F(g.speed); this.u38_31 = g.u38_31; this.u38_0 = !!g.u38_0; this.u10_12 = g.u10_12;
    this.lifetime = F(g.lifetime); this.soundT = F(g.soundT); if (g.t25 != null) { this.t25 = g.t25; this.t18 = g.t18; } this.vel = g.vel.map(F); this.health = [g.health[0], g.health[1], g.u166]; this.seen = true; this.collidable = !!g.collidable; if (g.marker) this.markerId = g.marker; this.inited = !!g.initialized;
    if (g.anim && g.anim.t != null) { const A = this.anim; A.id = g.anim.id; A.t = F(g.anim.t); A.dur = F(g.anim.dur); A.once = g.anim.type === 1; A.stopped = g.anim.type === 3; A.dir = g.anim.dir ? 1 : 0; } }
  save() { const s = {}; for (const k of Object.keys(this)) { if (k === 'env' || k === 'anims' || k === 'T') continue; const v = this[k]; s[k] = Array.isArray(v) ? v.slice() : (v && typeof v === 'object') ? Object.assign({}, v) : v; } return s; }
  restore(s) { for (const k in s) { const v = s[k]; this[k] = Array.isArray(v) ? v.slice() : (v && typeof v === 'object') ? Object.assign({}, v) : v; } }
}
Subaddie.yawTo = yawTo; Subaddie.sideAngle = sideAngle; Subaddie.mapF = mapF;
if (typeof module !== 'undefined' && module.exports) module.exports = { Subaddie, yawTo, mapF, BUNDLES }; else { root.Subaddie = Subaddie; root.subaddieYawTo = yawTo; root.BUNDLES = BUNDLES; }
})(typeof self !== 'undefined' ? self : this);
