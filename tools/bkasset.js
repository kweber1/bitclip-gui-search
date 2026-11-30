// bkasset.js -- Claude 2026-11-30: read models and animations out of the user's Banjo-Kazooie ROM (the game's asset table).
//   const A = require('./bkasset.js').open(romPath); A.model(0x34E) -> { textures, verts, groups, conds, skel }; A.anim(0x6F) -> { first, last, el }
// Formats from the decompilation (github.com/n64decomp/banjo-kazooie): BKModelBin (core2/model.h), geo layout (modelRender.c), F3DEX display
// lists, BKAnimationList (bones), BKAnimationFileBin (animationfile.c). Vertices take the bone matrix current when the RSP loads them.
'use strict';
const fs = require('fs'), zlib = require('zlib');
function open(RP) {
let ROM = fs.readFileSync(RP); if (ROM[0] === 0x37) ROM.swap16(); else if (ROM[0] === 0x40) { for (let i = 0; i + 3 < ROM.length; i += 4) { const a = ROM[i], b = ROM[i + 1]; ROM[i] = ROM[i + 3]; ROM[i + 1] = ROM[i + 2]; ROM[i + 2] = b; ROM[i + 3] = a; } }
const T = 0x5E90, NA = ROM.readInt32BE(T), BASE = T + 8 + 8 * NA;
function asset(id) { if (id <= 0 || id + 1 >= NA) return null; const e = T + 8 + 8 * id; const o = ROM.readInt32BE(e), o2 = ROM.readInt32BE(e + 8), comp = ROM.readInt16BE(e + 4); let b = ROM.subarray(BASE + o, BASE + o2); if (!b.length) return null; try { if (comp) b = zlib.inflateRawSync(b.subarray(6)); } catch (e) { return null; } return Buffer.from(b); }
function model(MODEL) { const B = asset(MODEL); if (!B || B.length < 0x38 || B.readUInt32BE(0) !== 0xB) return null;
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
  else if (t.type & 0x10) { for (let k = 0; k < n; k++) { const v = B[d + k], i = (v >> 4) * 17, al = (v & 15) * 17; out.set([i, i, i, al], 4 * k); } t.pix = 0; }   // IA8 (1 byte a pixel: intensity, alpha)
  else { for (let k = 0; k < n; k++) out.set([200, 200, 200, 255], 4 * k); t.pix = 0; }
  return out; }
const texData = TEX.map(t => ({ w: t.w, h: t.h, rgba: decodeTex(t).toString('base64') }));
const texAt = addr => TEX.findIndex(t => t.off + t.pix === addr || t.off === addr);
// geo walk + F3DEX display lists
const outV = [], vKey = new Map(), groups = new Map(), conds = [], condKey = new Map(); const refs = [];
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
    else if (c === 8) { const bo = i32(a + 28); if (bo && f32(a + 12) <= 0) walk(a + bo, mtx, cond); }   // LOD: the nearest detail level only (min distance 0)
    else if (c === 0xD) { const bo = i16(a + 20); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xE) { const bo = i16(a + 16); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xF) { const bo = i16(a + 8); if (bo) walk(a + bo, mtx, cond); }
    else if (c === 0xA) refs.push({ index: i16(a + 8), mtx: i16(a + 10), point: [f32(a + 12), f32(a + 16), f32(a + 20)] });
    else if (c === 0xC) { const n = i16(a + 8), ix = i16(a + 10); for (let k = 0; k < n; k++) walk(a + i32(a + 12 + 4 * k), mtx, cond.concat([[ix, k + 1]])); }
    if (!nx) return; a += nx; } }
walk(GEO, -1, []);
  // skeleton
