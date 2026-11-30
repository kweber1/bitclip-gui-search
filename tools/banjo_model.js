// banjo_model.js -- Claude 2026-11-30: Banjo's real model, textures, skeleton and animations, read from YOUR Banjo-Kazooie ROM, for the
// page's 3D viewer. Nothing from the game is shipped with this repository; this writes data/banjo/banjo.json on your computer.
//   node tools/banjo_model.js [ROM .z64/.n64/.v64]        (default: the PAL or NTSC ROM in config.json)
// Model ASSET_34E_MODEL_BANJOKAZOOIE_HIGH_POLY and the BS animations; reading is in tools/bkasset.js.
'use strict';
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..'); const BA = require('./bkasset.js');
const RP = process.argv[2] || BA.romPath(ROOT); if (!RP || !fs.existsSync(RP)) { console.log('No ROM: give the path of your Banjo-Kazooie ROM, or set it in config.json (python bksetup.py).'); process.exit(1); }
const A = BA.open(RP); const m = A.model(0x34E); if (!m) { console.log('asset 0x34E is not a model: is this a Banjo-Kazooie ROM?'); process.exit(1); }
const ANIMS = [0x1, 0x2, 0x3, 0x5, 0x7, 0x8, 0xC, 0xE, 0x15, 0x16, 0x17, 0x18, 0x1A, 0x1C, 0x1D, 0x26, 0x27, 0x38, 0x39, 0x3C, 0x3F, 0x44, 0x4B, 0x4C, 0x4F, 0x57, 0x58, 0x59, 0x5A, 0x61, 0x68, 0x6F, 0x70, 0x71, 0xB0, 0xA, 0xB1, 0x10C];
const anims = {}; for (const id of ANIMS) { const a = A.anim(id); if (a) anims[id] = a; }
const out = Object.assign({ source: 'your ROM, asset 0x34E' }, m, { anims });
const od = path.join(ROOT, 'data', 'banjo'); fs.mkdirSync(od, { recursive: true }); fs.writeFileSync(path.join(od, 'banjo.json'), JSON.stringify(out));
console.log('Banjo: ' + m.verts.length + ' vertices, ' + m.tris + ' triangles (the model says ' + m.headerTris + '), ' + m.textures.length + ' textures, ' + m.skel.bones.length + ' bones, ' + Object.keys(anims).length + ' animations -> data/banjo/banjo.json');
