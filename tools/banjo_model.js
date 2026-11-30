// banjo_model.js -- Claude 2026-11-30: Banjo's real model, textures, skeleton and animations, read from YOUR Banjo-Kazooie ROM, for the
// page's 3D viewer. Nothing from the game is shipped with this repository; this writes data/banjo/banjo.json on your computer.
//   node tools/banjo_model.js [ROM .z64/.n64/.v64]        (default: the PAL or NTSC ROM in config.json)
// Model ASSET_34E_MODEL_BANJOKAZOOIE_HIGH_POLY and every animation engine/bkmove*.js plays (his model points for enemies, engine/actors/banjopose.js); reading is in tools/bkasset.js.
'use strict';
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..'); const BA = require('./bkasset.js');
const RP = process.argv[2] || BA.romPath(ROOT); if (!RP || !fs.existsSync(RP)) { console.log('No ROM: give the path of your Banjo-Kazooie ROM, or set it in config.json (python bksetup.py).'); process.exit(1); }
const A = BA.open(RP); const m = A.model(0x34E); if (!m) { console.log('asset 0x34E is not a model: is this a Banjo-Kazooie ROM?'); process.exit(1); }
const ANIMS = [0x1, 0x2, 0x3, 0x5, 0x7, 0x8, 0x9, 0xA, 0xB, 0xC, 0xE, 0xF, 0x11, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x1B, 0x1C, 0x1D, 0x22, 0x23, 0x26, 0x27, 0x2E, 0x38, 0x39, 0x3C, 0x3D, 0x3E, 0x3F, 0x40, 0x41, 0x42, 0x43, 0x44, 0x45, 0x47, 0x48, 0x49, 0x4B, 0x4C, 0x4D, 0x4F, 0x57, 0x58, 0x59, 0x5A, 0x5E, 0x5F, 0x61, 0x68, 0x69, 0x6F, 0x95, 0xF6, 0x70, 0x71, 0x72, 0x73, 0xA0, 0xB0, 0xB1, 0xB2, 0xCC, 0xD2, 0xD3, 0xE0, 0xE1, 0x10C, 0x10D, 0x11B, 0x11F, 0x120, 0x122, 0x123, 0x149, 0x14A, 0x167, 0x19C, 0x19E, 0x1A0, 0x1A9, 0x1DC, 0x1DD, 0x1DE, 0x1DF, 0x228, 0x282, 0x116, 0x11C, 0x11D, 0x11E, 0x121, 0x188, 0x19D, 0x19F, 0x236, 0x28, 0x29, 0x2A, 0x2B, 0x60, 0x66, 0x77, 0xA1, 0xB9];
const anims = {}; for (const id of ANIMS) { const a = A.anim(id); if (a) anims[id] = a; }
const out = Object.assign({ source: 'your ROM, asset 0x34E' }, m, { anims });
const od = path.join(ROOT, 'data', 'banjo'); fs.mkdirSync(od, { recursive: true }); fs.writeFileSync(path.join(od, 'banjo.json'), JSON.stringify(out));
console.log('Banjo: ' + m.verts.length + ' vertices, ' + m.tris + ' triangles (the model says ' + m.headerTris + '), ' + m.textures.length + ' textures, ' + m.skel.bones.length + ' bones, ' + Object.keys(anims).length + ' animations -> data/banjo/banjo.json');