const skel = { scale: ANL ? f32(ANL) : 1, bones: [] }; if (ANL) for (let i = 0; i < i16(ANL + 4); i++) { const e = ANL + 8 + 16 * i; skel.bones.push({ pivot: [f32(e), f32(e + 4), f32(e + 8)], bone: i16(e + 12), parent: i16(e + 14) }); }
  if (!ANL) skel.bones = [];
  // collision (core2/model.h BKCollisionList) on the model's own vertex list, and the anim-vertices list that moves those vertices with
  // the bones for collision (code_5FB00.c animVerticesList_transform). Same layout as the room files' collision, for engine/bkcol.js.
  let col = null; const CL = i32(0x1C), VL = i32(0x10), AV = i32(0x28);
  if (CL && VL) { const hdr = []; for (let k = 0; k < 6; k++) hdr.push(i16(VL + 2 * k)); for (let k = 6; k < 12; k++) hdr.push(i16(VL + 2 * k)); const nv = i16(VL + 0x14);
    const verts = []; for (let k = 0; k < nv; k++) { const b = VL + 0x18 + 16 * k; verts.push([i16(b), i16(b + 2), i16(b + 4)]); }
    const h = []; for (let k = 0; k < 11; k++) h.push(i16(CL + 2 * k)); const ng = h[8], nt = h[10]; const cells = [], tris = [];
    for (let k = 0; k < ng; k++) cells.push([i16(CL + 0x18 + 4 * k), i16(CL + 0x1A + 4 * k)]); const t0 = CL + 0x18 + 4 * ng;
    for (let k = 0; k < nt; k++) { const b = t0 + 12 * k; tris.push([i16(b), i16(b + 2), i16(b + 4), i16(b + 6), i32(b + 8)]); }
    col = { vertex_header: [i16(VL), i16(VL + 2), i16(VL + 4), i16(VL + 6), i16(VL + 8), i16(VL + 10), i16(VL + 12), i16(VL + 14), i16(VL + 16), i16(VL + 18), nv, i16(VL + 0x16)], vertices: verts, collision: { header: h, cells, triangles: tris } }; }
  let animVerts = null; if (AV) { animVerts = []; const n = i16(AV); let q = AV + 4; for (let k = 0; k < n; k++) { const c = [i16(q), i16(q + 2), i16(q + 4)], m = B.readInt8(q + 6), cnt = B[q + 7]; const L = []; for (let j = 0; j < cnt; j++) L.push(i16(q + 8 + 2 * j)); animVerts.push([c, m, L]); q += 8 + 2 * cnt; } }
  // hitboxes (core2/model.h BKModelUnk14List): the boxes, cylinders and spheres that core2/code_637D0.c tests Banjo's touch spheres
  // against (code_A5BC0.c func_803322F0 -> func_80330974). r0 = bounding radius (unk6, 0 = none); each part has the value it returns.
  let hit = null; const HL = i32(0x14);
  if (HL) { const n0 = i16(HL), n1 = i16(HL + 2), n2 = i16(HL + 4); hit = { r0: i16(HL + 6), box: [], cyl: [], sph: [] }; let q = HL + 8;
    for (let k = 0; k < n0; k++, q += 0x18) hit.box.push({ min: [i16(q), i16(q + 2), i16(q + 4)], max: [i16(q + 6), i16(q + 8), i16(q + 10)], c: [i16(q + 12), i16(q + 14), i16(q + 16)], rot: [B[q + 18] * 2, B[q + 19] * 2, B[q + 20] * 2], v: B[q + 21], bone: B.readInt8(q + 22) });
    for (let k = 0; k < n1; k++, q += 0x10) hit.cyl.push({ r: i16(q), h: i16(q + 2), c: [i16(q + 4), i16(q + 6), i16(q + 8)], rot: [B[q + 10] * 2, B[q + 11] * 2, B[q + 12] * 2], v: B[q + 13], bone: B.readInt8(q + 14) });
    for (let k = 0; k < n2; k++, q += 0x0C) hit.sph.push({ r: i16(q), c: [i16(q + 2), i16(q + 4), i16(q + 6)], v: B[q + 8], bone: B.readInt8(q + 9) }); }
  const vhdr = VL ? [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].map(k => i16(VL + k)) : null;   // BKVertexList header: min, max, centre, local_norm, count, global_norm
  return { textures: texData, verts: outV, groups: [...groups.values()], conds, skel, refs, col, hit, animVerts, vhdr, tris: [...groups.values()].reduce((s, g) => s + g.idx.length / 3, 0), headerTris: u16(0x30) }; }
