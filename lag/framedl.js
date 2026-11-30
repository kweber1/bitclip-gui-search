// framedl.js -- Claude 2026-11-20: draw the frame the game really sent to the RSP/RDP.
// Reads the game's own master display list out of a memory image (PAL): every matrix, segment, model list, vertex block and RDP mode,
// exactly as the console got them, and rasterises it at 292 x 216 with a depth buffer. So particles, sprites, the HUD, animated poses and
// every culling decision are in it; nothing is modelled. Counts pixels per RDP mode (what the drawing time depends on).
//   node lag/framedl.js <image> [--png out.png] [--groups]
//   <image>: BizHawk savestate (.State), raw memory copy (.bin) or a console frame copy (.ramz, sc64_pal_framegrab.py)
//   const F = require('./lag/framedl.js'); const R = F.load(file); const fr = F.run(R); F.features(fr) -> { px: { class: { ras, wr, spans, tris } }, ... }
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const W = 292, H = 216, GFX = [0x81F40, 0x892F0];
function load(file) { const R = Buffer.alloc(0x800000); if (/\.ramz$/i.test(file)) zlib.inflateSync(fs.readFileSync(file)).copy(R); else if (/\.state$/i.test(file)) { const ST = require(path.join(__dirname, '..', 'bkstate.js')); const rom = process.env.BK_ROM || path.join(__dirname, '..', '..', 'roms', 'banjo.eu.pal.z64'); ST.ramOf(ST.coreOf(file).core, ST.romInfo(rom).sig).ram.copy(R); } else fs.readFileSync(file).copy(R); return R; }
function frames(R) { const u = (a) => R.readUInt32BE(a); const ok = (a) => u(a) === 0xBC000006 && u(a + 4) === 0 && u(a + 8) === 0xB900031D; const s = GFX.filter(ok); if (s.length) return s;
  for (let a = 0; a < 0x7FFFF0; a += 8) if (ok(a)) s.push(a); return s; }
// the room / sky / Banjo vertex lists, to name the groups (only where the model headers are in the image)
function owners(R) { const names = new Map(); const u = (a) => R.readUInt32BE(a & 0x7FFFFC); const vb = (p) => { p &= 0x7FFFFF; if (!p || p > 0x7FFF00 || u(p) !== 0xB) return 0; return (p + R.readInt32BE(p + 0x10) + 0x18) & 0x7FFFFF; };
  for (const [nm, a] of [['room', 0x382D20 + 0x18], ['room', 0x382D20 + 0x1C], ['banjo', 0x37CAB0]]) { const b = vb(u(a)); if (b) names.set(b, nm); }
  for (let a = 0x382D60; a < 0x383200; a += 4) { const si = u(a); if (si < 0x8036B000 || si > 0x8036D000) continue; const bins = [u(a + 16), u(a + 20), u(a + 24)]; if (!vb(bins[0])) continue; for (const p of bins) { const b = vb(p); if (b) names.set(b, 'sky'); } break; }
  return names; }
