// clips.js -- Claude 2026-11-20: the clip data of one room, cut down for the Clips panel.   node clips.js <room id> [PAL|NTSC]
// Writes data\clips-0xNN[-ntsc].json: what was searched (the site's own text), totals, note doors, the hold / clip spots and the punch-cancel spots.
'use strict';
const fs = require('fs'), path = require('path'); const R = require(path.join(__dirname, 'engine', 'room.js'));
(async () => { const map = parseInt(process.argv[2]); const ver = process.argv[3] || 'PAL'; const h = map.toString(16).toUpperCase().padStart(2, '0'); const r = R.loadRoom(await R.roomFile(map, ver));
  const tot = {}; for (const k of Object.keys(r)) if (/_total$/.test(k)) tot[k.replace(/_total$/, '')] = r[k]; for (const k of ['holds', 'pcancel', 'hit5', 'holdsA', 'slopeclips', 'lowercracks', 'roofcracks']) if (r[k] && r[k].length !== undefined && tot[k] === undefined) tot[k] = r[k].length;
  const holds = []; if (r.holds) for (let i = 0; i < r.holds.length && holds.length < 4000; i++) { const x = r.holds[i]; holds.push({ x: x.x, y: x.y, z: x.z, seam: x.seam, door: x.door, held: x.held, clip: x.clip_y != null, clipLag: x.clip_lag, side: x.side, nearDoor: x.near_door }); }
  // most rooms have no 'holds' list: their spots are in the census table holdsA (every crack Banjo can be held in; column clip = 0 or how he goes through). Clipping ones first, evenly thinned to 12000, plus up to 3000 that only hold (Claude 2026-12-01)
  let fromA = false; if (!holds.length && r.holdsA && r.holdsA.n) { const A = r.holdsA, ci = Object.keys(A.cols); const ix = k => ci.indexOf(k); const iC = ix('clip'), iX = ix('x'), iY = ix('y'), iZ = ix('z'), iS = ix('seam'), iH = ix('held');
    const cl = [], ho = []; for (let i = 0; i < A.n; i++) { const row = A.row(i); (row[iC] && row[iC] !== '0' ? cl : ho).push(i); } fromA = true; tot.holdsA_clip = cl.length;
    const pick = (L, k) => { if (L.length <= k) return L; const o = []; for (let j = 0; j < k; j++) o.push(L[Math.floor(j * L.length / k)]); return o; };
    for (const i of pick(cl, 12000)) { const row = A.row(i); holds.push({ x: row[iX], y: row[iY], z: row[iZ], seam: row[iS], held: row[iH], clip: true, how: String(row[iC]) }); }
    for (const i of pick(ho, 3000)) { const row = A.row(i); holds.push({ x: row[iX], y: row[iY], z: row[iZ], seam: row[iS], held: row[iH], clip: false }); } }
  const pc = []; if (r.pcancel) for (let i = 0; i < r.pcancel.length && pc.length < 4000; i++) { const x = r.pcancel[i]; pc.push([x[0], x[1], x[2], x[3]]); }
  const out = { v: 2, fromA, map, version: ver, name: r.name, about: r.about || '', notes: { pcancel: r.pcancel_note || '', lower: r.lower_note || '' }, totals: tot, doors: r.doors || [], holds, pcancel: pc };
  const f = path.join(R.DATA, `clips-0x${h}${ver === 'NTSC' ? '-ntsc' : ''}.json`); fs.writeFileSync(f, JSON.stringify(out)); console.log('wrote ' + f + ': ' + holds.length + ' hold spots, ' + pc.length + ' punch-cancel spots'); })().catch(e => { console.log('failed: ' + e.message); process.exit(1); });
