// framefeat.js -- Claude 2026-11-20: pixel counts of every console frame copy of a lag-map run (sc64_pal_lagmap2.py), next to its measured drawing time.
//   node lag/framefeat.js <TAG> [more tags]   -> sc64-pal-lagmap\<TAG>_feat.json   (input of lag/fit2.py)
'use strict';
const fs = require('fs'), path = require('path'); const F = require(path.join(__dirname, 'framedl.js')); const FT = require(path.join(__dirname, 'frametime.js'));
const D = process.env.BK_LAGMAP || path.join(__dirname, '..', '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap');
for (const tag of process.argv.slice(2)) { const Ls = fs.readFileSync(path.join(D, tag + '.csv'), 'utf8').trim().split(/\r?\n/), Hd = Ls[0].split(','); const out = []; let bad = 0;
  for (const l of Ls.slice(1)) { const c = l.split(','), r = {}; Hd.forEach((h, i) => r[h] = c[i]); const fn = path.join(D, tag, r.frame_file); if (!r.frame_file || !fs.existsSync(fn)) { bad++; continue; }
    let fr = null; try { fr = F.run(F.load(fn)); } catch (e) { fr = null; } if (!fr) { bad++; continue; }
    out.push({ tag, map: r.map, view: r.view + (/-\d+-\w+-(\w+)\.ramz$/.test(r.frame_file) ? ':' + RegExp.$1 : ''), fp: +r.fp, draw: +r.draw_med, draw_p10: +r.draw_p10, draw_p90: +r.draw_p90, cpu: +r.cpu_med, lag: +r.lag, frames: +r.frames, rdp0: +r.rdp0, steady: +r.steady, f: F.features(fr), c: Object.assign(FT.columns(F.features(fr)), { 'third person': +r.fp ? 0 : 1 }) }); }
  fs.writeFileSync(path.join(D, tag + '_feat.json'), JSON.stringify(out)); console.log(tag + ': ' + out.length + ' frames' + (bad ? ', ' + bad + ' without a usable frame copy' : '')); }
