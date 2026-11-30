// room_actors.js -- Claude 2026-11-30: the actors a room spawns (its setup file in YOUR ROM), with their real models and animations, for
// the page's 3D viewer.   node tools/room_actors.js <map, e.g. 0x02> [ROM]   ->   data/actors/0xNN.json (not in the repository)   (env BK_US_ROM: a US 1.0 ROM for the room models when the given ROM is not one)
// Actor id -> model and animation list: research/actors/actor_table.json (made from the decompilation by research/actors/make_table.py).
// Position, yaw (degrees) and scale (percent, 0 = 100) are the setup file's; secondaryId / selector are kept for the actors' own code.
'use strict';
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..'); const BA = require('./bkasset.js');
const map = parseInt(process.argv[2]); const RP = process.argv[3] || BA.romPath(ROOT);
if (!(map >= 0) || !RP || !fs.existsSync(RP)) { console.log('usage: node tools/room_actors.js <map> [ROM]   (ROM default: config.json)'); process.exit(1); }
const A = BA.open(RP); const S = A.setup(map); if (!S) { console.log('room 0x' + map.toString(16) + ' has no setup file'); process.exit(1); }
const TAB = JSON.parse(fs.readFileSync(path.join(ROOT, 'research', 'actors', 'actor_table.json'), 'utf8'));
const actors = [], models = {}, anims = {}; const want = new Set();
for (const n of S.nodes) { if (n.cat !== 6) continue; const t = (TAB[n.actor] || [])[0]; const e = { id: n.actor, name: t ? t.actor.replace(/^ACTOR_[0-9A-F]+_/, '').replace(/_/g, ' ').toLowerCase() : 'actor 0x' + n.actor.toString(16), info: t ? t.info : null, marker: t && t.marker != null ? t.marker : null, flags: t ? t.flags || 0 : 0, update: t ? t.update : null, file: t ? t.file : null,
    pos: n.pos, yaw: n.yaw, scale: n.scale ? n.scale / 100 : 1, secondary: n.u31, selector: n.sel, model: t && t.model > 0 ? t.model : null, anims: t ? t.anims : [], start: t ? parseInt(t.startAnim) || 0 : 0 };
  actors.push(e); if (e.model) want.add(e.model); }
// paths (engine/spline.js, the game's glspline): an actor that spawns on a path (and has an update2)
// follows it (path index and place in e.path); the animations its path's key nodes start are loaded too
const SPL = require(path.join(ROOT, 'engine', 'spline.js')); const paths = SPL.build(S.nodes);
for (const e of actors) { const t = (TAB[e.id] || [])[0]; e.update2 = t ? t.update2 : null; if (!e.update2 || e.update2 === 'NULL') continue;   // marker->unk2C_2 runs update2 only
  const at = SPL.attach(paths, S.nodes, { u31: e.secondary, pos: e.pos }); if (!at) continue; e.path = at;
  e.pathAnims = [...new Set(paths[at.path].keys.filter(k => !(k.wC & 1) && ((k.w8 >>> 10) & 1)).map(k => SPL.ANIM[k.w8 >>> 22]).filter(x => x > 0))]; }
