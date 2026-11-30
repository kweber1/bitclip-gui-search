// room_model.js -- Claude 2026-11-30: a room's real look (its opaque and see-through map models, with every texture) from YOUR ROM,
// for the page's 3D viewer.   node tools/room_model.js <map, e.g. 0x93> [ROM]   ->   data/roommodel/0xNN.json (not in the repository)
// Map -> models: research/actors/map_models.json (from the decompilation's core2/mapModel.c by make_mapmodels.py).
'use strict';
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..'); const BA = require('./bkasset.js');
const map = parseInt(process.argv[2]);
// the room models are in the NTSC (US 1.0) ROM's asset table; the PAL ROM keeps them elsewhere. The look is the same in both versions,
// so the NTSC ROM from config.json is used when there is one.
function roms() { if (process.argv[3]) return [process.argv[3]]; try { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); return [c.NTSC && c.NTSC.rom, c.PAL && c.PAL.rom].filter(Boolean); } catch (e) { return []; } }
const RP = roms().find(r => fs.existsSync(r));
if (!(map >= 0) || !RP || !fs.existsSync(RP)) { console.log('usage: node tools/room_model.js <map> [ROM]   (ROM default: config.json)'); process.exit(1); }
const MM = JSON.parse(fs.readFileSync(path.join(ROOT, 'research', 'actors', 'map_models.json'), 'utf8'))[map];
if (!MM) { console.log('room 0x' + map.toString(16) + ' has no map model'); process.exit(1); }
let A = null, opa = null, xlu = null; for (const r of roms()) { if (!fs.existsSync(r)) continue; A = BA.open(r); opa = A.model(MM.opa); if (opa) { xlu = MM.xlu ? A.model(MM.xlu) : null; break; } }
if (!opa) { console.log('The room models are read from a US 1.0 (NTSC) ROM: add it with python bksetup.py (the PAL ROM keeps them somewhere this tool does not read yet).'); process.exit(1); }
const od = path.join(ROOT, 'data', 'roommodel'); fs.mkdirSync(od, { recursive: true }); const h = map.toString(16).toUpperCase().padStart(2, '0');
fs.writeFileSync(path.join(od, '0x' + h + '.json'), JSON.stringify({ map, name: MM.name, scale: MM.scale, opa, xlu }));
console.log('room 0x' + h + ': ' + opa.verts.length + ' + ' + (xlu ? xlu.verts.length : 0) + ' vertices, ' + opa.tris + ' + ' + (xlu ? xlu.tris : 0) + ' triangles (headers ' + opa.headerTris + ' + ' + (xlu ? xlu.headerTris : 0) + '), ' + (opa.textures.length + (xlu ? xlu.textures.length : 0)) + ' textures');
