// mapactors.js -- Claude 2026-11-30: things in a room that move and that Banjo can touch, stepped with him every update.
//   const MA = require('./actors/mapactors.js'); MA.attach(world, map, roomActors, { rand, raised, version })
//   roomActors = data/actors/0xNN.json (tools/room_actors.js: models with collision and anim-vertices lists, read from the user's ROM)
// The world then has world.actors = { tick(dt, playerPos), save(), restore(s) }; engine/bkmove.js calls tick after Banjo's update
// (as the game: the player, then the map's own code, then the draw that writes the collision vertices the next update uses).
// So far: walking enemies that use the humanoid-baddie AI (Grublins, Gruntlings: engine/actors/humanoid.js), and Clanker (map 0x0B,
// engine/actors/clanker.js) as a moving collision model: his own vertex list moved by his animation each
// update (code_5FB00.c animVerticesList_transform), at his position (5500, y, 0).
'use strict';
const path = require('path');
const BK = require(path.join(__dirname, '..', 'bkcol.js')); const K = require('./bkanim.js'); const KA = K; const { Clanker } = require('./clanker.js');
const F = Math.fround;
const { Humanoid } = require('./humanoid.js'); const { Chimpy } = require('./chimpy.js'); const { Honeycomb } = require('./honeycomb.js'); const { Crab } = require('./crab.js'); const { Termite } = require('./termite.js'); const { GrilleChompa } = require('./grillechompa.js'); const { Sawblade } = require('./sawblade.js'); const BKC = require('./collide.js'); const BPOSE = require('./banjopose.js'); const { Bigbutt } = require('./bigbutt.js'); const { Beehive } = require('./beehive.js'); const { Whipcrack } = require('./whipcrack.js'); const { Teehee } = require('./teehee.js'); const { PortraitChompa } = require('./portraitchompa.js'); const { Caterpillar } = require('./caterpillar.js'); const { BeeSwarm } = require('./beeswarm.js'); const { Snarebear } = require('./snarebear.js'); const { ChumpFish } = require('./chumpfish.js'); const { Shrapnel } = require('./shrapnel.js'); const { Clucker } = require('./clucker.js'); const { Croctus } = require('./croctus.js'); const { Flibbit } = require('./flibbit.js'); const { Slappa } = require('./slappa.js'); const { Scarab } = require('./scarab.js'); const { Bat } = require('./bat.js'); const { Grimlet } = require('./grimlet.js'); const { BoomBox } = require('./boombox.js'); const { Flotsam } = require('./flotsam.js'); const { Clam } = require('./clam.js'); const { Lockup } = require('./lockup.js'); const { IceCube } = require('./icecube.js'); const { Snowman } = require('./snowman.js'); const { SnackerCtl } = require('./snacker.js'); const { Napper } = require('./napper.js'); const { Loggo, Motzhand } = require('./mmmprops.js'); const { Fire, Drips } = require('./fx.js'); const { Jinjo } = require('./jinjo.js'); const { Conga } = require('./conga.js'); const { Nipper } = require('./nipper.js'); const { Grabba } = require('./grabba.js');
// actor id -> its ported AI (each file says what is exact and what is simplified)
function classFor(id) { if (Humanoid.TYPES[id]) return Humanoid; if (Crab.TYPES[id]) return Crab; if (id === 0x5) return Termite; if (id === 0x1CC) return GrilleChompa; if (Sawblade.isSaw(id)) return Sawblade; if (id === 0x4 || id === 0xE) return Bigbutt; if (id === 0x12) return Beehive; if (id === 0x30F || id === 0x28A) return Whipcrack; if (id === 0xCA) return Teehee; if (id === 0x381) return PortraitChompa; if (id === 0x2A2) return Caterpillar; if (id === 0x34D) return BeeSwarm; if (id === 0x1E9) return Snarebear; if (id === 0xA) return ChumpFish; if (id === 0x3C1) return Teehee; if (id === 0x56) return Shrapnel; if (id === 0x29F) return Clucker; if (id === 0x1FA) return Croctus; if (id === 0x133) return Flibbit; if (id === 0x120) return Slappa; if (id === 0x380 || id === 0x134) return Scarab; if (id === 0x163) return Bat; if (id === 0x1C6) return Grimlet; if (id === 0x2A4 || id === 0x30D) return BoomBox; if (id === 0x13B) return Flotsam; if (id === 0x69) return Clam; if (id >= 0x151 && id <= 0x153) return Lockup; if (id === 0x37D) return IceCube; if (id === 0x124) return Snowman; if (id === 0x39) return Napper; if (id === 0x37F) return Loggo; if (id === 0x3A) return Motzhand; if (id === 0x383) return Fire; if (id === 0x354) return Drips; if (id >= 0x5E && id <= 0x62) return Jinjo; if (id === 0x8) return Conga; if (id === 0x117) return Nipper; if (id === 0x118) return Grabba; if (id === 0xF) return Chimpy; if (id === 0x47 || id === 0x50) return Honeycomb; return null; }
// walking enemies (humanoid.js): each update, in the game's order (the last spawned first), with the shared random generator
function attachBaddies(world, R, o) { const list = []; const mapLine = (st, en, n, filt) => { let r = world._cl_line(world.opa, st, en, n, filt); if (world.xlu) { const x = world._cl_line(world.xlu, st, en, n, filt); r = x || r; } return r; };
  const mapMovingSphere = (a, b, r, n, steps, filt) => { let o = world._cl_moving_sphere(world.opa, a, b, r, n, steps, filt); if (world.xlu) { const x = world._cl_moving_sphere(world.xlu, a, b, r, n, steps, filt); o = x || o; } return o; };   // mapModel_intersectMovingSphere (room model only)
  const mapSphere = (c, r, n, filt) => { let o = world._cl_sphere(world.opa, c, r, n, filt); if (world.xlu) { const x = world._cl_sphere(world.xlu, c, r, n, filt); o = x || o; } return o; };   // mapModel_intersectSphere
  const W = { mapLine, mapMovingSphere, mapSphere, moving_sphere: (a, b, r, n, steps, filt) => world.moving_sphere(a, b, r, n, steps, filt), line: (a, b, n, filt) => world.line(a, b, n, filt), sphere: (c, r, n, filt) => world.sphere(c, r, n, filt) };
  const env = { map: o.map, setup: R.actors || [], terr: R.territories || [], mapHit: R.mapHit || null, fps: o.version === 'NTSC' ? 60 : 50, items: (R.actors || []).filter(a => a.id === 0x52 || a.id === 0x129).map(a => ({ id: a.id, pos: a.pos.map(F), gone: false })), rand: o.rand || world.rng, player: [0, -1e6, 0], dt: F(0.04), globalTimer: o.globalTimer | 0, world: W, lookAt: false, iframes: 0 };
  for (const a of R.actors || []) { const K = classFor(a.id); if (!K) continue; const m = a.model && R.models[a.model]; const rad = m && m.vhdr ? F(m.vhdr[9] * 0.5 * (a.scale || 1)) : 50;   // marker size: half the model's extent (approximation of func_8033229C)
    const hh = new K({ id: a.id, pos: a.pos, yaw: a.yaw, anims: a.anims, start: parseInt(a.start) || 1, radius: rad, scale: a.scale, selector: a.selector }, env); hh.roomIndex = R.actors.indexOf(a); hh.markerId = a.marker; if (a.flags & 1) hh.spawnTerr(a.pos); else { hh.t25 = 0; hh.t18 = 0; } hh.dieOnAny = !!(a.flags & 0x10000); hh.scale = F(a.scale || 1); if (m && m.vhdr) hh.mdl = { hit: m.hit || null, center: m.vhdr.slice(6, 9), norm: m.vhdr[9] }; if (m && m.vhdr) { const sc = F(a.scale || 1); hh.radius = F(Math.trunc(m.vhdr[9]) * sc); hh.cy = Math.trunc(F(m.vhdr[7] * sc)); }   // func_8033229C: local_norm (whole units) x scale; marker centre height (s16)
    if (m && m.skel && m.skel.bones && m.skel.bones.length && (a.flags & 0x20)) hh.bones = () => { const A = R.anims[hh.anim.id]; return A ? KA.boneMatrices(m.skel, KA.boneList(A, hh.anim.t, null, hh.boneOvr ? hh.boneOvr() : null)) : null; };   // ACTOR_FLAG_UNKNOWN_5: hitboxes follow the bones
    if (m && m.refs && m.refs.length) hh.refPoint = i => { const r = m.refs.find(x => x.index === i); if (!r) return null; const M = hh.bones ? hh.bones() : null;   // the model's reference point i (marker->unk44)
      const q = r.mtx >= 0 && M && M[r.mtx] ? KA.apply(M[r.mtx], r.point) : r.point; return BK.m2w(hh.pos, [hh.pitch || 0, hh.yaw, hh.roll || 0], F(hh.scale || 1)).apply(q.map(F)); };
    if (K === Conga) { const om = R.models[Conga.ORANGE_MODEL]; if (om && om.vhdr) { hh.orangeMdl = { hit: om.hit || null, center: om.vhdr.slice(6, 9), norm: om.vhdr[9] }; hh.orangeR = F(Math.trunc(om.vhdr[9])); } }
    if (K === Snowman) { const bm = R.models[Snowman.BALL_MODEL]; if (bm && bm.vhdr) { hh.ballMdl = { hit: bm.hit || null, center: bm.vhdr.slice(6, 9), norm: bm.vhdr[9] }; hh.ballR = F(Math.trunc(bm.vhdr[9])); } }
    list.push(hh);
    if (K === Sawblade && m && m.col) { const cl = BK.load_model(m.col, 'sawblade'); const pr = { name: 'sawblade', kind: 'actor', cl, pos: hh.pos, rot: [0, 0, 0], sc: F(1), cube: null, order: 0 };   // its collision turns with it
      hh.prop = pr; hh.place = () => { pr.rot = [0, 0, hh.roll]; pr.W = BK.w2m(pr.pos, pr.rot, pr.sc); pr.M = BK.m2w(pr.pos, pr.rot, pr.sc); pr.R = BK.m2w(null, pr.rot, F(1)); pr.gn = F(cl.global_norm); }; hh.place(); world.props = (world.props || []).concat([pr]); world._groups = null; } }
  if (o.state && o.state.length) {   // a savestate's actors: match each to its setup actor (same id, nearest), take its values; the game updates the array from the end
    const used = new Set(), idx = new Map();
    for (const h of list) { let best = null, bd = 1e18; for (const g of o.state) { if (g.id !== h.id || used.has(g)) continue; const d = (g.pos[0] - h.pos[0]) ** 2 + (g.pos[1] - h.pos[1]) ** 2 + (g.pos[2] - h.pos[2]) ** 2; if (d < bd) { bd = d; best = g; } }
      if (best) { used.add(best); idx.set(h, best.index); if (h.fromGame) h.fromGame(best); } else { h.dead = true; h.absent = true; } }   // not in the savestate: not spawned (far away) or gone
    list.sort((a, b) => (idx.has(b) ? idx.get(b) : -1) - (idx.has(a) ? idx.get(a) : -1)); env.fromState = used.size;
    return { list, env }; }
  // func_8032C9C0 / func_8032C850: an actor's sphere (half its size, at its centre) touching another live actor with the same marker
  env.bump = (h, old) => { const c = [Math.trunc(h.pos[0]), Math.trunc(h.pos[1]) + (h.cy | 0), Math.trunc(h.pos[2])]; const r = F(h.radius / 2);
    for (const g of list) { if (g === h || g.dead || g.collidable === false || g.markerId !== h.markerId) continue; if (BKC.touches(g, c, r)) { env.bumpProp = g.pos.map(v => Math.trunc(v)); h.pos = old.slice(); return true; } } return false; };
  env.list = list.reverse();
  const sk = (R.special || []).find(x => x.kind === 'snacker'); if (sk) { const c = new SnackerCtl(env, o.map); const m = R.models[sk.model]; if (m && m.vhdr) { c.mdl = { hit: m.hit || null, center: m.vhdr.slice(6, 9), norm: m.vhdr[9] }; c.rad = F(Math.trunc(m.vhdr[9])); } env.list.unshift(c); }   // Snacker (TTC, RBB)
  return { list: env.list, env }; }