const EXTRA_MODELS = { 0x124: [0x378], 0x8: [0x2D2], 0x2AD: [0x428], 0x299: [0x446], 0x38B: [0x541, 0x363] };   // (0x363: the honeycomb she drops)   // 0x38B: the final fight's fireball (a model, despite its asset name)   // (+ the Boss Boom Boxes the controller spawns)   // models of things an actor throws or spawns (Sir Slush: snowball)
for (const e of actors) for (const id of EXTRA_MODELS[e.id] || []) want.add(id);
for (const id of want) { const m = A.model(id); if (m) models[id] = m; }
const EXTRA = { 0x2AA: [0x289], 0x137: [0xFA, 0xFB, 0xDB, 0x288, 0x112, 0x113], 0x1CC: [0x15A, 0x15B], 0x30F: [0x22A, 0x229], 0x381: [0x23E], 0x2A2: [0x18D, 0x18E], 0x28A: [0x15C, 0x15D], 0x29F: [0x184, 0x185, 0x186], 0x133: [0xFA, 0xFB, 0xDB, 0x288, 0x112, 0x113], 0x380: [0x23A, 0x23B, 0x23C, 0x23D], 0x134: [0xF9, 0x10E, 0x10F, 0x110], 0x39: [0xA3, 0xA4, 0xA5, 0xA6], 0x3A: [0xA7, 0xA8], 0x1C6: [0x137], 0x2A4: [0x147, 0x148], 0x30D: [0x147, 0x148], 0x13B: [0x132, 0x189], 0x2AD: [0x146, 0x147, 0x148], 0x299: [0x16F, 0x170, 0x171, 0x172], 0x29C: [0x16F], 0x13A: [0xE1, 0xE0, 0x124], 0x27A: [0x12B, 0x12C], 0x27B: [0x12D, 0x12E, 0x12F], 0x27C: [0x12D, 0x12E, 0x12F], 0x27D: [0x12D, 0x12E, 0x12F], 0x27E: [0x12D, 0x12E, 0x12F], 0x27F: [0x12D, 0x12E, 0x12F], 0x280: [0x12D, 0x12E, 0x12F] };   // animations an actor plays outside its ActorInfo list (Grille Chompa: skeletal animation)
const props = [], sprites = {}; for (const e of actors) if (e.model && !models[e.model]) { const sp = A.sprite(e.model); if (sp) { sprites[e.model] = sp; e.sprite = e.model; } }   // actors drawn as a sprite (Mumbo tokens, ...)
for (const e of actors) { if (e.model && !models[e.model]) e.model = null; const a = e.anims[e.start] || e.anims[1]; e.anim = a && a[0] ? a[0] : null; e.animDur = a ? a[1] : 1;
  if (e.anim && !(e.anim in anims)) { const x = A.anim(e.anim); if (x) anims[e.anim] = x; else e.anim = null; }
  if (e.model) for (const id of e.anims.map(q => q[0]).concat(EXTRA[e.id] || [], e.pathAnims || [])) if (id && !(id in anims)) { const x = A.anim(id); if (x) anims[id] = x; } }   // every animation it can play (the simulated enemies switch between them)
for (const e of actors) if (!e.model && EXTRA_MODELS[e.id]) for (const id of EXTRA[e.id] || []) if (!(id in anims)) { const x = A.anim(id); if (x) anims[id] = x; }   // a controller without a model: its spawned actors' animations
for (const e of actors) if (!e.anim && EXTRA[e.id] && !EXTRA_MODELS[e.id]) { e.anim = EXTRA[e.id][0]; e.animDur = 2.5; }
// map actors: things the room's own code runs rather than the setup file (src/<level>/ma/*.c)
const special = []; if (map === 0x0B) { const C = require(path.join(ROOT, 'engine', 'actors', 'clanker.js')).Clanker; const m = A.model(C.MODEL); const meet = S.nodes.find(n => n.actor === 0x3B);
  if (m) { models[C.MODEL] = m; for (const id of C.ANIMS) { const x = A.anim(id); if (x) anims[id] = x; } special.push({ kind: 'clanker', model: C.MODEL, meet: meet ? meet.pos : null }); } }
if (map === 0x07 || map === 0x31) { const SK = require(path.join(ROOT, 'engine', 'actors', 'snacker.js')).SnackerCtl; const m = A.model(SK.MODEL);   // Snacker comes in the water (snackerctl.c)
  if (m) { models[SK.MODEL] = m; for (const id of SK.ANIMS) { const x = A.anim(id); if (x) anims[id] = x; } special.push({ kind: 'snacker', model: SK.MODEL }); } }
