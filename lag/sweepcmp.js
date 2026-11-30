// node sweepcmp.js <tag> <mapHex> [thirdPersonCam "x,y,z,pitch,yaw"]
const fs = require('fs'), path = require('path'); const L = process.env.HOME + '/mnt/banjo/bkuni/lag'; const DL = require(path.join(L, 'dlscene.js')), DT = require(path.join(L, 'drawtime.js'));
const D = process.env.HOME + '/mnt/banjo/mods/sc64-crack-brute/sc64-pal-lagmap/'; const [tag, mapHex, tp] = process.argv.slice(2);
const rd = (f) => { const Ls = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/), H = Ls[0].split(','); return Ls.slice(1).map(l => { const c = l.split(','), o = {}; H.forEach((h, i) => o[h] = c[i]); return o; }); };
const U = rd(D + tag + '_upd.csv'), F = rd(D + tag + '_frames.csv'); const S = DL.scene(mapHex); const tpc = tp ? tp.split(',').map(Number) : null;
const pred = new Map(); let fpN = 0; for (const u of U) { if (u.timer === '') continue; const fp = u.state === '98'; let p; if (fp && ++fpN <= 15) continue;   /* the first updates of first person: the camera is still moving in */
  if (fp) p = DT.predict(S, { pos: [+u.x, +u.y + 100, +u.z], pitch: 0, yaw: +u.watch_a_float }, null); else if (tpc) p = DT.predict(S, { pos: tpc.slice(0, 3), pitch: tpc[3], yaw: tpc[4] }, { pos: [+u.x, +u.y, +u.z], yaw: 0 }); else continue;
  pred.set(+u.timer, { ms: p.ms, yaw: +u.watch_a_float, fp }); }
const meas = new Map(F.map(f => [+f.timer, f]));
let best = null; for (let sh = -3; sh <= 3; sh++) { let n = 0, se = 0, sa = 0; for (const [t, p] of pred) { const f = meas.get(t + sh); if (!f) continue; const e = +f.draw_ms - p.ms; n++; se += e * e; sa += Math.abs(e); } if (n && (!best || se / n < best.mse)) best = { sh, mse: se / n, mae: sa / n, n }; }
console.log(tag, 'scene', S.src, '| best shift', best.sh, 'frames | updates compared', best.n, '| rms', Math.sqrt(best.mse).toFixed(2), 'ms, mean abs', best.mae.toFixed(2), 'ms');
let over = 0, overHit = 0, lagF = 0; const rows = []; for (const [t, p] of pred) { const f = meas.get(t + best.sh); if (!f) continue; rows.push([t, p.yaw, p.ms, +f.draw_ms, +f.dt, +f.cpu_ms]); }
const mx = rows.reduce((a, r) => Math.max(a, r[3]), 0), mp = rows.reduce((a, r) => Math.max(a, r[2]), 0); console.log('measured max', mx.toFixed(1), 'predicted max', mp.toFixed(1), '| lag frames', rows.filter(r => r[4] >= 3).length, '| predicted >= 40:', rows.filter(r => r[2] >= 40).length, 'measured >= 40:', rows.filter(r => r[3] >= 40).length);
for (let i = 0; i < rows.length; i += Math.max(1, Math.floor(rows.length / 30))) { const r = rows[i]; console.log('  yaw', r[1].toFixed(0).padStart(4), 'predicted', r[2].toFixed(1).padStart(5), 'measured', r[3].toFixed(1).padStart(5), 'dt', r[4]); }
if (process.env.OUTCSV) fs.writeFileSync(process.env.OUTCSV, 'timer,yaw,pred,meas,dt,cpu\n' + rows.map(r => r.join(',')).join('\n'));