// touching Banjo (approximation of the marker collision): his two touch spheres (38 and 80 above his feet, radius 28 and 32, ba/marker.c)
// against the enemy's sphere. A charging enemy that is facing him turns away (func_802DB440) and Banjo is hurt (BS_OW) unless he is in
// his hurt state or the 0.6 s after it (baiFrame).
const contacts = (B, P) => BKC.contacts(B, P);   // engine/actors/collide.js
// where the enemies see Banjo (func_8028E964): his model's reference point 1, at his own height (subaddie_playerIsWithinSphere)
const INTR = new Set([0x0E, 0x34, 0x3C, 0x3F, 0x41, 0x44]);   // code_7060.c player_movementGroup -> BSGROUP_1_INTR: enemies wait (func_8028F098)
function playerPoint(player, P, current) { if (!P) return player.slice(); const p = BPOSE.points(P, current)[0]; return [p[0], player[1], p[2]]; }
// What the actors see of Banjo (checked in BizHawk against Bigbutt): his position after this update with his model's pose as last drawn
// (func_8028E924: drawn point + position change), but whether he is "active" and the time step as of the previous update (their
// timers lag a 3-frame update by one, and they still see him hurt on the update he gets up). post() records those for the next update.
function pre(B, dt, player, P) { const e = B.env; e.dt = e.nextDt != null ? e.nextDt : F(dt); e.nextDt = F(dt);
  if (!e.seen) e.seen = { active: !(P && INTR.has(P.state)) }; e.player = playerPoint(player, P); e.feet = player.slice(); e.playerActive = e.seen.active; e.P = P; e.water = !!(P && P.inWater); }
