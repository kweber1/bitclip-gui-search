// states810.js -- Claude 2026-12-01: which savestates stand in a given room? Reads each with bkstate.js (needs the ROM of that version).
//   node states810.js <rom> <map, e.g. 147> < list of paths (JSON array on stdin)  ->  one JSON line: [{path, version, map, pos, yaw, camYaw}]
'use strict';
const path = require('path'); const ST = require(path.join(__dirname, '..', 'bkstate.js'));
const rom = process.argv[2], want = +process.argv[3]; let buf = '';
process.stdin.on('data', d => buf += d); process.stdin.on('end', () => { const out = [];
  for (const f of JSON.parse(buf || '[]')) { try { const r = ST.read(f, rom); if (want && r.map !== want) continue; out.push({ path: f, version: r.version, map: r.map, pos: r.pos, yaw: r.yaw, camYaw: r.camYaw }); } catch (e) { /* not a state of this ROM's version, or unreadable */ } }
  console.log(JSON.stringify(out)); });
