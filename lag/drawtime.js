// drawtime.js -- Claude 2026-11-20: how long the real PAL N64 needs to draw a view (ms). 40 ms or more = a lag frame.
//   node lag/drawtime.js <savestate> [rom]          the savestate's own camera
//   const { predict } = require('./lag/drawtime.js'); predict(scene, { pos, pitch, yaw }, player | null) -> { ms, parts, lag }
// The scene (room model, objects with a model, sky, Banjo) is read from the savestate's memory by dlscene.js, drawn as the game draws it
// (geo layout + display lists) and counted in screens of pixels per kind; coef.json holds the measured cost of each kind.
'use strict';
const fs = require('fs'), path = require('path'); const DL = require(path.join(__dirname, 'dlscene.js')); const COEF = JSON.parse(fs.readFileSync(path.join(__dirname, 'coef.json'), 'utf8'));
function features(res) { const f = { solid: 0, seethrough: 0, sky: 0, tris: 0, texels: (res._stat ? res._stat.texels : 0) / 1e5 }; const scr = DL.W * DL.H;
  // solid and sky: screens of pixels the RDP goes over; see-through: screens of pixels that pass the depth test (they are read back and blended)
  for (const k of Object.keys(res)) { if (k[0] === '_') continue; const [src, rm] = k.split(':'); const r = res[k];
    if (src === 'sky') f.sky += r.ras / scr; else if (rm === 'rm0' || rm === 'rm2') f.solid += r.ras / scr; else f.seethrough += r.wr / scr; f.tris += r.n / 1000; }
  return f; }
function predict(scene, cam, player) { const pit = cam.pitch > 180 ? cam.pitch - 360 : cam.pitch; const res = DL.evalView(scene, cam.pos, pit, cam.yaw, player); if (!res) return null; const f = features(res);
  const parts = { fixed: COEF.base + (player ? COEF.third_person : 0), solid: COEF.solid * f.solid, seethrough: COEF.seethrough * f.seethrough, sky: COEF.sky * f.sky, triangles: COEF.tris_per_1000 * f.tris, textures: COEF.texels_per_100k * f.texels };
  const ms = Object.values(parts).reduce((a, b) => a + b, 0); return { ms, parts, screens: f, lag: ms >= 40 }; }
module.exports = { predict, features, COEF };
if (require.main === module) { const [st, rom] = process.argv.slice(2); if (!st) { console.log('node lag/drawtime.js <savestate> [rom]'); process.exit(1); }
  const R = require(path.join(__dirname, '..', 'bkstate.js')).read(st, rom); const ram = R.ram, f = (a) => ram.readFloatBE(a);   /* PAL only for now */
  const cam = { pos: [f(0x280CD0), f(0x280CD4), f(0x280CD8)], pitch: f(0x280CE0), yaw: f(0x280CE4) }; const fp = ram[0x37CBB7]; const S = DL.sceneFromRam(ram, 'savestate');
  const p = predict(S, cam, fp ? null : { pos: R.pos, yaw: R.yaw });
  console.log('camera at ' + cam.pos.map(v => v.toFixed(1)).join(', ') + ' pitch ' + cam.pitch.toFixed(1) + ' yaw ' + cam.yaw.toFixed(1) + (fp ? ' (first person)' : ''));
  console.log('screens of pixels: solid ' + p.screens.solid.toFixed(2) + ', see-through ' + p.screens.seethrough.toFixed(2) + ', sky ' + p.screens.sky.toFixed(2) + ' | triangles on screen ' + Math.round(p.screens.tris * 1000) + ' | texels loaded ' + Math.round(p.screens.texels * 1e5));
  console.log('drawing time on a PAL N64: about ' + p.ms.toFixed(1) + ' ms (' + Object.entries(p.parts).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ') + ')');
  console.log('not counted: snow and other particles, animated characters in their real pose, the underwater view (see lag/README.md)');
  console.log(p.ms >= 40 ? 'LAG: every frame of this view takes 3 VI' : p.ms >= 36 ? 'close to lag (40 ms): within the model\'s error' : 'no lag from drawing (' + (40 - p.ms).toFixed(1) + ' ms to spare)'); }