function post(B, player, P) { if (P && P.anim) BPOSE.track(P, B.env.nextDt); B.env.seen = { active: !(P && INTR.has(P.state)) }; }
function attach(world, map, R, o = {}) {
  const B = attachBaddies(world, R, Object.assign({ map }, o));
  const sp = (R && R.special || []).find(x => x.kind === 'clanker');
  if (map !== 0x0B || !sp) { if (!B.list.length) return null;
    world.actors = { baddies: B.list, env: B.env,
      tick(dt, player, P) { pre(B, dt, player, P); for (const h of B.list) if (h.preUpdate) h.preUpdate(); for (const h of B.list) if (h.children) for (const c of h.children) c.update(); for (const h of B.list) h.update(); contacts(B, P); for (const h of B.list) if (h.post) h.post(); for (const h of B.list) if (h.draw) h.draw(); B.env.globalTimer++; post(B, player, P); },
      save() { return { b: B.list.map(h => h.save()), g: B.env.globalTimer, i: B.env.iframes, nd: B.env.nextDt, sn: B.env.seen, pa: JSON.stringify(B.env.paths || []), it: B.env.items.map(i => i.gone), rng: B.env.rand && B.env.rand.state ? B.env.rand.state() : null }; },
      restore(s) { s.b.forEach((x, i) => B.list[i].restore(x)); B.env.globalTimer = s.g; B.env.iframes = s.i || 0; B.env.nextDt = s.nd; B.env.seen = s.sn; B.env.paths = JSON.parse(s.pa || '[]'); if (s.it) s.it.forEach((g, k) => { if (B.env.items[k]) B.env.items[k].gone = g; }); if (s.rng && B.env.rand) { B.env.rand.e0 = s.rng[0]; B.env.rand.e4 = s.rng[1]; B.env.rand.e8 = s.rng[2]; } } };
    world.actors.initial = world.actors.save(); return world.actors; }
  const d = R.models[sp.model]; if (!d || !d.col || !d.animVerts) return null;
  const cl = BK.load_model(d.col, 'clanker'); const C = new Clanker({ rand: o.rand || world.rng || null, meet: sp.meet || [0, -1e6, 0], raised: !!o.raised });
  const prop = { name: 'clanker', kind: 'map actor', cl, pos: C.pos.map(F), rot: [0, 0, 0], sc: F(1), cube: null, order: -1 };
  const place = () => { prop.pos = C.pos.map(F); prop.W = BK.w2m(prop.pos, prop.rot, prop.sc); prop.M = BK.m2w(prop.pos, prop.rot, prop.sc); prop.R = BK.m2w(null, prop.rot, F(1)); prop.gn = F(cl.global_norm * prop.sc); };
  let eyes = null;
  const pose = (player) => { const A = R.anims[C.anim.id]; if (!A) return; const from = C.anim.from && R.anims[C.anim.from.id] ? { A: R.anims[C.anim.from.id], prog: C.anim.from.progress, w: 1 - C.anim.tprog } : null;
    const ov = C.boneOverrides(eyes, player || [0, -1e6, 0]); const unk8 = C.unk8; ov[0x40] = { scale: cur => cur.map(v => F(v + F(F(1.3 - v) * unk8))) };
    const M = K.boneMatrices(d.skel, K.boneList(A, C.anim.progress, from, ov)); cl.setVerts(K.animVertices(d.animVerts, M));
    eyes = {}; for (const r of d.refs || []) { const p = r.mtx >= 0 && M[r.mtx] ? K.apply(M[r.mtx], r.point) : r.point; eyes[r.index] = [p[0] + C.pos[0], p[1] + C.pos[1], p[2] + C.pos[2]]; } };
  place(); pose(null);
  world.props = (world.props || []).concat([prop]); world._groups = null;
  const keys = ['state', 'unk8', 'unk3C', 'unk4C', 'unk50', 'unk54', 'met', 'timeDelta', 'draws'];
  world.actors = { clanker: C, prop,
    baddies: B.list, env: B.env,
    tick(dt, player, P) { pre(B, dt, player, P); for (const h of B.list) if (h.preUpdate) h.preUpdate(); for (const h of B.list) if (h.children) for (const c of h.children) c.update(); for (const h of B.list) h.update(); contacts(B, P); for (const h of B.list) if (h.post) h.post(); for (const h of B.list) if (h.draw) h.draw(); B.env.globalTimer++; post(B, player, P); C.update(dt, player); place(); pose(player); world._groups = null; },
    save() { const s = { b: B.list.map(h => h.save()), g: B.env.globalTimer, i: B.env.iframes, nd: B.env.nextDt, sn: B.env.seen, pos: C.pos.slice(), anim: Object.assign({}, C.anim, { from: C.anim.from && Object.assign({}, C.anim.from) }), rng: C.rand && C.rand.state ? C.rand.state() : null, eyes }; for (const k of keys) s[k] = C[k]; return s; },
    restore(s) { s.b.forEach((x, i) => B.list[i].restore(x)); B.env.globalTimer = s.g; B.env.iframes = s.i || 0; B.env.nextDt = s.nd; B.env.seen = s.sn; C.pos = s.pos.slice(); C.anim = Object.assign({}, s.anim, { from: s.anim.from && Object.assign({}, s.anim.from) }); for (const k of keys) C[k] = s[k]; if (s.rng && C.rand) { C.rand.e0 = s.rng[0]; C.rand.e4 = s.rng[1]; C.rand.e8 = s.rng[2]; } eyes = s.eyes; place(); pose(null); } };
  world.actors.initial = world.actors.save(); return world.actors; }