function anim(id) { const b = asset(id); if (!b || b.length < 8) return null; try { const first = b.readInt16BE(0), last = b.readInt16BE(2), n = b.readInt16BE(4); let p = 8; const el = [];
    for (let k = 0; k < n; k++) { const h = b.readUInt16BE(p), cnt = b.readInt16BE(p + 2); p += 4; const keys = []; for (let j = 0; j < cnt; j++, p += 4) { const f = b.readUInt16BE(p); keys.push([f >> 15, (f >> 14) & 1, f & 0x3FFF, b.readInt16BE(p + 2)]); } el.push([h >> 4, h & 15, keys]); }
    if (p > b.length) return null; return { first, last, el }; } catch (e) { return null; } }
// a room's setup file (asset 0x71C + map; gccube.c cubeList_fromFile + code_A5BC0.c code7AF80_initCubeFromFile): every NodeProp (20 bytes)
// and Prop (12 bytes) of every cube. Actors are NodeProps of category 6 (cube_spawnActors), spawned at their position, yaw and scale.
function setup(map) { const b = asset(0x71C + map); if (!b) return null; let p = 1, last = -1;
  const peek = e => { if (last === -1) { const v = b[p++]; if (v === e) return true; last = v; return false; } if (last === e) { last = -1; return true; } return false; };
  const words = n => { const o = []; for (let i = 0; i < n; i++) { o.push(b.readInt32BE(p)); p += 4; } return o; }; const nodes = [], list = []; let props = 0;
  if (!peek(1)) return null; const from = words(3), to = words(3);
  for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) { let g = 0;
    while (!peek(1)) { if (++g > 5000 || p >= b.length) return { nodes, props, list, broken: true };
      if (peek(0)) words(3); else if (peek(2)) words(3); else if (peek(3)) { let cnt = -1, other = false; if (peek(0xA)) cnt = b[p++]; else if (peek(6)) { cnt = b[p++]; other = true; }
        if (cnt >= 0 && peek(other ? 7 : 0xB)) for (let i = 0; i < cnt; i++, p += 20) { const q = b.subarray(p, p + 20), w = q.readUInt16BE(6), yw = q.readUInt32BE(12), u = q.readUInt32BE(16);
          nodes.push({ pos: [q.readInt16BE(0), q.readInt16BE(2), q.readInt16BE(4)], sel: w >> 7, cat: (w >> 1) & 63, bit0: w & 1, actor: q.readUInt16BE(8), marker: q[10], yaw: yw >>> 23, scale: yw & 0x7FFFFF, u31: u >>> 20, u19: (u >>> 8) & 0xFFF, p7: (u >>> 7) & 1, cube: [x, y, z], other, raw: q.toString('hex') }); }
        if (peek(8)) { const c2 = b[p++]; if (peek(9)) { for (let i = 0; i < c2; i++, p += 12) { const q = b.subarray(p, p + 12), f = q[11];   // Prop (prop.h): ModelProp or SpriteProp
          const pos = [q.readInt16BE(4), q.readInt16BE(6), q.readInt16BE(8)];
          if (f & 1) continue;   // actor prop: not in setup files
          if (f & 2) list.push({ kind: 'model', model: (q.readUInt16BE(0) >> 4) + 0x2D1, yaw: q[2] * 2, roll: q[3] * 2, pos, scale: q[10] / 100, cube: [x, y, z] });
          else { const w = q.readUInt32BE(0), h = q.readUInt16BE(10); list.push({ kind: 'sprite', sprite: (w >>> 20) + 0x572, scale: ((w >>> 2) & 0xFF) / 100, mirror: (w >>> 1) & 1, rgb: [(w >>> 16) & 7, (w >>> 13) & 7, (w >>> 10) & 7], pos, frame: h >>> 11, phase: (h >>> 6) & 31, cube: [x, y, z] }); } }
          props += c2; } } } } }
  return { nodes, props, list, from, to }; }
