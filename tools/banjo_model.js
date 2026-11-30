// banjo_model.js -- Claude 2026-11-30: Banjo's real model, textures, skeleton and animations, read from YOUR Banjo-Kazooie ROM, for the
// page's 3D viewer. Nothing from the game is shipped with this repository; this writes data/banjo/banjo.json on your computer.
//   node tools/banjo_model.js [ROM .z64/.n64/.v64]        (default: the PAL or NTSC ROM in config.json)
// How it reads the game (names from the decompilation, github.com/n64decomp/banjo-kazooie):
//   assets   ROM 0x5E90: count, then 8 bytes per asset {offset, compressed}; compressed = 6-byte header + raw deflate
//   model    ASSET_34E_MODEL_BANJOKAZOOIE_HIGH_POLY: BKModelBin header -> geo layout (modelRender.c), display lists (F3DEX),
//            vertices, textures (CI4/CI8/RGBA16/RGBA32), the bone list (BKAnimationList: pivot, bone id, parent matrix)
//   geo      BONE pushes the bone's animation matrix; vertices take the matrix that is current when the RSP loads them
//            (that is how the game skins: a triangle can use vertices loaded under two bones); SELECTOR = optional parts
//            (eyes, Kazooie, shoes), kept with their selector so the page can show the right ones per move
//   anims    BKAnimationFileBin: first/last frame, elements {bone, component (rot xyz, scale xyz, move xyz), keys}
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const ROOT = path.join(__dirname, '..');
function romPath() { if (process.argv[2]) return process.argv[2]; try { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); return (c.PAL && c.PAL.rom) || (c.NTSC && c.NTSC.rom) || ''; } catch (e) { return ''; } }
const RP = romPath(); if (!RP || !fs.existsSync(RP)) { console.log('No ROM: give the path of your Banjo-Kazooie ROM, or set it in config.json (python bksetup.py).'); process.exit(1); }
let ROM = fs.readFileSync(RP); if (ROM[0] === 0x37) ROM.swap16(); else if (ROM[0] === 0x40) { for (let i = 0; i + 3 < ROM.length; i += 4) { const a = ROM[i], b = ROM[i + 1]; ROM[i] = ROM[i + 3]; ROM[i + 1] = ROM[i + 2]; ROM[i + 2] = b; ROM[i + 3] = a; } }
const T = 0x5E90, NA = ROM.readInt32BE(T), BASE = T + 8 + 8 * NA;
function asset(id) { const e = T + 8 + 8 * id; const o = ROM.readInt32BE(e), o2 = ROM.readInt32BE(e + 8), comp = ROM.readInt16BE(e + 4); let b = ROM.subarray(BASE + o, BASE + o2); if (comp) b = zlib.inflateRawSync(b.subarray(6)); return Buffer.from(b); }
// ---------------- model
const MODEL = 0x34E; const B = asset(MODEL); if (B.readUInt32BE(0) !== 0xB) { console.log('asset 0x34E is not a model: is this a Banjo-Kazooie ROM?'); process.exit(1); }
const i16 = a => B.readInt16BE(a), u16 = a => B.readUInt16BE(a), i32 = a => B.readInt32BE(a), u32 = a => B.readUInt32BE(a), f32 = a => B.readFloatBE(a);
const GEO = i32(4), TEXL = i16(8), GFX = i32(0xC) + 8, VTX = i32(0x10) + 0x18, ANL = i32(0x18);
// textures
const texCount = TEXL ? i16(TEXL + 4) : 0, TEXD = TEXL + 8 + 16 * texCount; const TEX = [];
for (let i = 0; i < texCount; i++) { const e = TEXL + 8 + 16 * i; TEX.push({ off: i32(e), type: i16(e + 4), w: B[e + 8], h: B[e + 9] }); }
const rgba16 = v => [((v >> 11) & 31) * 255 / 31 | 0, ((v >> 6) & 31) * 255 / 31 | 0, ((v >> 1) & 31) * 255 / 31 | 0, v & 1 ? 255 : 0];
function decodeTex(t) { const n = t.w * t.h, out = Buffer.alloc(n * 4), d = TEXD + t.off; let px = d;
  if (t.type & 1) { const pal = []; for (let k = 0; k < 16; k++) pal.push(rgba16(u16(d + 2 * k))); px = d + 0x20; for (let k = 0; k < n; k++) { const b = B[px + (k >> 1)], ci = k & 1 ? b & 15 : b >> 4; out.set(pal[ci], 4 * k); } t.pix = 0x20; }
  else if (t.type & 2) { const pal = []; for (let k = 0; k < 256; k++) pal.push(rgba16(u16(d + 2 * k))); px = d + 0x200; for (let k = 0; k < n; k++) out.set(pal[B[px + k]], 4 * k); t.pix = 0x200; }
  else if (t.type & 4) { for (let k = 0; k < n; k++) out.set(rgba16(u16(d + 2 * k)), 4 * k); t.pix = 0; }
  else if (t.type & 8) { B.copy(out, 0, d, d + 4 * n); t.pix = 0; }
  else { for (let k = 0; k < n; k++) out.set([200, 200, 200, 255], 4 * k); t.pix = 0; }
  return out; }
