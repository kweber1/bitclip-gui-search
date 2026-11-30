// room_actors.js -- Claude 2026-11-30: the actors a room spawns (its setup file in YOUR ROM), with their real models and animations, for
// the page's 3D viewer.   node tools/room_actors.js <map, e.g. 0x02> [ROM]   ->   data/actors/0xNN.json (not in the repository)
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
for (const id of want) { const m = A.model(id); if (m) models[id] = m; }
const EXTRA = { 0x1CC: [0x15A, 0x15B] };   // animations an actor plays outside its ActorInfo list (Grille Chompa: skeletal animation)
for (const e of actors) { if (e.model && !models[e.model]) e.model = null; const a = e.anims[e.start] || e.anims[1]; e.anim = a && a[0] ? a[0] : null; e.animDur = a ? a[1] : 1;
  if (e.anim && !(e.anim in anims)) { const x = A.anim(e.anim); if (x) anims[e.anim] = x; else e.anim = null; }
  if (e.model) for (const id of e.anims.map(q => q[0]).concat(EXTRA[e.id] || [])) if (id && !(id in anims)) { const x = A.anim(id); if (x) anims[id] = x; } }   // every animation it can play (the simulated enemies switch between them)
for (const e of actors) if (!e.anim && EXTRA[e.id]) { e.anim = EXTRA[e.id][0]; e.animDur = 2.5; }
// map actors: things the room's own code runs rather than the setup file (src/<level>/ma/*.c)
const special = []; if (map === 0x0B) { const C = require(path.join(ROOT, 'engine', 'actors', 'clanker.js')).Clanker; const m = A.model(C.MODEL); const meet = S.nodes.find(n => n.actor === 0x3B);
  if (m) { models[C.MODEL] = m; for (const id of C.ANIMS) { const x = A.anim(id); if (x) anims[id] = x; } special.push({ kind: 'clanker', model: C.MODEL, meet: meet ? meet.pos : null }); } }
const od = path.join(ROOT, 'data', 'actors'); fs.mkdirSync(od, { recursive: true }); const h = map.toString(16).toUpperCase().padStart(2, '0');
fs.writeFileSync(path.join(od, '0x' + h + '.json'), JSON.stringify({ map, actors, models, anims, special }));
console.log('room 0x' + h + ': ' + actors.length + ' actors (' + actors.filter(a => a.model).length + ' with a model), ' + Object.keys(models).length + ' models, ' + Object.keys(anims).length + ' animations -> data/actors/0x' + h + '.json');
const c = {}; for (const a of actors) c[a.name] = (c[a.name] || 0) + 1; console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => v + ' ' + k).join(', '));
