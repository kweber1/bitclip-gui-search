// finalboss.js -- Claude 2026-11-30: the final fight on the tower top (map 0x90), src/fight/chfinalboss.c (Gruntilda, actor 0x38B),
// chspellfireball.c (her fireballs, 0x389, model 0x541) and chgreenblast.c (the green spell, 0x38A, sprite 0x6C7). Ported: phase 0 (intro), 1 (broomstick) and 2 (in the
// air, eggs), the fireballs and the green spell. Phases 3 (flight), 4 (Jinjo statues) and 5 (Jinjonator) are not ported: when phase 2 ends
// she stays where she is.
//  * Waypoints: the setup's nodes for actors 0x38C .. 0x39E (D_803927D0).
//  * Phase 0: 2 s of intro camera, then the dialog (closed at once here), then phase 1. Banjo is held during it in the game (not here).
//  * Phase 1: flies to the waypoint (of the first 8) nearest her, 950 short of it on Banjo's side, then onto it, turns to him and swoops: aims
//    0.8 s ahead of where he is going (chfinalboss_func_80386B54), dives along a parabola to the floor and up the other side, re-aiming while
//    more than 3/4 of the way out; after 1 (first round) or hits + 1 swoops her broom breaks: she drops to the floor (y 100) for 4 s and the
//    end of the animation. A hit then (rat-a-tat rap or egg: marker 0x25E, collision table "ow") counts (state 0xD); after the hit animation she
//    throws a fireball (state 0xA) and flies off; the fourth hit ends the phase: the dialog (closed at once), the green spell, phase 2.
//    While swooping (states 6, 7) her marker is 0x260: touching her hurts Banjo.
//  * Phase 2: flies to waypoint 8 + hits (speeds 1000 .. 1300), then throws fireballs (1.3 s flight) with waits of 1.4 / 1.1 / 0.8 / 0.5 s
//    (three times as long after every fourth). After reaching the waypoint her marker is 0x281: eggs hit her; 3 hits = one "weeegh" and she
//    moves on; four of those end the phase (two dialogs, the green spell; phase 3 is not ported).
//  * Fireballs: aimed so they land where Banjo will be (his position plus his last update's movement x flight time / dt), gravity -1000,
//    grow to full size at 1.4 a second, explode on the floor (below y 300, within 4000 of the middle, moving-sphere test), after 8 s or on
//    touching Banjo (collision table 0x25C: knock back, die). The green spell flies at Banjo (flyTo, 600 / s, 2000 / s^2) for 10 s.
// Random numbers: the sound pitches and dialog choices in the game's order (randf2 / randi2), the broom's smoke test (randf every 8th
// update while broken) and the green spell's sparkles (randf every 4th update). Not modelled: the particles' own random numbers (broomstick
// glow, smoke, sparkles, explosions) -- the fight's moves do not depend on random numbers, so this only matters for other actors.
(function (root) {
const F = Math.fround;
const { Subaddie, yawTo } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const PART = typeof require !== 'undefined' ? require('../bkpart.js') : root.BKPART;
const DTOR = 3.141592654 / 180.0;
let SIN = null; try { if (typeof require !== 'undefined') { const bk = require('../bkcol.js'); SIN = { s: bk.lib_sinf, c: bk.lib_cosf }; } } catch (e) { }
const sin = a => SIN ? SIN.s(a) : F(Math.sin(a)), cos = a => SIN ? SIN.c(a) : F(Math.cos(a));
const len = v => F(Math.sqrt(F(F(F(v[0] * v[0]) + F(v[1] * v[1])) + F(v[2] * v[2]))));
const dist = (a, b) => len([F(a[0] - b[0]), F(a[1] - b[1]), F(a[2] - b[2])]);
const setLen = (v, l) => { const m = len(v); if (m !== 0) { const k = F(l / m); for (let i = 0; i < 3; i++) v[i] = F(v[i] * k); } return v; };
const norm = v => setLen(v, 1);
const yaw2 = (x, z) => Subaddie.yawTo(0, 0, F(x), F(z));   // func_8025715C
const mapF = Subaddie.mapF;
const yawRot = (d, yaw) => { const a = F(F(yaw) * DTOR); return [F(d * sin(a)), 0, F(d * cos(a))]; };   // ml_vec3f_yaw_rotate_copy((0, 0, d), yaw)
const SWOOP = [3300, 4290, 5280, 6270], WAIT2 = [1.4, 1.1, 0.8, 0.5].map(F), SPEED2 = [1000, 1100, 1200, 1300];   // D_80391738, D_80391748, D_80391758
const M_VULN = 0x25E, M_MOVING = 0x260, M_VULN2 = 0x281, M_FLIGHT = 0x282, M_INVULN = 0x283;
// chfinalboss_flyTo: accelerate toward t (accel, x4 within near), cap the speed, turn by turnRate x side x dt; true within done
// chspellfireball.c fight_createSpriteParticles / fight_createSmokeParticles / fight_createAnimatedSpriteParticles: a new partEmitMgr emitter
// (its setSpawnIntervalRange draws) and its particles at once (16 numbers each, 17 with a final scale)
const FF = a => a.map(F);
function spriteParts(env, pos, n, posR, accR, velR, scR, lifeR, fade) { const M = env.pem; if (!M) return; const e = M.newEmitter(n);
  e.frames = [1, 6]; e.pos = FF(pos); e.spawn = FF(posR); e.acc = FF(accR); e.vel = FF(velR); e.ang = FF([-300, -300, -300, 300, 300, 300]); e.scale0 = FF([scR[0], scR[1]]); e.scale1 = FF([scR[2], scR[3]]);
  e.bounce = F(0.5); e.bounces = 3; e.setInterval(lifeR[0], lifeR[1]); e.life = FF([lifeR[2], lifeR[3]]); e.fadeIn = F(fade[0]); e.fadeOut = F(fade[1]); e.drawMode = 4; e.emitN(n); }
function smokeParts(env, pos, n, lifeR) { const M = env.pem; if (!M) return; const e = M.newEmitter(n);
  e.frames = [0, 7]; e.pos = FF(pos); e.vel = FF([-70, 50, -70, 70, 100, 70]); e.spawn = FF([-55, 0, -55, 55, 20, 55]); e.scale0 = FF([0.1, 0.2]); e.scale1 = FF([3.6, 4.6]);
  e.setInterval(lifeR[0], lifeR[1]); e.life = FF([lifeR[2], lifeR[3]]); e.fadeIn = F(0.05); e.fadeOut = F(0.1); e.emitN(n); }
function animParts(env, pos, n, frames, posR, scR, lifeR, fade) { const M = env.pem; if (!M) return; const e = M.newEmitter(n);
  e.frames = frames.slice(); e.rate = [F(8), F(8)]; e.pos = FF(pos); e.spawn = FF(posR); e.vel = [0, 0, 0, 0, 0, 0]; e.scale0 = FF([scR[0], scR[1]]); e.scale1 = FF([scR[2], scR[3]]);
  e.setInterval(lifeR[0], lifeR[1]); e.life = FF([lifeR[2], lifeR[3]]); e.fadeIn = F(fade[0]); e.fadeOut = F(fade[1]); e.emitN(n); }
const EXPL_POS = [-130, 0, -130, 130, 0, 130], EXPL_SC = [4.5, 4.5, 4.5, 4.5];
function flyTo(o, t, vmax, accel, turnRate, near, done, dt) {
  const d = [F(t[0] - o.pos[0]), F(t[1] - o.pos[1]), F(t[2] - o.pos[2])];
  if (near !== 0) setLen(d, dist(o.pos, t) < near ? F(accel * 4) : accel); else setLen(d, accel);
  for (let i = 0; i < 3; i++) o.pos[i] = F(o.pos[i] + F(F(o.vel[i] * dt) + F(F(d[i] * dt) * dt)));
  for (let i = 0; i < 3; i++) o.vel[i] = F(o.vel[i] + F(d[i] * dt));
  if (vmax < len(o.vel)) setLen(o.vel, vmax);
  const nx = [F(o.pos[0] + o.vel[0]), F(o.pos[1] + o.vel[1]), F(o.pos[2] + o.vel[2])]; const [, , side] = Subaddie.sideAngle(o.pos, F(o.yaw - 90), nx);
  o.yaw = F(o.yaw + F(F(turnRate * side) * dt));
  return dist(o.pos, t) < done; }
// chSpellFireball (0x389): a sprite thrown along a parabola
class Fireball {
  constructor(boss, pos, vel, acc) { const env = boss.env; this.env = env; this.boss = boss; this.id = 0x389; this.markerId = 0x25C; this.name = 'fireball'; this.pos = pos.map(F); this.vel = vel.map(F); this.acc = acc.map(F);
    this.state = 1; this.life = F(8); this.scale = F(0.1); this.yaw = 0; this.pitch = 0; this.expl = 0; this.dead = false; this.collidable = true; this.roomIndex = -1;
    this.mdl = boss.fireMdl || { hit: null, center: [0, 0, 0], norm: 60 }; this.r = F(Math.trunc(this.mdl.norm)); this.anim = { id: 0, t: 0 }; }
  explode(touched) { if (this.state === 2) return; this.scale = F(this.scale * 1.6); this.expl = F(0.66); this.state = 2; this.collidable = false;   // chSpellFireball_createExplosionParticles
    const env = this.env, p = this.pos.slice(); const SR = [-20, 0, -20, 20, 40, 20], SA = [0, -1200, 0, 0, -1200, 0], SV = [-420, 410, -420, 480, 860, 480], SS = [0.35, 0.65, 0, 0], SL = [0, 0.01, 2.0, 2.3], SF = [0, 0.35];
    spriteParts(env, p, 4, SR, SA, SV, SS, SL, SF); spriteParts(env, p, 4, SR, SA, SV, SS, SL, SF); smokeParts(env, p, 3, [1.1, 1.1, 4.0, 5.4]);
    animParts(env, [p[0], F(p[1] + 120), p[2]], 1, [1, 9], EXPL_POS, EXPL_SC, [0, 0, 1.0, 1.0], [0.6, 0.7]); animParts(env, [p[0], F(p[1] + 70), p[2]], 2, [1, 9], EXPL_POS, EXPL_SC, [0, 0, 1.0, 1.0], [0.6, 0.7]);
    if (touched) this.boss.spellHit(); }
  collide(t) { if (t === 2) this.explode(true); }   // chSpellFireball_collisionDie (Banjo touched it)
  update() { if (this.dead) return; const dt = this.env.dt;
    if (this.state === 1) { this.scale = F(Math.min(this.scale + dt * 1.4, 1.0));
      const old = this.pos.slice(); for (let i = 0; i < 3; i++) this.pos[i] = F(this.pos[i] + F(this.vel[i] * dt)); for (let i = 0; i < 3; i++) this.vel[i] = F(this.vel[i] + F(this.acc[i] * dt));
      this.pitch = F(this.pitch + F(200 * dt)); this.yaw = F(this.yaw + F(200 * dt));
      const xz = F(F(this.pos[0] * this.pos[0]) + F(this.pos[2] * this.pos[2]));
      if (this.pos[1] < -2500 || 5000 < this.pos[1] || !(xz < 100000000)) { this.dead = true; return; }
      const W = this.env.world; if (this.pos[1] < 300 && xz < 16000000 && W && W.moving_sphere && W.moving_sphere(old, this.pos.slice(), F(this.r * this.scale), [0, 0, 0], 8, 0x40000000)) { this.explode(false); return; }
      if (0 <= this.life) this.life = F(this.life - dt); else this.explode(false); }
    else if (this.expl < 0) this.dead = true; else this.expl = F(this.expl - dt); }
  save() { const s = {}; for (const k of Object.keys(this)) if (k !== 'env' && k !== 'boss' && k !== 'mdl') s[k] = Array.isArray(this[k]) ? this[k].slice() : this[k]; return s; }
}
// chGreenBlast (0x38A): flies at Banjo for 10 s
class GreenBlast {
  constructor(boss, pos, vmax, accel) { this.env = boss.env; this.id = 0x38A; this.markerId = 0x25D; this.name = 'green blast'; this.pos = pos.map(F); this.vel = [0, 0, 0]; this.vmax = F(vmax); this.accel = F(accel);
    this.life = F(10); this.scale = F(2); this.roll = 0; this.yaw = 0; this.dead = false; this.collidable = true; this.roomIndex = -1; const r = boss.blastR || 190; this.mdl = { hit: null, center: [0, Math.trunc(r / 2), 0], norm: Math.trunc(r / 2) }   /* func_80331E64: half the larger side, times its scale (2); centred that high */; this.anim = { id: 0, t: 0 }; }
  collide(t) { if (t === 2) this.die(); }
  die() { if (this.dead) return; this.dead = true; const env = this.env, p = this.pos.slice(); const SR = [-20, 0, -20, 20, 40, 20], SA = [0, -1200, 0, 0, -1200, 0], SV = [-420, 410, -420, 480, 860, 480];   // chGreenBlast_collisionDie
    spriteParts(env, p, 4, SR, SA, SV, [0.35, 0.65, 0, 0], [0, 0.01, 2.0, 2.3], [0, 0.35]); spriteParts(env, p, 4, SR, SA, SV, [0.35, 0.65, 0, 0], [0, 0.01, 2.0, 2.3], [0, 0.35]);
    smokeParts(env, p, 3, [1.1, 1.1, 4.0, 5.4]); animParts(env, [p[0], F(p[1] + 160), p[2]], 3, [1, 9], EXPL_POS, EXPL_SC, [0, 0, 0.85, 1.35], [0.6, 0.7]); }
  update() { if (this.dead) return; const env = this.env, dt = env.dt; this.roll = F(this.roll + 20);
    if (env.globalTimer % 4 === 1) { env.rand.f(); spriteParts(env, this.pos, 4, [-50, -50, -50, 50, 50, 50], [0, -1200, 0, 0, -1200, 0], [-260, -260, -260, 260, 260, 260], [0.15, 0.3, 0, 0], [0, 0.01, 0.7, 0.8], [0, 0.65]); }   // white or green sparkles
    const p = (env.feet || env.player).slice(); p[1] = F(p[1] + 50); flyTo(this, p, this.vmax, this.accel, 0, 1400, 70, dt);
    if (0 <= this.life) this.life = F(this.life - dt); else this.die(); }
  save() { const s = {}; for (const k of Object.keys(this)) if (k !== 'env' && k !== 'mdl') s[k] = Array.isArray(this[k]) ? this[k].slice() : this[k]; return s; }
}
class FinalBoss extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'gruntilda (final fight)'; this.vinit = false; this.children = []; this.pitch = 0; this.pitchIdeal = 0; this.vel = [0, 0, 0]; this.tgt = [0, 0, 0];
    this.L = { phase: 0, hits: 0, u2: 0, u3: 0, u4: 0, u5: 0, ph1hit: 0, u9: 0, uA: 0, uC: 0, uD: 1, uE: 1, u14: 0, u18: 0, u1C: 0, u20: 0, u28: 0, u2C: 0 };
    this.spd = 0; this.t0 = -1; this.last = null; this.spellHits = [0, 0, 0, 0, 0, 0]; this.collidable = true;
    this.wp = []; for (let i = 0x38C; i < 0x39F; i++) { const n = (env.setup || []).find(x => x.id === i); this.wp.push(n ? n.pos.map(F) : [0, 0, 0]); } }   // nodeProp_findPositionFromActorId
  get hurtsPlayer() { return false; }
  rf2(a, b) { return this.rand.f2(a, b); } ri2(a, b) { return this.rand.i2(a, b); }
  // gcdialog_showDialog(base + randi2(0, n), flags, ...): the room's text boxes (engine/dialog.js); true if the text was taken. Without them
  // (no texts loaded) a text closes at once: its callback runs now.
  say(base, n, flags, done, trigger) { const id = base + this.ri2(0, n); const D = this.env.dialog; if (D && D.texts && D.texts[id]) return D.show(id, flags, this, done ? () => done() : null, trigger ? () => trigger() : null); if (done) done(); if (trigger) trigger(); return true; }
  hold(why) { const P = this.env.P; if (P) P.cutscene = P.cutscene || why; this.env.cutscenes = (this.env.cutscenes || 0) + 1; }   // a dialog that holds Banjo
  markerFor() { const L = this.L; switch (L.phase) {   // chfinalboss_func_8038B834
    case 1: return (this.state === 6 || this.state === 7) ? M_MOVING : M_VULN; case 2: return L.uA === 0 ? M_MOVING : M_VULN2; case 3: return M_FLIGHT; case 4: case 5: return M_INVULN; default: return M_VULN; } }
  sel() { return { 3: this.L.uD, 4: this.L.uE, 5: this.L.uC }; }   // chfinalboss_draw: appendages 3 / 4 (unkD / unkE), 5 (unkC)
  // ---- helpers
  predict(t) { const env = this.env, p = (env.feet || env.player).map(F), l = this.last || p, dt = env.dt; return [0, 1, 2].map(i => i === 1 ? p[1] : F(p[i] + F(F(F(p[i] - l[i]) * t) / dt))); }   // chfinalboss_func_80386B54
  turnPitch(rate) { const a = this.pitch, b = this.pitchIdeal; if (a === b) return; let d = F(b - a); if (d >= 180) d = F(d - 360); if (d < -180) d = F(d + 360); const r = Math.trunc(rate);
    d = d > 0 ? Math.min(d, r) : Math.max(d, -r); let y = F(d + a); while (y < 0) y = F(y + 360); while (y >= 360) y = F(y - 360); this.pitch = y; }   // func_80328FF0
  pitchTo(a) { a = Math.trunc(a); while (a < 0) a += 360; while (a >= 360) a -= 360; this.pitchIdeal = F(a); }   // func_80328CA8
  level(rate) { this.pitchTo(0); this.turnPitch(rate); }   // chfinalboss_func_80387ACC
  towardPlayer(r) { this.yawIdeal = F(this.yawToPlayer()); this.turn(r); return this.yawIdeal < F(this.yaw + r) && F(this.yaw - r) < this.yawIdeal; }
  rise(maxY, step) { if (F(this.pos[1] + step) > maxY) { this.pos[1] = F(maxY); return true; } this.pos[1] = F(this.pos[1] + step); return false; }   // chfinalboss_func_8038871C
  aim() { const L = this.L, s = this.predict(0.8); this.tgt = [s[0], 0, s[2]];   // chfinalboss_func_80387B00
    this.vel = [F(this.pos[0] - s[0]), 0, F(this.pos[2] - s[2])]; L.u14 = F(Math.sqrt(F(F(this.vel[2] * this.vel[2]) + F(F(this.vel[0] * this.vel[0]) + F(this.vel[1] * this.vel[1])))));
    norm(this.vel); this.yawIdeal = F(yaw2(this.vel[0], this.vel[2]) + 180); L.u18 = this.pos[1]; L.u1C = s[1]; L.u20 = L.u14; }
  arc(rate) { const L = this.L; const a = F(L.u14 * L.u14), b = F(L.u20 * L.u20), h = F(L.u18 - L.u1C);   // chfinalboss_func_80387BFC
    this.pitchTo(yaw2(F(2.0 * L.u20 * h), a)); this.turnPitch(rate);
    this.pos[0] = F(this.tgt[0] + F(this.vel[0] * L.u20)); this.pos[2] = F(this.tgt[2] + F(this.vel[2] * L.u20)); this.pos[1] = F(L.u1C + F(F(h * b) / a)); }
  fall() { const L = this.L; this.pos[0] = F(this.tgt[0] + F(this.vel[0] * L.u20)); this.pos[2] = F(this.tgt[2] + F(this.vel[2] * L.u20)); this.pos[1] = F(L.u1C - F(L.u2C * L.u20)); }   // chfinalboss_func_80387D4C
  nearestWp() { let best = F(1e8); for (let i = 0; i < 8; i++) { const dx = F(this.wp[i][0] - this.pos[0]), dz = F(this.wp[i][2] - this.pos[2]); const d = F(F(dx * dx) + F(dz * dz)); if (d < best) { this.L.u5 = i; best = d; this.tgt = this.wp[i].slice(); } } }   // chfinalboss_func_80387E1C
  shortOf(d) { const w = this.wp[this.L.u5], p = (this.env.feet || this.env.player); const v = norm([F(w[0] - p[0]), F(w[1] - p[1]), F(w[2] - p[2])]); this.tgt = [F(w[0] + F(d * v[0])), F(w[1] + F(d * v[1])), F(w[2] + F(d * v[2]))]; }   // chfinalboss_func_80387F70
  launch(v) { this.vel = yawRot(v, this.yaw); }   // chfinalboss_func_803880A0
  ref(i) { const p = this.refPoint ? this.refPoint(i) : null; return p ? p.map(F) : this.pos.slice(); }
  throwFireball(t) { if (!this.atAnim(0.5)) return false; const o = this.ref(5); const start = [o[0], F(o[1] + 80), o[2]], to = this.predict(t), acc = [0, -1000, 0];   // chfinalboss_throwObject
    const vel = [0, 1, 2].map(i => F(F(F(to[i] - o[i]) / t) - F(F(acc[i] * t) / 2))); this.queueChild(['fire', start, vel, acc]); return true; }
  castSpell(vmax, accel) { if (!this.atAnim(0.5)) return; const o = this.ref(6); this.queueChild(['blast', [o[0], F(o[1] + 100), o[2]], vmax, accel]); }   // chfinalboss_func_803873DC
  spellHit() { const ph = this.L.phase, base = [0, 0x10F2, 0x110B, 0x1122, 0x113B, 0x1154][ph]; if (base && !this.spellHits[ph] && (ph < 4)) { if (this.say(base, 5, 0)) this.spellHits[ph] = 1; } }   // chSpellFireball_collisionDie dialogs
  // ---- phases (chfinalboss_setPhase)
  setPhase(ph) { const L = this.L; L.phase = ph; L.hits = 0; L.u2 = 0; L.u3 = 0; L.u4 = 0; L.uA = 0; L.uC = 0; L.uD = L.uE = 1;
    if (ph === 0) { this.setStateDir(1, F(0.0001), 1); this.t0 = 0; }
    if (ph === 1) { this.setStateDir(2, F(0.0001), 1); this.rf2(0.95, 1.05); L.u5 = 0; this.tgt = this.wp[0].slice(); L.ph1hit = 0; }
    if (ph === 2) { this.setStateDir(0xE, F(0.0001), 1); L.u5 = 8; this.tgt = this.wp[8].slice(); this.say(0x1106, 5, 4); }   /* gcdialog_showDialog(randi2(0, 5) + 0x1106, 4) */
    if (ph === 3) { this.setStateDir(0x15, F(0.0001), 1); L.u5 = 0xC; this.tgt = this.wp[0xC].slice(); this.lifetime = F(15); } }   // (phase 3's own update is not ported)
  p1State(n) { const L = this.L; const t = this.anim.t; L.phase = 1; this.setStateDir(n, F(0.0001), 1); this.anim.once = false; L.uC = 0;   // chfinalboss_phase1_setState
    if (n === 2) this.nearestWp();
    if (n === 5) { this.rf2(0.95, 1.05); this.spd = 0; this.lifetime = 0; }
    if (n === 6) { L.uC = 1; this.spd = 0; this.aim(); L.uA = 0; }
    if (n === 7) { L.u14 = F(Math.min(Math.max(L.u14, 2000), 2700)); L.u18 = F(400); L.u28 = F((-this.spd * this.spd) / (2.0 * L.u14)); L.uC = 1; this.anim.t = t; }
    if (n === 8) { L.u28 = F((-this.spd * this.spd) / (2.0 * 1150)); L.u2C = F((100 - L.u1C) / 1150); }
    if (n === 9) { this.anim.once = true; this.anim.t = t; }
    if (n === 0xA) this.rf2(0.95, 1.05);
    if (n === 0xD) { this.rf2(0.95, 1.05); if (L.hits >= 4) { this.dropHealth(); this.say(0x1101, 5, 4, () => { if (this.L.phase === 1) this.p1State(0xC); }); L.u9 = 1; } } }   // + the honeycomb (func_80388110: the text; when it closes, the spell)
  // __chfinalboss_dropHealth (through the spawn queue, after the draw): a honeycomb bundle (BUNDLE_14) from her place, thrown away from
  // the middle of the arena (bundle_setYaw(yaw to 0,0,0))
  dropHealth() { const env = this.env; if (!env.spawnQueue || !env.spawnActor) return; env.spawnQueue(() => { const g = env.bundleG || (env.bundleG = { yaw: 0, rv: 1, c4c: 400 });
    g.yaw = F(Math.trunc(yawTo(this.pos[0], this.pos[2], 0, 0)));   /* subaddie_getYawToPosition: s32 */ const h = env.spawnActor(0x50, this.pos, 0); if (h && h.bundleSpawn) h.bundleSpawn(0x14); }); }
  p2State(n) { const L = this.L; L.phase = 2; this.setStateDir(n, F(0.0001), 1); this.anim.once = false;   // chfinalboss_phase2_setState
    if (n === 0xE) { L.u5 = L.hits + 8; this.tgt = this.wp[L.u5].slice(); }
    if (n === 0x14) L.uA = 0; }
  phase1(dt) { const L = this.L;
    switch (this.state) {
      case 2: L.uC = 0; this.glow(); this.level(F(60 * dt)); this.shortOf(950); if (flyTo(this, this.tgt, 1000, 1800, 200, 1000, 600, dt)) { this.p1State(3); this.tgt = this.wp[L.u5].slice(); } break;
      case 3: { L.uC = 0; this.glow(); const v = mapF(dist(this.pos, this.tgt), 300, 1000, 100, 1000); this.level(F(60 * dt)); if (flyTo(this, this.tgt, v, 1800, 200, 500, 300, dt)) this.p1State(4); break; }
      case 4: L.uC = 0; this.glow(); this.level(F(60 * dt)); if (this.towardPlayer(F(240 * dt))) this.p1State(5); break;
      case 5: this.aim(); this.lifetime = F(this.lifetime + dt);
        if (this.lifetime < 0.3333333333333333) this.spd = F(this.spd + 3300.0 * dt); else if (0.7333333333333334 < this.lifetime) this.spd = F(this.spd - 3300.0 * dt);
        L.u20 = F(L.u20 + F(this.spd * dt)); this.arc(F(45 * dt)); this.turn(F(30 * dt)); if (this.lifetime > 1.0) this.p1State(6); break;
      case 6: { this.glow(); const a = F(SWOOP[L.hits] * dt); this.spd = F(L.u4 >= L.hits + 1 ? this.spd + a * 0.66 : this.spd + a);
        L.u20 = F(L.u20 - F(this.spd * dt)); this.arc(F(180 * dt)); this.turn(F(30 * dt));
        if (L.uA === 0 && L.u20 < L.u14 * 0.65) L.uA = 1;
        if (L.u14 * 0.75 < L.u20) { const s = this.predict(0); this.tgt = [s[0], 0, s[2]]; this.vel = norm([F(this.pos[0] - s[0]), 0, F(this.pos[2] - s[2])]); this.yawIdeal = F(yaw2(this.vel[0], this.vel[2]) + 180); }
        if (L.u20 < 0.0) { const k = L.hits === 0 ? 1 : 0; if (L.u4 >= k + L.hits) { this.p1State(8); L.u4 = 0; } else { this.p1State(7); L.u4++; } } break; }
      case 7: this.glow(); this.spd = F(this.spd + F(L.u28 * dt)); L.u20 = F(L.u20 - F(this.spd * dt)); this.arc(F(180 * dt)); this.turn(F(30 * dt)); if (this.spd < 0) this.p1State(4); break;
      case 8: this.smoke(); this.glow(); this.spd = F(this.spd + F(L.u28 * dt)); L.u20 = F(L.u20 - F(this.spd * dt)); this.level(F(60 * dt)); this.fall(); this.turn(F(30 * dt));
        if (this.spd < 0) { this.p1State(9); this.lifetime = F(4); } break;
      case 9: this.smoke(); if (this.lifetime > 0.0) this.lifetime = F(this.lifetime - dt); else if (this.atAnim(0.9999)) { this.p1State(2); this.launch(2000); } break;
      case 0xA: this.level(F(60 * dt)); this.towardPlayer(30); this.rise(460, F(400 * dt)); this.throwFireball(F(1)); if (this.atAnim(0.9999)) { this.p1State(2); this.launch(2000); } break;
      case 0xB: this.level(F(60 * dt)); this.towardPlayer(30); if (L.u9) this.rise(460, F(400 * dt)); break;
      case 0xC: this.level(F(60 * dt)); this.towardPlayer(30); this.rise(460, F(400 * dt)); this.castSpell(600, 2000); if (this.atAnim(0.9999)) this.setPhase(2); break;
      case 0xD: this.level(F(60 * dt)); this.towardPlayer(30); if (this.atAnim(0.9999)) this.p1State(L.hits >= 4 ? 0xB : 0xA); break; } }
  smoke() { if ((this.env.globalTimer & 7) === 0 && this.rand.f() < 0.5) this.smokePuff([F(0.1), F(0.2), F(3.9), F(4.9)]); }   // chfinalboss_func_803885DC: smoke puffs (randf < 0.5)
  // chfinalboss_func_8038856C -> createSmokeParticles: 2 smoke particles from her model point 7 (her position when not drawn)
  smokePuff(sc) { const M = this.env.pem; if (!M) return; const at = (this._dr && this._dr.drawn && this.refPoint && this.refPoint(7)) || this.pos;
    const e = M.newEmitter(2); e.pos = at.map(F); e.frames = [0, 7]; e.scale0 = [sc[0], sc[1]]; e.scale1 = [sc[2], sc[3]]; e.setInterval(0.0, 0.01); e.life = [F(2.8), F(3.2)]; e.fadeIn = F(0.3); e.fadeOut = F(0.4); e.emitN(2); }
  // chfinalboss_spawnBroomstickGlowParticles (drawn the update before): red sparkles while swooping (6, 7: a glow every other update and a
  // sparkle each update), smoke while the broom breaks (8, 9), else yellow (a glow every 4th update, a sparkle on a 62 % roll); each one
  // is a one-particle emitter of its own (createGreenGlowParticle / createSingleSpriteParticle)
  glow() { if (typeof process !== "undefined" && process.env.FB_TRACE) console.log("    glow gt " + this.env.globalTimer + " state " + this.state + " dr " + !!this._dr + " drawn " + (this._dr && this._dr.drawn) + " pos " + this.pos.map(Math.round) + (this._dr ? " u124_7 " + this._dr.u124_7 + " u58 " + this._dr.u58 + " propOn " + this._dr.propOn + " key " + this._dr.key + " gone " + this._dr.gone : "")); if (!(this._dr && this._dr.drawn)) return; const gt = this.env.globalTimer | 0, s = this.state; const red = s === 6 || s === 7, grey = s === 8 || s === 9;
    const at = (this.refPoint && this.refPoint(7)) || this.pos; const M = this.env.pem;
    const one = (sc0, sc1, life, fi, fo) => { if (!M) return; const e = M.newEmitter(1); e.pos = at.map(F); e.scale0 = sc0.map(F); e.scale1 = sc1.map(F); e.setInterval(0.0, 0.01); e.life = life.map(F); e.fadeIn = F(fi); e.fadeOut = F(fo); e.emitN(1); };
    if ((red && (gt & 1)) || (!red && !grey && (gt & 3) === 0)) one([1.8, 2.1], [1.3, 1.4], [1.1, 1.3], 0.15, 0.3);
    if (grey) this.smokePuff([F(0.1), F(0.2), F(1.9), F(3.9)]);
    if (!grey && (red || this.rand.f() < 0.62)) one([0.2, 0.3], [0.5, 0.6], [1.1, 1.3], 0.01, 0.7); }
  phase2(dt) { const L = this.L, h = L.hits;
    switch (this.state) {
      case 0xE: this.glow(); this.level(F(30 * dt)); if (flyTo(this, this.tgt, mapF(dist(this.pos, this.tgt), 70, 1000, 100, SPEED2[h]), SPEED2[h] * 2, 160, 500, 70, dt)) { L.uA = 1; this.p2State(0xF); } break;
      case 0xF: if (this.towardPlayer(9)) this.p2State(0x10); break;
      case 0x10: this.towardPlayer(3); this.throwFireball(F(1.3)); if (this.atAnim(0.9999)) { this.p2State(0x12); L.u3++; if (L.u3 >= 4) { L.u3 = 0; this.lifetime = F(WAIT2[h] * 3); } else this.lifetime = WAIT2[h]; } break;
      case 0x11: this.towardPlayer(3); this.castSpell(1200, 2400); if (this.atAnim(0.9999)) this.setPhase(3); break;
      case 0x12: this.towardPlayer(3); if (this.lifetime > 0.0) { this.lifetime = F(this.lifetime - dt); break; } if (this.towardPlayer(3)) this.p2State(0x10); break;
      case 0x13: if (this.atAnim(0.9999)) this.p2State(0xE); break;
      case 0x14: if (this.atAnim(0.9999)) { if (L.hits >= 4) { this.say(0x1115, 5, 0x20); this.say(0x111A, 3, 4, null, () => { this.L.flightPad = 1; }); this.p2State(0x11); } else { this.p2State(0xE); this.launch(2000); } } break; } }
  // collision scripts: touch = chfinalboss_collisionActive, ow = chfinalboss_collisionPassive
  onTouchPlayer() { const L = this.L; if (L.phase === 1) { this.rf2(0.95, 1.05); if (L.ph1hit === 0) { if (this.say(0x10ED, 5, 0)) L.ph1hit++; } } }
  ow() { const L = this.L;
    if (L.phase === 1) { if (L.hits === 0) this.say(0x10F7, 5, 0x20); if (L.hits + 1 < 5) { L.hits++; this.p1State(0xD); L.u4 = 0; } }
    else if (L.phase === 2 && this.state !== 0x14) { if (L.u2 + 1 >= 3) { L.u2 = 0; if (L.hits === 0) this.say(0x1110, 5, 0x20); if (L.hits + 1 < 5) { L.hits++; this.p2State(0x14); } } else { L.u2++; this.p2State(0x13); } } }
  die() { }
  // chfinalboss_func_80386FD8 / 80386EC0 through the spawn queue (after the draw): the new actor's marker (a randf), the throw sound (randf2)
  queueChild(x) { const env = this.env; if (!env.spawnQueue) { (env.fbQueue = env.fbQueue || []).push(x); return; }
    env.spawnQueue(() => { const R = env.rand; if (R) { const t = R.tag; R.tag = 'cube'; R.f(); R.tag = t; } this.rf2(0.95, 1.05); const c = x[0] === 'fire' ? new Fireball(this, x[1], x[2], x[3]) : new GreenBlast(this, x[1], x[2], x[3]); if (env.cubeC && env.cubeKey) c.spawnKey = env.cubeKey(x[1]); if (typeof process !== 'undefined' && process.env.CUBE_TRACE) console.log('    child spawn ' + x[0] + ' at ' + x[1].map(v => v.toFixed(1)) + ' key ' + c.spawnKey); this.children.unshift(c); if (env.spawnDrawFor) env.spawnDrawFor(c); }); }
  preUpdate() { this.children = this.children.filter(c => !c.dead); const q = this.env.fbQueue; if (!q || !q.length) return;   // the spawn queue: fireballs / spells thrown last update
    for (const x of q) { this.rf2(0.95, 1.05); this.children.unshift(x[0] === 'fire' ? new Fireball(this, x[1], x[2], x[3]) : new GreenBlast(this, x[1], x[2], x[3])); } q.length = 0; }
  update() { if (this.dead) return; const env = this.env, dt = env.dt; if (typeof process !== 'undefined' && process.env.FBY_TRACE) console.log('    fb gt ' + env.globalTimer + ' st ' + this.state + ' yaw ' + this.yaw + ' ideal ' + this.yawIdeal + ' player ' + env.player.map(v => v.toFixed(2)) + ' pos ' + this.pos.map(v => v.toFixed(2)));
    if (!this.vinit) { this.vinit = true; this.setPhase(0); this.L.hits = 0; this.L.u9 = 0; }
    else if (this.L.phase === 0) { if (this.t0 >= 0) { this.t0 = F(this.t0 + dt); if (this.t0 >= 2.0) { this.t0 = -1; if (env.fightSeen) this.ri2(0, 5); this.setPhase(1); } } }   // timedFunc 2 s: the dialog, closed at once -> phase 1
    else if (this.L.phase === 1) this.phase1(dt); else if (this.L.phase === 2) this.phase2(dt);
    this.markerId = this.markerFor(); this.last = (env.feet || env.player).map(F); this.soundT = this.anim.t; this.animStep(); }
  // the savestate's Gruntilda: her local struct (ActorLocal_FinalBoss at actor + 0x7C), target (unk1C), speed (actor_specific_1_f), velocity
  fromGame(g) { super.fromGame(g); const b = Buffer.from(g.local || '', 'hex'); const u8 = k => b.length > k ? b[k] : 0, f = k => b.length >= k + 4 ? F(b.readFloatBE(k)) : 0;
    this.vinit = !!g.volatileInit; this.tgt = g.home.map(F); this.vel = g.vel.map(F); this.spd = F(g.speed); this.lifetime = F(g.lifetime); this.pitch = F(g.pitch || 0); this.pitchIdeal = F(g.pitchIdeal || 0); this.yawIdeal = F(g.yawIdeal);
    const L = this.L; Object.assign(L, { phase: u8(0), hits: u8(1), u2: u8(2), u3: u8(3), u4: u8(4), u5: u8(5), u9: u8(9), uA: u8(0xA), uC: u8(0xC), uD: u8(0xD), uE: u8(0xE), ph1hit: b.length >= 0x14 ? b.readInt32BE(0x10) : 0,
      u14: f(0x14), u18: f(0x18), u1C: f(0x1C), u20: f(0x20), u28: f(0x28), u2C: f(0x2C) });
    if (L.phase !== 0) this.t0 = -1; this.last = null; }   // chFinalBossPlayerPosition is not in the actor: Banjo's own position is used for the first update
  sprites() { return this.children.filter(c => c instanceof GreenBlast && !c.dead).map(c => [+c.pos[0].toFixed(1), +c.pos[1].toFixed(1), +c.pos[2].toFixed(1), 0x6C7, +c.scale.toFixed(3)]); }
  snapExtra() { const r = this.children.filter(c => c instanceof Fireball && !c.dead).map(c => [+(c.pos[0] - this.pos[0]).toFixed(2), +(c.pos[1] - this.pos[1]).toFixed(2), +(c.pos[2] - this.pos[2]).toFixed(2), +c.yaw.toFixed(1), 'mdl', 0x541, +c.scale.toFixed(3), 0, 0, null]); return r.length ? r : 0; }
  save() { const s = super.save(); s.L = Object.assign({}, this.L); s.children = this.children.map(c => [c instanceof Fireball ? 'f' : 'g', c.save(), c._dr || null]); delete s.bones; delete s.mdl; delete s.refPoint; return s; }
  restore(s) { const kids = s.children; super.restore(Object.assign({}, s, { children: undefined })); this.L = Object.assign({}, s.L);
    this.children = (kids || []).map(([k, x, dr]) => { const c = k === 'f' ? new Fireball(this, x.pos, x.vel, x.acc) : new GreenBlast(this, x.pos, x.vmax, x.accel); Object.assign(c, x); if (dr) { dr.h = c; Object.defineProperty(c, '_dr', { value: dr, writable: true, enumerable: false }); } for (const a of ['pos', 'vel', 'acc']) if (x[a]) c[a] = x[a].slice(); return c; }); }
}
FinalBoss.fromRoom = (h, R) => { const fm = R.models && R.models[0x541]; if (fm && fm.vhdr) h.fireMdl = { hit: fm.hit || null, center: fm.vhdr.slice(6, 9), norm: fm.vhdr[9] };   // the fireball's model (asset 0x541), the green blast's sprite (0x6C7)
  const sp = R.sprites && R.sprites[0x6C7]; if (sp && sp.rad) h.blastR = sp.rad * 2; };   // an actor sprite's touch radius is the whole larger side (func_80331E64), centred half of it up
if (typeof module !== 'undefined' && module.exports) module.exports = { FinalBoss, Fireball, GreenBlast, flyTo }; else Object.assign(root, { FinalBoss, Fireball, GreenBlast });
})(typeof self !== 'undefined' ? self : this);