function run(R, start, names, opts) { if (start === undefined) start = frames(R)[0]; if (start === undefined) return null; names = names || owners(R);
  // opts.events: also list the frame as the two chips see it, in order: per RDP command the RSP work done since the last one [vertices, triangles thrown away, other commands, matrices]
  // and the command itself [kind, bytes in the RDP fifo, pixel class, rows, pixels gone over, pixels written]. kind: 0 triangle (8: one the RSP had to clip), 1 texture load (pixels = texels), 2 other, 3 sync, 4 fill rectangle, 5 texture rectangle, 6 palette load, 7 end
  const EV = opts && opts.events ? [] : null, CLS = [], clsIx = {}; let rs = [0, 0, 0, 0]; const emit = (kind, bytes, cls, rows, ras, wr) => { EV.push(rs[0], rs[1], rs[2], rs[3], kind, bytes, cls, rows, ras, wr); rs = [0, 0, 0, 0]; };
  const cix = (g) => { const c = classOf(g); if (clsIx[c] === undefined) { clsIx[c] = CLS.length; CLS.push(c); } return clsIx[c]; };
  const u = (a) => R.readUInt32BE(a & 0x7FFFFC);
  const seg = new Array(16).fill(0); const A = (w) => ((seg[(w >>> 24) & 0xF] + (w & 0xFFFFFF)) & 0x7FFFFF);
  const rdMtx = (a) => { a = Math.min(a & 0x7FFFFC, 0x7FFFC0); const m = new Float64Array(16); for (let i = 0; i < 16; i++) m[i] = R.readInt16BE(a + 2 * i) + R.readUInt16BE(a + 32 + 2 * i) / 65536; return m; };
  const mul = (X, Y) => { const c = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += X[4 * i + k] * Y[4 * k + j]; c[4 * i + j] = s; } return c; };
  const I = () => { const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  let P = I(), MV = [I()], MVP = I(); const upd = () => { MVP = mul(MV[MV.length - 1], P); };
  let geom = 0, omH = 0, omL = 0, tex = 0, vp = [W / 2, H / 2, W / 2, H / 2]; const cache = new Array(80).fill(null); const zb = new Float32Array(W * H).fill(Infinity); let sc = [0, 0, W, H];
  const img = new Int32Array(W * H).fill(-1), gid = [], G = {}; const ST = { cmds: 0, tris: 0, vtx: 0, mtx: 0, dl: 0, loads: 0, texels: 0, tlut: 0, rects: 0, sync: 0 };
  const grpOf = (nm) => { const cyc = (omH >>> 20) & 3; const k = nm + ' | cyc' + cyc + ' L' + (omL >>> 0).toString(16) + (tex ? ' tex' : ' notex') + ((geom & 1) ? '' : ' noZ');
    if (!G[k]) { G[k] = { nm, k, cyc, L: omL >>> 0, tex, z: geom & 1, tris: 0, vis: 0, on: 0, ras: 0, wr: 0, spans: 0, rows: 0, id: gid.length }; gid.push(G[k]); } return G[k]; };
  const clipP = (poly, f) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2]), a[3] + t * (b[3] - a[3])]); } } return out; };
  const PLANES = [q => q[3] - 1e-3, q => q[2] + q[3], q => q[3] - q[0], q => q[3] + q[0], q => q[3] - q[1], q => q[3] + q[1]];
  const tri0 = (i0, i1, i2) => { ST.tris++; const g = grpOf(names.get(seg[1]) || ('m' + seg[1].toString(16))); g.tris++; const a = cache[i0], b = cache[i1], c = cache[i2]; if (!a || !b || !c) return;
    const needsClip = [a, b, c].some(q => q[3] <= 0 || Math.abs(q[0]) > 2 * q[3] || Math.abs(q[1]) > 2 * q[3] || q[2] < -q[3] || q[2] > q[3]);
    let poly = [a, b, c]; for (const f of PLANES) { poly = clipP(poly, f); if (poly.length < 3) return; }
    const S = poly.map(q => [vp[2] + q[0] / q[3] * vp[0], vp[3] - q[1] / q[3] * vp[1], q[2] / q[3]]); let ar = 0; for (let i = 0; i < S.length; i++) { const q = S[i], r = S[(i + 1) % S.length]; ar += q[0] * r[1] - r[0] * q[1]; } ar = -ar / 2;
    if (ar === 0) return; g.vis++; const cull = (geom & 0x3000) >> 12; if (!(cull === 0 || (cull === 2 && ar > 0) || (cull === 1 && ar < 0))) return; g.on++; const b0 = [g.ras, g.wr, g.rows]; { let y0 = Infinity, y1 = -Infinity; for (const q of S) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } g.rows += Math.max(0, Math.min(sc[3], Math.ceil(y1)) - Math.max(sc[1], Math.floor(y0))); }   /* scanlines the RDP walks for this triangle */
    const zc = (geom & 1) && (omL & 0x10), zu = (geom & 1) && (omL & 0x20), dec = ((omL >>> 10) & 3) === 3;
    for (let i = 1; i + 1 < S.length; i++) { const A0 = S[0], A1 = S[i], A2 = S[i + 1]; const den = (A1[0] - A0[0]) * (A2[1] - A0[1]) - (A2[0] - A0[0]) * (A1[1] - A0[1]); if (den === 0) continue;
      const x0 = Math.max(sc[0], Math.floor(Math.min(A0[0], A1[0], A2[0]))), x1 = Math.min(sc[2] - 1, Math.ceil(Math.max(A0[0], A1[0], A2[0]))), y0 = Math.max(sc[1], Math.floor(Math.min(A0[1], A1[1], A2[1]))), y1 = Math.min(sc[3] - 1, Math.ceil(Math.max(A0[1], A1[1], A2[1])));
      for (let y = y0; y <= y1; y++) { const py = y + 0.5; let any = false; for (let x = x0; x <= x1; x++) { const px = x + 0.5;
          const w1 = ((px - A0[0]) * (A2[1] - A0[1]) - (A2[0] - A0[0]) * (py - A0[1])) / den, w2 = ((A1[0] - A0[0]) * (py - A0[1]) - (px - A0[0]) * (A1[1] - A0[1])) / den, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          g.ras++; any = true; const k = y * W + x, z = w0 * A0[2] + w1 * A1[2] + w2 * A2[2]; if (!zc || z < zb[k] || (dec && z < zb[k] + 2e-4)) { g.wr++; img[k] = g.id; if (zu) zb[k] = z; } } if (any) g.spans++; } } return [g, g.ras - b0[0], g.wr - b0[1], g.rows - b0[2], needsClip]; };
  const tri = (i0, i1, i2) => { const r = tri0(i0, i1, i2); if (EV) { if (r) emit(r[4] ? 8 : 0, 32 + ((geom & 4) ? 64 : 0) + (tex ? 64 : 0) + ((geom & 1) ? 16 : 0), cix(r[0]), r[3], r[1], r[2]); else rs[1]++; } };
  const rect = (w0, w1, kind) => { ST.rects++; const xl = ((w0 >>> 12) & 0xFFF) / 4, yl = (w0 & 0xFFF) / 4, xh = ((w1 >>> 12) & 0xFFF) / 4, yh = (w1 & 0xFFF) / 4; const e = ((omH >>> 20) & 3) >= 2 ? 1 : 0;
    const wd = Math.max(0, Math.min(sc[2], xl + e) - Math.max(sc[0], xh)), ht = Math.max(0, Math.min(sc[3], yl + e) - Math.max(sc[1], yh)); const g = grpOf(kind); g.tris++; g.on++; g.ras += wd * ht; g.wr += wd * ht; g.spans += ht; g.rows += ht; if (EV) emit(kind === 'fillrect' ? 4 : 5, kind === 'fillrect' ? 8 : 24, cix(g), ht, wd * ht, wd * ht); };
  let guard = 0;
  const exec = (a, depth) => { for (;;) { if (++guard > 400000) return; const w0 = u(a), w1 = u(a + 4), op = w0 >>> 24; ST.cmds++; a += 8;
      if (EV) { if (op === 0x01) rs[3]++; else if (op === 0x04) { rs[0] += ((w0 >>> 10) & 0x3F) * ((geom & 0x20000) ? 4096 : 1); rs[2]++; }   /* lit vertices (G_LIGHTING) are counted in units of 4096 */ else if (op !== 0xBF && op !== 0xB1 && op !== 0xB5) rs[2]++;
        if (op === 0xF3) emit(1, 8, 0, 0, ((w1 >>> 12) & 0xFFF) + 1, 0); else if (op === 0xF0) emit(6, 8, 0, 0, ((w1 >>> 14) & 0x3FF) + 1, 0); else if (op === 0xE7 || op === 0xE6 || op === 0xE8) emit(3, 8, 0, 0, 0, 0); else if ((op >= 0xE9 && op !== 0xF6 && op !== 0xF3 && op !== 0xF0) || op === 0xB9 || op === 0xBA) emit(2, 8, 0, 0, 0, 0); }
      if (op === 0xB8) return;
      else if (op === 0x06) { ST.dl++; const t = A(w1); if ((w0 >>> 16) & 0xFF) { a = t; continue; } if (depth < 16) exec(t, depth + 1); }
      else if (op === 0x01) { ST.mtx++; const p = (w0 >>> 16) & 0xFF, m = rdMtx(A(w1)); if (p & 1) { P = (p & 2) ? m : mul(m, P); } else { if (p & 4) MV.push(MV[MV.length - 1]); MV[MV.length - 1] = (p & 2) ? m : mul(m, MV[MV.length - 1]); } upd(); }
      else if (op === 0xBD) { if (MV.length > 1) MV.pop(); upd(); }
      else if (op === 0xBC) { if ((w0 & 0xFF) === 6) seg[((w0 >>> 8) & 0xFFFF) >> 2] = w1 & 0x7FFFFF; }
      else if (op === 0x03) { if (((w0 >>> 16) & 0xFF) === 0x80) { const p = Math.min(A(w1), 0x7FFFF0); const vs = [R.readInt16BE(p) / 4, R.readInt16BE(p + 2) / 4], vt = [R.readInt16BE(p + 8) / 4, R.readInt16BE(p + 10) / 4]; if (vs[0] > 0 && vs[1] > 0) vp = [vs[0], vs[1], vt[0], vt[1]]; } }
      else if (op === 0x04) { const v0 = ((w0 >>> 16) & 0xFF) >> 1, n = (w0 >>> 10) & 0x3F, b = A(w1); ST.vtx += n; for (let k = 0; k < n && v0 + k < 80; k++) { const p = Math.min((b + 16 * k) & 0x7FFFFF, 0x7FFFF0), x = R.readInt16BE(p), y = R.readInt16BE(p + 2), z = R.readInt16BE(p + 4); const c = [0, 0, 0, 0]; for (let j = 0; j < 4; j++) c[j] = x * MVP[j] + y * MVP[4 + j] + z * MVP[8 + j] + MVP[12 + j]; cache[v0 + k] = c; } }
      else if (op === 0xBF) tri(((w1 >>> 16) & 0xFF) >> 1, ((w1 >>> 8) & 0xFF) >> 1, (w1 & 0xFF) >> 1);
      else if (op === 0xB1) { tri(((w0 >>> 16) & 0xFF) >> 1, ((w0 >>> 8) & 0xFF) >> 1, (w0 & 0xFF) >> 1); tri(((w1 >>> 16) & 0xFF) >> 1, ((w1 >>> 8) & 0xFF) >> 1, (w1 & 0xFF) >> 1); }
      else if (op === 0xB5) { const q = [(w1 >>> 24) >> 1, ((w1 >>> 16) & 0xFF) >> 1, ((w1 >>> 8) & 0xFF) >> 1, (w1 & 0xFF) >> 1]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
      else if (op === 0xBE) { const v0 = (w0 & 0xFFFF) >> 1, vn = (w1 & 0xFFFF) >> 1; const out = [true, true, true, true, true]; for (let k = v0; k <= vn && k < 80; k++) { const q = cache[k]; if (!q) continue; if (!(q[2] < -q[3])) out[0] = false; if (!(q[0] > q[3])) out[1] = false; if (!(q[0] < -q[3])) out[2] = false; if (!(q[1] > q[3])) out[3] = false; if (!(q[1] < -q[3])) out[4] = false; } if (out.some(Boolean)) return; }
      else if (op === 0xB7) geom |= w1; else if (op === 0xB6) geom &= ~w1;
      else if (op === 0xBA || op === 0xB9) { const sh = (w0 >>> 8) & 0xFF, len = w0 & 0xFF; const mask = len >= 32 ? 0xFFFFFFFF : (((1 << len) - 1) << sh) >>> 0; if (op === 0xBA) omH = ((omH & ~mask) | w1) >>> 0; else omL = ((omL & ~mask) | w1) >>> 0; }
      else if (op === 0xBB) tex = (w0 & 0xFF) ? 1 : 0;
      else if (op === 0xF3) { ST.loads++; ST.texels += ((w1 >>> 12) & 0xFFF) + 1; } else if (op === 0xF4) ST.loads++; else if (op === 0xF0) { ST.loads++; ST.tlut += ((w1 >>> 14) & 0x3FF) + 1; }
      else if (op === 0xE7 || op === 0xE9 || op === 0xE6 || op === 0xE8) { ST.sync++; if (op === 0xE9 && depth === 0 && R[a & 0x7FFFFF] === 0xB8) return; }
      else if (op === 0xED) sc = [((w0 >>> 12) & 0xFFF) / 4, (w0 & 0xFFF) / 4, ((w1 >>> 12) & 0xFFF) / 4, (w1 & 0xFFF) / 4];
      else if (op === 0xF6) rect(w0, w1, 'fillrect'); else if (op === 0xE4) rect(w0, w1, 'texrect'); } };
  exec(start, 0); if (EV) emit(7, 8, 0, 0, 0, 0); return { G, ST, img, gid, start, events: EV, classes: CLS }; }
