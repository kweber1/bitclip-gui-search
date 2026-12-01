// roommap.js -- a top-down picture of one room for the page's map: floors, walls' outline, water, doors and the clip spots.
//   node roommap.js <room id> [PAL|NTSC]      -> data/mapview-0xNN[-ntsc].json   (the room file is fetched once if it is not there)
// floors: [x1,z1,x2,z2,x3,z3,y] per triangle whose normal points up (y >= 0.5); water the same for triangles flagged as water.
'use strict';
const fs = require('fs'), path = require('path'); const E = path.join(__dirname, 'engine'); global.self = global;
const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const RM = require(path.join(E, 'room.js'));
(async () => { const map = parseInt(process.argv[2]); const ver = process.argv[3] === 'NTSC' ? 'NTSC' : 'PAL'; const h = map.toString(16).toUpperCase().padStart(2, '0');
  const r = RM.loadRoom(await RM.roomFile(map, ver)); const floors = [], water = []; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const add = (model, out, onlyUp) => { if (!model) return; const V = model.vertices, T = (model.collision || {}).triangles || [];
    for (const t of T) { const a = V[t[0]], b = V[t[1]], c = V[t[2]]; if (!a || !b || !c) continue; const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; ny /= L; if (onlyUp && Math.abs(ny) < 0.5) continue;
      out.push([a[0], a[2], b[0], b[2], c[0], c[2], Math.round((a[1] + b[1] + c[1]) / 3)]); for (const p of [a, b, c]) for (let i = 0; i < 3; i++) { if (p[i] < mn[i]) mn[i] = p[i]; if (p[i] > mx[i]) mx[i] = p[i]; } } };
  const tris = [], wtris = []; const add3 = (model, out) => { if (!model) return; const V = model.vertices, T = (model.collision || {}).triangles || []; for (const t of T) { const a = V[t[0]], b = V[t[1]], c = V[t[2]]; if (a && b && c) out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); } };   /* every collision triangle, for the 3D viewer */
  add(r.opa, floors, true); add(r.xlu, water, true);
  if (!floors.length && ver === 'NTSC') { const rp = RM.loadRoom(await RM.roomFile(map, 'PAL')); add(rp.opa, floors, true); add(rp.xlu, water, true); if (!(r.props || []).length) r.props = rp.props; if (!(r.doors || []).length) r.doors = rp.doors; }   /* the NTSC files carry the clip lists without the room model: the floors are the same, so they are drawn from the PAL file */
  const props = (r.props || []).filter(p => p.position).map(p => ({ name: String(p.name || '').replace(/^ASSET_\w+?_MODEL_|^ACTOR_\w+?_/, '').replace(/_/g, ' ').toLowerCase(), x: p.position[0], y: p.position[1], z: p.position[2] })).slice(0, 400);
  const holds = (r.holds || []).slice(0, 6000).map(x => [x.x, x.z, x.clip ? 1 : 0, x.y]);
  add3(r.opa, tris); add3(r.xlu, wtris); if (!tris.length && ver === 'NTSC') { const rp = RM.loadRoom(await RM.roomFile(map, 'PAL')); add3(rp.opa, tris); add3(rp.xlu, wtris); }
  // static objects with collision (CCW's leaves, platforms, doors in their fresh-save pose): their triangles in room space, so the viewer draws them and a click can land on them (Claude 2026-12-01)
  let nprop = 0; for (const a of r.props || []) { const cm = a.collision; if (!cm || !cm.vertices || !cm.collision || !a.position) continue; let M; try { M = BK.load_props([a])[0]; } catch (e) { continue; } if (!M) continue;
    const V = cm.vertices.map(v => M.M.apply(v)); for (const t of cm.collision.triangles || []) { const a0 = V[t[0]], b0 = V[t[1]], c0 = V[t[2]]; if (a0 && b0 && c0) { tris.push(a0[0], a0[1], a0[2], b0[0], b0[1], b0[2], c0[0], c0[1], c0[2]); nprop++; } } }
  const pc = (r.pcancel || []).slice(0, 6000).map(x => [x[0], x[1], x[2]]);
  const out = { v: 2, propTris: nprop, map, version: ver, name: r.name, min: mn, max: mx, floors, water, props, doors: r.doors || [], holds, tris, wtris, pcancel: pc };
  const f = path.join(__dirname, 'data', 'mapview-0x' + h + (ver === 'NTSC' ? '-ntsc' : '') + '.json'); fs.writeFileSync(f, JSON.stringify(out)); console.log('map view: ' + f + ' (' + floors.length + ' floor triangles, ' + holds.length + ' hold / clip spots)'); })().catch(e => { console.log('failed: ' + e.message); process.exit(1); });