const texData = TEX.map(t => ({ w: t.w, h: t.h, rgba: decodeTex(t).toString('base64') }));
const texAt = addr => TEX.findIndex(t => t.off + t.pix === addr || t.off === addr);
// geo walk + F3DEX display lists
const outV = [], vKey = new Map(), groups = new Map(), conds = [], condKey = new Map();
const condId = c => { const k = c.map(x => x.join(':')).join(','); if (!condKey.has(k)) { condKey.set(k, conds.length); conds.push(c); } return condKey.get(k); };
const st = { tex: -1, on: 0, sS: 0xFFFF, sT: 0xFFFF, geom: 0, cms: 0, cmt: 0, img: 0, prim: [255, 255, 255, 255], env: [255, 255, 255, 255] }; const cache = new Array(64).fill(null);
function vert(vi, mtx) { const k = vi + ':' + mtx; if (vKey.has(k)) return vKey.get(k); const b = VTX + 16 * vi; const lit = !!(st.geom & 0x20000);
  let col = [B[b + 12], B[b + 13], B[b + 14], B[b + 15]]; if (lit) { const n = [B.readInt8(b + 12), B.readInt8(b + 13), B.readInt8(b + 14)].map(v => v / 127); const l = 0.62 + 0.38 * Math.max(0, n[0] * 0.3 + n[1] * 0.85 + n[2] * 0.42); col = [255 * l, 255 * l, 255 * l, B[b + 15]].map(v => Math.round(v)); }
  const t = st.tex >= 0 ? TEX[st.tex] : null; const uv = t ? [i16(b + 8) / 32 * (st.sS / 65536) / t.w, i16(b + 10) / 32 * (st.sT / 65536) / t.h] : [0, 0];
  const id = outV.length; outV.push([i16(b), i16(b + 2), i16(b + 4), +uv[0].toFixed(5), +uv[1].toFixed(5), ...col, mtx]); vKey.set(k, id); return id; }
function tri(a, b, c, cond) { const A = cache[a], Bv = cache[b], C = cache[c]; if (!A || !Bv || !C) return; const tex = st.on ? st.tex : -1; const gk = cond + '|' + tex + '|' + st.cms + '|' + st.cmt + '|' + ((st.geom & 0x3000) >> 12);
  if (!groups.has(gk)) groups.set(gk, { cond, tex, cms: st.cms, cmt: st.cmt, cull: (st.geom & 0x3000) >> 12, idx: [] }); const g = groups.get(gk);
  // a vertex keeps the uv it had when it was loaded; a triangle drawn with another texture than its vertices' load: re-key
  for (const s of [A, Bv, C]) g.idx.push(s.tex === tex ? s.id : vertWithTex(s, tex)); }
function vertWithTex(s, tex) { const sv = st.tex; st.tex = tex; const k = s.vi + ':' + s.mtx + ':t' + tex; let id = vKey.get(k); if (id === undefined) { vKey.delete(s.vi + ':' + s.mtx); id = vert(s.vi, s.mtx); vKey.set(k, id); vKey.set(s.vi + ':' + s.mtx, s.id); } st.tex = sv; return id; }
function runDL(idx, mtx, cond) { let a = GFX + 8 * idx; for (let n = 0; n < 20000; n++, a += 8) { const w0 = u32(a), w1 = u32(a + 4), op = w0 >>> 24;
    if (op === 0xB8) return;
    else if (op === 0x04) { const v0 = ((w0 >>> 16) & 0xFF) >> 1, nn = (w0 >>> 10) & 0x3F, seg = w1 >>> 24, off = w1 & 0xFFFFFF; if (seg !== 1) continue; for (let k = 0; k < nn; k++) { const vi = off / 16 + k; cache[v0 + k] = { vi, mtx, tex: st.tex, id: vert(vi, mtx) }; } }
    else if (op === 0xBF) tri(((w1 >>> 16) & 0xFF) / 2, ((w1 >>> 8) & 0xFF) / 2, (w1 & 0xFF) / 2, cond);
    else if (op === 0xB1) { tri(((w0 >>> 16) & 0xFF) / 2, ((w0 >>> 8) & 0xFF) / 2, (w0 & 0xFF) / 2, cond); tri(((w1 >>> 16) & 0xFF) / 2, ((w1 >>> 8) & 0xFF) / 2, (w1 & 0xFF) / 2, cond); }
    else if (op === 0xB5) { const q = [(w1 >>> 24) / 2, ((w1 >>> 16) & 0xFF) / 2, ((w1 >>> 8) & 0xFF) / 2, (w1 & 0xFF) / 2]; tri(q[0], q[1], q[2], cond); tri(q[0], q[2], q[3], cond); }
    else if (op === 0x06) { const seg = w1 >>> 24, off = w1 & 0xFFFFFF; if (seg === 0) { /* nested model DL */ } if ((w0 >>> 16) & 0xFF) return; }
    else if (op === 0xB7) st.geom |= w1; else if (op === 0xB6) st.geom &= ~w1;
    else if (op === 0xBB) { st.on = (w0 & 0xFF) ? 1 : 0; st.sS = (w1 >>> 16) || 0xFFFF; st.sT = (w1 & 0xFFFF) || 0xFFFF; }
    else if (op === 0xFD) { st.img = (w1 >>> 24) === 2 ? w1 & 0xFFFFFF : -1; }
    else if (op === 0xF3 || op === 0xF4) { const t = st.img >= 0 ? texAt(st.img) : -1; if (t >= 0 && (TEX[t].off + TEX[t].pix === st.img || !TEX[t].pix)) st.tex = t; }
    else if (op === 0xF5) { const tile = (w1 >>> 24) & 7; if (tile === 0) { st.cmt = (w1 >>> 18) & 3; st.cms = (w1 >>> 8) & 3; } }
    else if (op === 0xFA) st.prim = [w1 >>> 24, (w1 >>> 16) & 255, (w1 >>> 8) & 255, w1 & 255]; } }
