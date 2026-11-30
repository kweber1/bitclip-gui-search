// gridfloor.js -- Claude 2026-11-27: main-floor grid of the 810 room (map 0x93) for the console lag survey: points where the floor under
// (x, 300, z) is near height 0, away from the cauldron; prints "x z floorY".   node gridfloor.js [step] > grid.txt
'use strict';
const S = require('./sim810.js'); const BM = S.BM; const w = S.mkWorld(); const step = +(process.argv[2] || 40); const out = [];
for (let x = -900; x <= 700; x += step) for (let z = -700; z <= 900; z += step) {
  let fy = null; try { const p = new BM.Player(w, { map: 0x93, pos: [x, 40, z], yaw: 0, version: 'NTSC', cam: 0 }); fy = p.floorY(); } catch (e) { fy = null; }
  if (fy === null || fy === undefined || !isFinite(fy)) continue;
  if (Math.abs(fy) > 12) continue; if (Math.hypot(x + 387, z - 406) < 190) continue;
  out.push(x + ' ' + z + ' ' + fy.toFixed(2)); }
console.log(out.join('\n'));