// setup props (prop.h, code_A5BC0.c): model props (propModelList_drawModel) and sprites -- notes, eggs, feathers, grass, flowers (propModelList_drawSprite)
for (const q of S.list || []) { if (q.kind === 'model') { if (!(q.model in models)) { const m = A.model(q.model); models[q.model] = m || null; } if (models[q.model]) props.push(q); }
  else { if (!(q.sprite in sprites)) sprites[q.sprite] = A.sprite(q.sprite); if (sprites[q.sprite]) props.push(q); } }
const EXTRA_SPRITES = { 0x38B: [0x6C7] };   // sprites of things an actor throws (the final fight's green blast); Banjo's egg (0x708) in every room
for (const id of [0x708].concat(...actors.map(e => EXTRA_SPRITES[e.id] || []))) if (!(id in sprites)) sprites[id] = A.sprite(id);
for (const k of Object.keys(models)) if (!models[k]) delete models[k]; for (const k of Object.keys(sprites)) if (!sprites[k]) delete sprites[k];
const od = path.join(ROOT, 'data', 'actors'); fs.mkdirSync(od, { recursive: true }); const h = map.toString(16).toUpperCase().padStart(2, '0');
// enemy territories (gccube.c func_803062D0): category-7 nodes of every cube, cubes in the game's array order (x fastest, then y, then z),
// each circle joins an earlier list of the same group it overlaps (func_803065E4), then overlapping lists of a group are merged and empty
// ones removed (__code7AF80_concatElementsAndRemoveEmpty). Circle = [x, y, z, radius, flag (NodeProp pad10_7: walls are tested inside it)].
const territories = (() => { const ns = S.nodes.map((n, i) => [n, i]).filter(([n]) => n.cat === 7 && n.cube).sort((a, b) => a[0].cube[2] - b[0].cube[2] || a[0].cube[1] - b[0].cube[1] || a[0].cube[0] - b[0].cube[0] || b[1] - a[1]).map(x => x[0]);   // in a cube, actors, paths, boundaries ... are stored from the end backwards (code_A5BC0.c __codeA5BC0_initPropPointerForCube)
  const L = []; const ov = (A, p, r) => A.c.some(c => (p[0] - c[0]) ** 2 + (p[2] - c[2]) ** 2 < (r + c[3]) ** 2);
  for (const n of ns) { const c = [n.pos[0], n.pos[1], n.pos[2], n.sel, n.p7]; const hit = L.find(A => A.g === n.actor && ov(A, c, c[3])); if (hit) hit.c.push(c); else L.push({ g: n.actor, c: [c] }); }
  for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const A = L[a], B = L[b]; if (A.g !== B.g || !A.c.length || !B.c.length) continue;
    if (A.c.some(x => B.c.some(y => (x[0] - y[0]) ** 2 + (x[2] - y[2]) ** 2 < (x[3] + y[3]) ** 2))) { A.c = A.c.concat(B.c); B.c = []; b = a; } }
  return L.filter(A => A.c.length); })();
// the room model's volumes (its BKModelUnk14List, e.g. where the water is: swimming enemies stay inside, mapModel.c func_80309D58). The room
// models are only in the US 1.0 ROM's asset table (see room_model.js): read from the NTSC ROM in config.json when there is one.
let mapHit = null; try { const MM = JSON.parse(fs.readFileSync(path.join(ROOT, 'research', 'actors', 'map_models.json'), 'utf8'))[map]; const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  for (const r of [RP, process.env.BK_US_ROM, c.NTSC && c.NTSC.rom, c.PAL && c.PAL.rom].filter(Boolean)) { if (!MM || !fs.existsSync(r)) continue; const m = BA.open(r).model(MM.opa); if (m) { mapHit = m.hit || null; break; } } } catch (e) { }
// Claude 2026-11-30: the actor kinds that blink (spawned with ACTOR_FLAG_UNKNOWN_8): what engine/bkview.js needs to know whether one is drawn
// (spawn flags, ActorInfo draw function and draw_distance, the model's local_norm / global_norm), and the room's cube grid (the setup file's)
const roomIds = new Set(actors.map(e => String(e.id)).concat([0x50, 0x47, 0x389, 0x38A, 0x3AA].map(String)));   // the room's own actor kinds (any), the kinds actors drop or throw (honeycombs: bundles; Gruntilda's fireballs and spells), and every kind that blinks
const drawInfo = {}; for (const [id, L] of Object.entries(TAB)) { const t = L[0]; if (!t || !(t.model > 0) || !(((t.flags || 0) & 0x100) || roomIds.has(id))) continue;
  const m = models[t.model] || A.model(t.model); if (m && m.vhdr) { drawInfo[id] = { flags: t.flags || 0, draw: t.draw, dd: t.drawDist || 0, ln: m.vhdr[9], gn: m.vhdr[11] }; continue; }
  const sp = sprites[t.model] || A.sprite(t.model); if (sp && sp.ww != null) drawInfo[id] = { flags: t.flags || 0, draw: t.draw, sprite: true, sw: sp.ww, sh: sp.wh }; }   // sprite actors (Mumbo tokens, ...): code_BD100.c func_80344138