// BKSprite (structs.h, sprite.c sprite_getFramePtr, code_AEDA0.c): header 0x10 (frameCnt, type, -, -, world w, world h, anim bits), frame offsets,
// frames of 0x14 bytes (origin x, origin y, w, h, chunk count), a CI palette 8-aligned after it, chunks (x, y, w, h, pixels 8-aligned).
// Placed like func_80344138 + code_AEDA0: the frame origin at the position, w x h pixels spread over the header's world w x h, facing the camera.
function sprite(id) { const b = asset(id); if (!b || b.length < 0x14) return null; const n = b.readInt16BE(0), type = b.readInt16BE(2); if (n <= 0 || n > 64) return null;
  const c = b.readUInt32BE(12), base = 0x10 + 4 * n, al = x => (x + 7) & ~7, rgba16 = v => [((v >> 11) & 31) * 255 / 31 | 0, ((v >> 6) & 31) * 255 / 31 | 0, ((v >> 1) & 31) * 255 / 31 | 0, v & 1 ? 255 : 0];
  const nib = type & 1 ? 1 : type & 4 ? 2 : type & 0x40 ? 2 : type & 0x100 ? 2 : type & 0x400 ? 4 : type & 0x800 ? 8 : 0; if (!nib) return null;
  const frames = []; try { for (let f = 0; f < n; f++) { let p = base + b.readInt32BE(0x10 + 4 * f); const ox = b.readInt16BE(p), oy = b.readInt16BE(p + 2), w = b.readInt16BE(p + 4), h = b.readInt16BE(p + 6), cn = b.readInt16BE(p + 8);
    if (w <= 0 || h <= 0 || w > 512 || h > 512) return null; p += 0x14; let pal = null;
    if (type & 1) { p = al(p); pal = []; for (let k = 0; k < 16; k++) pal.push(rgba16(b.readUInt16BE(p + 2 * k))); p += 0x20; }
    else if (type & 4) { p = al(p); pal = []; for (let k = 0; k < 256; k++) pal.push(rgba16(b.readUInt16BE(p + 2 * k))); p += 0x200; }
    const out = Buffer.alloc(w * h * 4);
    for (let k = 0; k < cn; k++) { const cx = b.readInt16BE(p), cy = b.readInt16BE(p + 2), cw = b.readInt16BE(p + 4), ch = b.readInt16BE(p + 6); const d = al(p + 8);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = cx + x, Y = cy + y, i = y * cw + x; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; let px;
        if (type & 1) { const v = b[d + (i >> 1)]; px = pal[i & 1 ? v & 15 : v >> 4]; }
        else if (type & 4) px = pal[b[d + i]];
        else if (type & 0x40) { const v = b[d + i]; px = [v, v, v, v]; }
        else if (type & 0x100) { const v = b[d + i], q = (v >> 4) * 17; px = [q, q, q, (v & 15) * 17]; }
        else if (type & 0x400) px = rgba16(b.readUInt16BE(d + 2 * i)); else px = [b[d + 4 * i], b[d + 4 * i + 1], b[d + 4 * i + 2], b[d + 4 * i + 3]];
        out.set(px, 4 * (Y * w + X)); }
      p = d + (cw * ch * nib >> 1); }
    frames.push({ ox, oy, w, h, rgba: out.toString('base64') }); } } catch (e) { return null; }
  // touch radius (code_A5BC0.c func_80331D20 / func_80332220): half the larger side of frame 0's box (frame header 0xC..0x12) in world units
  const f0 = base + b.readInt32BE(0x10), ww = b.readInt16BE(8), wh = b.readInt16BE(10), fw = b.readInt16BE(f0 + 4), fh = b.readInt16BE(f0 + 6);
  const ex = Math.trunc((b.readInt16BE(f0 + 16) - b.readInt16BE(f0 + 12) + 1) * ww / fw), ey = Math.trunc((b.readInt16BE(f0 + 18) - b.readInt16BE(f0 + 14) + 1) * wh / fh), m = Math.max(ex, ey);
  return { type, ww, wh, rad: (m <= 0 ? 1 : m) * 0.5, anim: [c >>> 28, (c >>> 25) & 7, (c >>> 23) & 3, (c >>> 21) & 3], frames }; }
return { asset, model, anim, setup, sprite, count: NA }; }
function romPath(ROOT) { const path = require('path'); try { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); return (c.PAL && c.PAL.rom) || (c.NTSC && c.NTSC.rom) || ''; } catch (e) { return ''; } }
module.exports = { open, romPath };