// compact per-update record for replays: [[room actor index, x, y, z, yaw, anim asset, anim time], ...] and Clanker's state
function snap(A) { const r = { b: (A.baddies || []).filter(h => !h.dead && !h.hidden && h.roomIndex >= 0).map(h => [h.roomIndex, +h.pos[0].toFixed(2), +h.pos[1].toFixed(2), +h.pos[2].toFixed(2), +h.yaw.toFixed(1), h.anim.id, +h.anim.t.toFixed(4), h.state].concat(h.roll != null || h.snapExtra || h.pitch || h.boneOvr ? [h.roll != null ? +h.roll.toFixed(2) : 0, h.snapExtra ? h.snapExtra() : 0, h.pitch ? +h.pitch.toFixed(2) : 0, h.boneOvr ? h.boneOvr() : 0] : [])) };   // [index, x, y, z, yaw, anim, t, state, roll, extra (bees), pitch, bone overrides]
  if (A.clanker) { const C = A.clanker; r.c = [C.state, +C.pos[1].toFixed(2), C.anim.id, +C.anim.progress.toFixed(5), C.anim.from ? C.anim.from.id : 0, C.anim.from ? +C.anim.from.progress.toFixed(5) : 0, +C.anim.tprog.toFixed(4), +C.unk8.toFixed(4), +C.unk4C.toFixed(4)]; }
  const gone = (A.baddies || []).filter(h => (h.dead || h.hidden) && h.roomIndex >= 0).map(h => h.roomIndex); if (gone.length) r.x = gone;
  const sc = (A.baddies || []).find(h => h.snapSnacker); if (sc) { const v = sc.snapSnacker(); if (v) r.s = v; }   // Snacker: [x, y, z, yaw, pitch, anim, t, alpha]   // not drawn this update (killed, not spawned, or hiding like a Portrait Chompa)
  if (A.env && A.env.hits) r.h = A.env.hits; return r; }
module.exports = { attach, snap, classFor };