// pixel classes that matter to the RDP: cycle type (1 / 2 / copy / fill), depth compare, colour read-back (blending, anti-aliasing), texture
function classOf(g) { if (g.nm === 'fillrect') return 'fill'; if (g.nm === 'texrect') return 'texrect' + (g.cyc === 2 ? '-copy' : ''); return (g.cyc === 1 ? '2cyc' : '1cyc') + ((g.z && (g.L & 0x10)) ? '-z' + ((g.L & 0x20) ? '' : '-keep') : '-noz') + ((g.L & 0x40) ? '-rd' : '') + ((g.L & 0x8) ? '-aa' : '') + (g.tex ? '' : '-notex'); }   /* -keep: compares depth but does not write it */
function features(fr) { const scr = W * H; const px = {}; let on = 0, vis = 0, spans = 0; for (const g of Object.values(fr.G)) { const c = classOf(g); const a = px[c] || (px[c] = { ras: 0, wr: 0, spans: 0, rows: 0, tris: 0 }); a.ras += g.ras / scr; a.wr += g.wr / scr; a.spans += g.spans; a.rows += g.rows; a.tris += g.on; if (g.nm !== 'fillrect' && g.nm !== 'texrect') { on += g.on; vis += g.vis; spans += g.spans; } }
  return { px, tris_drawn: on, tris_on_screen: vis, tris_sent: fr.ST.tris, vtx_sent: fr.ST.vtx, spans, cmds: fr.ST.cmds, lists: fr.ST.dl, matrices: fr.ST.mtx, loads: fr.ST.loads, texels: fr.ST.texels, tlut: fr.ST.tlut, syncs: fr.ST.sync }; }
