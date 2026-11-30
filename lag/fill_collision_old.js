// Claude 2026-11-20: screen coverage of a room's collision triangles from a camera pose (a stand-in for what the RDP has to fill).
const path = require('path'), fs = require('fs'); const B = process.env.HOME + '/mnt/banjo/bkuni'; const E = path.join(B, 'engine');
global.self = global; const BK = require(path.join(E, 'bkcol.js')); global.BK = BK;
const W = 292, H = 216, FOVY = 40, ASPECT = 1.35185182, NEAR = 30;
const rooms = {};
function room(mapHex) { if (rooms[mapHex]) return rooms[mapHex]; const r = require(path.join(E, 'room.js')).loadRoom(path.join(B, 'data', 'map0x' + mapHex + '.gz.wasm'));
  const out = []; for (const [nm, d] of [['opa', r.opa], ['xlu', r.xlu]]) { if (!d) continue; const cl = BK.load_model(d, nm); for (const t of cl.tris) out.push({ v: t.v, two: !!(t.flags & 0x10000), xlu: nm === 'xlu', flags: t.flags }); }
  return rooms[mapHex] = out; }
function clip(poly, f) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push(a.map((v, k) => v + t * (b[k] - a[k]))); } } return out; }
function cover(mapHex, cam, pitch, yaw, far = 1e9) { const T = room(mapHex); const p = pitch * Math.PI / 180, y = yaw * Math.PI / 180;
  const fwd = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], right = [Math.cos(y), 0, -Math.sin(y)];
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]].map(v => -v);
  const ty = Math.tan(FOVY * Math.PI / 360), tx = ty * ASPECT; const res = { opaF: 0, opaB: 0, xluF: 0, xluB: 0, nF: 0, nB: 0, nAll: T.length, span: 0 };
  for (const t of T) { let poly = t.v.map(v => { const d = [v[0] - cam[0], v[1] - cam[1], v[2] - cam[2]]; return [d[0] * right[0] + d[1] * right[1] + d[2] * right[2], d[0] * up[0] + d[1] * up[1] + d[2] * up[2], d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]]; });
    // facing: the triangle's normal (a->b x a->c) against the view
    const a = poly[0], b = poly[1], c = poly[2]; const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const front = (n[0] * a[0] + n[1] * a[1] + n[2] * a[2]) < 0;
    poly = clip(poly, q => q[2] - NEAR); if (poly.length < 3) continue; poly = clip(poly, q => far - q[2]); if (poly.length < 3) continue;
    poly = clip(poly, q => q[2] * tx - q[0]); poly = clip(poly, q => q[2] * tx + q[0]); poly = clip(poly, q => q[2] * ty - q[1]); poly = clip(poly, q => q[2] * ty + q[1]); if (poly.length < 3) continue;
    const s = poly.map(q => [(q[0] / (q[2] * tx) * 0.5 + 0.5) * W, (0.5 - q[1] / (q[2] * ty) * 0.5) * H]); let ar = 0, ymin = 1e9, ymax = -1e9; for (let i = 0; i < s.length; i++) { const u = s[i], v = s[(i + 1) % s.length]; ar += u[0] * v[1] - v[0] * u[1]; if (u[1] < ymin) ymin = u[1]; if (u[1] > ymax) ymax = u[1]; }
    ar = Math.abs(ar) / 2; const k = (t.xlu ? 'xlu' : 'opa') + ((front || t.two) ? 'F' : 'B'); res[k] += ar; if (front || t.two) { res.nF++; res.span += ymax - ymin; } else res.nB++; }
  return res; }
module.exports = { cover, room, W, H };
if (require.main === module) { const f = process.argv[2]; const L = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/); const Hd = L[0].split(','); const rows = L.slice(1).map(l => { const c = l.split(','), o = {}; Hd.forEach((h, i) => o[h] = c[i]); return o; });
  for (const r of rows) { const pit = +r.cam_pitch > 180 ? +r.cam_pitch - 360 : +r.cam_pitch; const c = cover(r.map, [+r.cam_x, +r.cam_y, +r.cam_z], pit, +r.cam_yaw); const scr = W * H;
    console.log(r.map, r.view.padEnd(6), 'draw', (r.draw_med || (+r.rdp_med - 19.92).toFixed(2)), 'opaF', (c.opaF / scr).toFixed(2), 'opaB', (c.opaB / scr).toFixed(2), 'xluF', (c.xluF / scr).toFixed(2), 'xluB', (c.xluB / scr).toFixed(2), 'tris', c.nF, c.nB, 'of', c.nAll, 'span', c.span.toFixed(0)); } }
