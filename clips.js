// clips.js -- Claude 2026-11-20: the clip data of one room, cut down for the Clips panel.   node clips.js <room id> [PAL|NTSC]
// Writes data\clips-0xNN[-ntsc].json: what was searched (the site's own text), totals, note doors, the hold / clip spots and the punch-cancel spots.
'use strict';
const fs = require('fs'), path = require('path'); const R = require(path.join(__dirname, 'engine', 'room.js'));
(async () => { const map = parseInt(process.argv[2]); const ver = process.argv[3] || 'PAL'; const h = map.toString(16).toUpperCase().padStart(2, '0'); const r = R.loadRoom(await R.roomFile(map, ver));
  const tot = {}; for (const k of Object.keys(r)) if (/_total$/.test(k)) tot[k.replace(/_total$/, '')] = r[k]; for (const k of ['holds', 'pcancel', 'hit5', 'holdsA', 'slopeclips', 'lowercracks', 'roofcracks']) if (r[k] && r[k].length !== undefined && tot[k] === undefined) tot[k] = r[k].length;
  const holds = []; if (r.holds) for (let i = 0; i < r.holds.length && holds.length < 4000; i++) { const x = r.holds[i]; holds.push({ x: x.x, y: x.y, z: x.z, seam: x.seam, door: x.door, held: x.held, clip: x.clip_y != null, clipLag: x.clip_lag, side: x.side, nearDoor: x.near_door }); }
  const pc = []; if (r.pcancel) for (let i = 0; i < r.pcancel.length && pc.length < 4000; i++) { const x = r.pcancel[i]; pc.push([x[0], x[1], x[2], x[3]]); }
  const out = { map, version: ver, name: r.name, about: r.about || '', notes: { pcancel: r.pcancel_note || '', lower: r.lower_note || '' }, totals: tot, doors: r.doors || [], holds, pcancel: pc };
  const f = path.join(R.DATA, `clips-0x${h}${ver === 'NTSC' ? '-ntsc' : ''}.json`); fs.writeFileSync(f, JSON.stringify(out)); console.log('wrote ' + f + ': ' + holds.length + ' hold spots, ' + pc.length + ' punch-cancel spots'); })().catch(e => { console.log('failed: ' + e.message); process.exit(1); });
