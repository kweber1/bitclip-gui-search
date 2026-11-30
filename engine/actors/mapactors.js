// mapactors.js -- Claude 2026-11-30: things in a room that move and that Banjo can touch, stepped with him every update.
//   const MA = require('./actors/mapactors.js'); MA.attach(world, map, roomActors, { rand, raised, version })
//   roomActors = data/actors/0xNN.json (tools/room_actors.js: models with collision and anim-vertices lists, read from the user's ROM)
// The world then has world.actors = { tick(dt, playerPos), save(), restore(s) }; engine/bkmove.js calls tick after Banjo's update
// (as the game: the player, then the map's own code, then the draw that writes the collision vertices the next update uses).
// So far: Clanker (map 0x0B, engine/actors/clanker.js) as a moving collision model: his own vertex list moved by his animation each
// update (code_5FB00.c animVerticesList_transform), at his position (5500, y, 0).
'use strict';
const path = require('path');
const BK = require(path.join(__dirname, '..', 'bkcol.js')); const K = require('./bkanim.js'); const { Clanker } = require('./clanker.js');
const F = Math.fround;
function attach(world, map, R, o = {}) {
  const sp = (R && R.special || []).find(x => x.kind === 'clanker'); if (map !== 0x0B || !sp) return null;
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
    tick(dt, player) { C.update(dt, player); place(); pose(player); world._groups = null; },
    save() { const s = { pos: C.pos.slice(), anim: Object.assign({}, C.anim, { from: C.anim.from && Object.assign({}, C.anim.from) }), rng: C.rand && C.rand.state ? C.rand.state() : null, eyes }; for (const k of keys) s[k] = C[k]; return s; },
    restore(s) { C.pos = s.pos.slice(); C.anim = Object.assign({}, s.anim, { from: s.anim.from && Object.assign({}, s.anim.from) }); for (const k of keys) C[k] = s[k]; if (s.rng && C.rand) { C.rand.e0 = s.rng[0]; C.rand.e4 = s.rng[1]; C.rand.e8 = s.rng[2]; } eyes = s.eyes; place(); pose(null); } };
  return world.actors; }
module.exports = { attach };