let guard = 0;
function walk(a, mtx, cond) { for (;;) { if (++guard > 100000) return; const c = u32(a), nx = i32(a + 4);
    if (c === 2) { const bo = B[a + 8], m = B.readInt8(a + 9); if (bo) walk(a + bo, m, cond); }
    else if (c === 3) runDL(i16(a + 8), mtx, condId(cond));
    else if (c === 5) { for (let k = 0; ; k++) { const v = i16(a + 8 + 2 * k); if (k && !v) break; runDL(v, mtx, condId(cond)); } }
    else if (c === 6) walk(a + i32(a + 8), mtx, cond);
    else if (c === 0) { const bo = i16(a + 8); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 1) { const b1 = i16(a + 34), b2 = i32(a + 36); if (b1) walk(a + b1, mtx, cond); if (b2) walk(a + b2, mtx, cond); }
    else if (c === 8) { const bo = i32(a + 28); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xD) { const bo = i16(a + 20); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xE) { const bo = i16(a + 16); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xF) { const bo = i16(a + 8); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xC) { const n = i16(a + 8), ix = i16(a + 10); for (let k = 0; k < n; k++) walk(a + i32(a + 12 + 4 * k), mtx, cond.concat([[ix, k + 1]])); }
    if (!nx) return; a += nx; } }
walk(GEO, -1, []);
// skeleton
const skel = { scale: f32(ANL), bones: [] }; for (let i = 0; i < i16(ANL + 4); i++) { const e = ANL + 8 + 16 * i; skel.bones.push({ pivot: [f32(e), f32(e + 4), f32(e + 8)], bone: i16(e + 12), parent: i16(e + 14) }); }
// animations (ASSET_*_ANIM_BS*): every one the page plays
const ANIMS = [0x1, 0x2, 0x3, 0x5, 0x7, 0x8, 0xC, 0xE, 0x15, 0x16, 0x17, 0x18, 0x1C, 0x1D, 0x26, 0x27, 0x38, 0x39, 0x3C, 0x3F, 0x44, 0x4B, 0x4C, 0x4F, 0x57, 0x58, 0x59, 0x5A, 0x61, 0x68, 0x6F, 0x70, 0x71, 0xB0, 0xA, 0xB1, 0x10C];
const anims = {}; for (const id of ANIMS) { try { const b = asset(id); const first = b.readInt16BE(0), last = b.readInt16BE(2), n = b.readInt16BE(4); let p = 8; const el = [];
    for (let k = 0; k < n; k++) { const h = b.readUInt16BE(p), cnt = b.readInt16BE(p + 2); p += 4; const keys = []; for (let j = 0; j < cnt; j++, p += 4) { const f = b.readUInt16BE(p); keys.push([f >> 15, (f >> 14) & 1, f & 0x3FFF, b.readInt16BE(p + 2)]); } el.push([h >> 4, h & 15, keys]); }
    anims[id] = { first, last, el }; } catch (e) { } }
const out = { source: 'your ROM, asset 0x34E', textures: texData, verts: outV, groups: [...groups.values()], conds, skel, anims };
const od = path.join(ROOT, 'data', 'banjo'); fs.mkdirSync(od, { recursive: true }); fs.writeFileSync(path.join(od, 'banjo.json'), JSON.stringify(out));
const tris = out.groups.reduce((s, g) => s + g.idx.length / 3, 0);
console.log('Banjo: ' + outV.length + ' vertices, ' + tris + ' triangles (the model says ' + u16(0x30) + '), ' + texData.length + ' textures, ' + skel.bones.length + ' bones, ' + Object.keys(anims).length + ' animations -> data/banjo/banjo.json');