// the meshes with an id (BKModelBin mesh list, header +0x24: s16 count, then s16 uid, s16 vertex count, the vertex indices): ids 200-299 are
// lights that flicker (code_C5440.c func_8034C6DC / code_C4F40.c: xform 0, code_C5F00.c func_8034CF90: one randf2 every update each)
function meshUids(b) { if (!b || b.length < 0x2C) return []; const o = b.readInt32BE(0x24); if (!o || o + 2 > b.length) return []; const n = b.readInt16BE(o); const out = []; let p = o + 2;
  for (let i = 0; i < n && p + 4 <= b.length; i++) { const uid = b.readInt16BE(p), vc = b.readInt16BE(p + 2); out.push(uid); p += 4 + 2 * vc; } return out; }
let meshFx = null; try { const MM = JSON.parse(fs.readFileSync(path.join(ROOT, 'research', 'actors', 'map_models.json'), 'utf8'))[map]; let c = {}; try { c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); } catch (e) { }
  for (const r of [RP, process.env.BK_US_ROM, c.NTSC && c.NTSC.rom, c.PAL && c.PAL.rom].filter(Boolean)) { if (!MM || !fs.existsSync(r)) continue; const X = BA.open(r); const bo = X.asset(MM.opa); if (!bo || bo.readUInt32BE(0) !== 0xB) continue;
    const bx = MM.xlu ? X.asset(MM.xlu) : null; meshFx = { opa: meshUids(bo), xlu: bx ? meshUids(bx) : [] }; break; } } catch (e) { }
for (const [id, m] of Object.entries(models)) { const u = meshUids(A.asset(+id)); if (u.length) m.meshUids = u; }   // actor models' meshes (code_C4F40.c func_8034BFF8)
const weatherNorm = (() => { const m = A.model(0x8A1); return m && m.vhdr ? m.vhdr[11] : null; })();   // the snowflake model (code_72060.c 2D_light): its global norm is the draw's view test radius
const cubeBounds = S.from && S.to ? { min: S.from, max: S.to } : null;
fs.writeFileSync(path.join(od, '0x' + h + '.json'), JSON.stringify({ map, actors, models, anims, special, territories, mapHit, props, sprites, paths, drawInfo, cubeBounds, meshFx, weatherNorm }));
console.log('room 0x' + h + ': ' + actors.length + ' actors (' + actors.filter(a => a.model).length + ' with a model), ' + Object.keys(models).length + ' models, ' + Object.keys(anims).length + ' animations, ' + props.length + ' props (' + Object.keys(sprites).length + ' sprites) -> data/actors/0x' + h + '.json');
const c = {}; for (const a of actors) c[a.name] = (c[a.name] || 0) + 1; console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => v + ' ' + k).join(', '));
console.log(paths.length + ' paths; on a path: ' + (actors.filter(a => a.path).map(a => a.name).join(', ') || 'none'));
