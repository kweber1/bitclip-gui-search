// frametime.js -- Claude 2026-11-20: how long a real PAL N64 needs for one frame, from the frame's exact contents (framedl.js features).
//   predict(f) -> { ms, parts }   drawing time (RSP + RDP), costs in coef2.json (fitted by fit2.py on console frames)
//   cpu(f)     -> ms              game code + display list time of an update that builds such a frame (coefcpu.json)
//   columns(f) -> the numbers the costs multiply (one definition, used by the fit and by the prediction)
'use strict';
const fs = require('fs'), path = require('path');
function columns(f) { const px = f.px, tri = Object.entries(px).filter(([k]) => k !== 'fill' && !k.startsWith('texrect')); const s = (pred, key) => tri.reduce((a, [k, v]) => a + (pred(k) ? v[key || 'ras'] : 0), 0);
  const is2 = k => k.startsWith('2cyc'), is1 = k => k.startsWith('1cyc'), rd = k => k.includes('-rd'), z = k => k.includes('-z'), nt = k => k.includes('-notex');
  return {
    'pixels 2-cycle': s(is2), 'pixels 1-cycle': s(is1), 'pixels with colour read-back': s(rd), 'pixels with depth compare': s(z), 'pixels written': s(() => true, 'wr'), 'pixels no texture': s(nt),
    'pixels 2-cycle plain': s(k => is2(k) && !rd(k)), 'pixels 2-cycle read-back': s(k => is2(k) && rd(k)), 'pixels 1-cycle read-back': s(k => is1(k) && rd(k)), 'pixels no depth': s(k => !z(k)),
    'written 2-cycle plain': s(k => is2(k) && !rd(k), 'wr'), 'written read-back': s(rd, 'wr'), 'hidden pixels': s(() => true) - s(() => true, 'wr'),
    'texture rectangles': Object.entries(px).filter(([k]) => k.startsWith('texrect')).reduce((a, [, v]) => a + v.ras, 0),
    'triangles drawn /1000': f.tris_drawn / 1e3, 'triangles on screen /1000': f.tris_on_screen / 1e3, 'triangles sent /1000': f.tris_sent / 1e3, 'vertices sent /1000': f.vtx_sent / 1e3,
    'spans /10000': f.spans / 1e4, 'rows /10000': s(() => true, 'rows') / 1e4, 'rows read-back /10000': s(rd, 'rows') / 1e4, 'rows plain /10000': s(k => !rd(k), 'rows') / 1e4, 'triangles read-back /1000': s(rd, 'tris') / 1e3, 'triangles plain /1000': s(k => !rd(k), 'tris') / 1e3, 'texels loaded /100k': f.texels / 1e5, 'texture loads /100': f.loads / 1e2, 'matrices /100': f.matrices / 1e2, 'commands /1000': f.cmds / 1e3, 'lists /100': f.lists / 1e2 }; }
const rd = (n) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, n), 'utf8')); } catch (e) { return null; } };
let C = rd('coef2.json'), CC = rd('coefcpu.json');
function apply(co, f) { const c = columns(f); const parts = { fixed: co.fixed }; let ms = co.fixed; for (const [k, v] of Object.entries(co.costs)) { if (!v) continue; parts[k] = v * (c[k] || 0); ms += parts[k]; } return { ms, parts }; }
function predict(f) { if (!C) throw new Error('lag/coef2.json is missing (run lag/fit2.py)'); return apply(C, f); }
function cpu(f) { return CC ? apply(CC, f).ms : 20; }
module.exports = { columns, predict, cpu };