function png(fr, file) { const b = Buffer.alloc(W * H * 3); for (let i = 0; i < W * H; i++) { const id = fr.img[i]; if (id < 0) continue; let h = 0; for (const ch of fr.gid[id].nm) h = (h * 31 + ch.charCodeAt(0)) >>> 0; h = Math.imul(h, 2654435761) >>> 0; b[3 * i] = 60 + (h & 0xBF); b[3 * i + 1] = 60 + ((h >>> 8) & 0xBF); b[3 * i + 2] = 60 + ((h >>> 16) & 0xBF); }
  fs.writeFileSync(file.replace(/\.png$/i, '.ppm'), Buffer.concat([Buffer.from('P6\n' + W + ' ' + H + '\n255\n'), b])); }
module.exports = { load, frames, owners, run, features, classOf, png, W, H };
if (require.main === module) { const args = process.argv.slice(2); const file = args[0]; if (!file) { console.log('node lag/framedl.js <savestate | memory copy | .ramz> [--png out.ppm] [--groups]'); process.exit(1); }
  const R = load(file); const fr = run(R); if (!fr) { console.log('no frame found in this image'); process.exit(1); } const f = features(fr); const scr = W * H;
  console.log('frame at 0x' + fr.start.toString(16) + ': ' + f.cmds + ' commands, ' + f.lists + ' lists, ' + f.matrices + ' matrices, ' + f.vtx_sent + ' vertices, ' + f.tris_sent + ' triangles sent (' + f.tris_on_screen + ' on screen, ' + f.tris_drawn + ' drawn), ' + f.texels + ' texels loaded');
  console.log('screens of pixels per RDP mode (gone over / written):'); for (const [k, a] of Object.entries(f.px).sort((x, y) => y[1].ras - x[1].ras)) console.log('  ' + k.padEnd(18) + a.ras.toFixed(2).padStart(6) + ' / ' + a.wr.toFixed(2) + '   ' + a.tris + ' triangles');
  if (args.includes('--groups')) for (const g of Object.values(fr.G).sort((a, b) => b.ras - a.ras)) if (g.ras > 0.003 * scr || g.tris > 30) console.log('  ' + g.k.padEnd(60), 'tris', String(g.tris).padStart(5), 'drawn', String(g.on).padStart(5), 'over', (g.ras / scr).toFixed(2), 'written', (g.wr / scr).toFixed(2));
  const pi = args.indexOf('--png'); if (pi >= 0) png(fr, args[pi + 1]);
  try { const T = require(path.join(__dirname, 'frametime.js')); const p = T.predict(f); console.log('drawing time on a PAL N64: about ' + p.ms.toFixed(1) + ' ms' + (p.ms >= 40 ? '  -> LAG (3 VI)' : '')); } catch (e) { /* no cost table yet */ } }
