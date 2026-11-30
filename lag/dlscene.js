// Claude 2026-11-20: what the map model draws from a camera pose, read from a savestate's RAM (PAL): geo layout walk (modelRender.c) + F3DEX display
// lists -> screen pixels per render class. node dlscene.js <views.csv> [out.csv]
const path = require('path'), fs = require('fs'); const B = path.join(__dirname, '..'); const ST = require(path.join(B, 'bkstate.js'));
const ROM = process.env.BK_ROM || path.join(B, '..', 'roms', 'banjo.eu.pal.z64'); const MAPMODEL = 0x382D20;
const W = 292, H = 216, FOVY = 40, ASPECT = 1.35185182; let NEAR = 30;
const rams = {}; const OBJFAR = +(process.env.OBJFAR || 4000);
// models that are not in memory (the game only loads an object's model once it has been drawn) come from the ROM's asset table: ROM 0x5E90 = count,
// then 8 bytes per asset { offset, compressed flag }; compressed files are 0x1172 + length + raw deflate
let ROMBUF = null; const ASSETS = {};
function assetModel(id) { if (id in ASSETS) return ASSETS[id]; try { if (!ROMBUF) { ROMBUF = fs.readFileSync(ROM); if (ROMBUF[0] === 0x37) ROMBUF.swap16(); }
    const T = 0x5E90, n = ROMBUF.readInt32BE(T); if (id < 0 || id + 1 >= n) return ASSETS[id] = null; const base = T + 8 + 8 * n, o = ROMBUF.readInt32BE(T + 8 + 8 * id), o2 = ROMBUF.readInt32BE(T + 8 + 8 * (id + 1)), comp = ROMBUF.readInt16BE(T + 8 + 8 * id + 4) & 1;
    let b = ROMBUF.subarray(base + o, base + o2); if (!b.length) return ASSETS[id] = null; if (comp) b = require('zlib').inflateRawSync(b.subarray(6));
    return ASSETS[id] = (b.length > 0x38 && b.readUInt32BE(0) === 0xB) ? Buffer.from(b) : null; } catch (e) { return ASSETS[id] = null; } }
const CONSOLE = process.env.BK_LAGMAP || path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap');   /* console memory copies (sc64_pal_ramdump.py): the scene the console really had */
function scene(mapHex) { if (rams[mapHex] !== undefined) return rams[mapHex]; const cf = path.join(CONSOLE, (process.env.RAMTAG || 'c2') + '-ram-' + mapHex + '.bin'); const f = path.join(B, 'states', 'room-' + mapHex + '.State');
  let ram, src = 'console'; if (!process.env.NOCONSOLE && fs.existsSync(cf)) { ram = Buffer.alloc(0x800000); fs.readFileSync(cf).copy(ram); const p = ram.readUInt32BE(MAPMODEL + 0x18) & 0x7FFFFF; if (!p || ram.readUInt32BE(p) !== 0xB) ram = null; /* a copy taken while the heap was moving */ }
  if (!ram) { src = 'emulator'; if (fs.existsSync(f)) ram = ST.read(f, ROM).ram; else return rams[mapHex] = null; }
  return rams[mapHex] = sceneFromRam(ram, src); }
// everything the lag model needs from one moment's game memory (PAL): the map's two models, the objects with a loaded model, the sky, Banjo
function sceneFromRam(ram, src) { const u = (a) => ram.readUInt32BE(a & 0x7FFFFF); const models = [];
  for (const [nm, off] of [['opa', 0x18], ['xlu', 0x1C]]) { const p = u(MAPMODEL + off) & 0x7FFFFF; if (!p || ram.readUInt32BE(p) !== 0xB) continue; models.push({ nm, p }); }
  const A = ST.ADDR.PAL, i16 = (a) => ram.readInt16BE(a & 0x7FFFFF), u16 = (a) => ram.readUInt16BE(a & 0x7FFFFF), i32 = (a) => ram.readInt32BE(a & 0x7FFFFF), fl32 = (a) => ram.readFloatBE(a & 0x7FFFFF); const isP = (p) => p > 0x80000400 && p < 0x807FFF00; const objs = [];
  const C = A.cubeList, cp = u(C), cnt = i32(C + 40), arr = u(A.actorArr), mc = u(A.modelCache), pm = u(A.propModels), me = u(A.playerMarker);
  const okm = (mp) => isP(mp) && u(mp) === 0xB;
  // vertex list header: + 0x12 size about its own centre (draw distance), + 0x16 size about the origin (frustum test)
  const norms = (mp, buf) => { const R = buf || ram, b = buf ? 0 : (mp & 0x7FFFFF), v = b + R.readInt32BE(b + 0x10); return [Math.abs(R.readInt16BE(v + 0x12)) || 100, Math.abs(R.readInt16BE(v + 0x16)) || 300]; };
  const cube = (a) => { if (!isP(a)) return; const cw = u(a) | 0, n2 = (cw >>> 5) & 0x3F, p2 = u(a + 8); if (!n2 || !isP(p2)) return; const cxyz = [cw >> 27, (cw << 5) >> 27, (cw << 10) >> 27];   /* the cube's place in the 1000-unit grid; x = -16: a cube that is always drawn */
    for (let k = 0; k < n2; k++) { const b = p2 + 12 * k, fl = u16(b + 10), w0 = u(b), pos = [i16(b + 4), i16(b + 6), i16(b + 8)];
      if (fl & 1) { const m = w0; if (!isP(m) || m === me || !(fl & 2)) continue; const m14 = u(m + 0x14), m2c = u(m + 0x2C); const act = arr + 8 + (m2c >>> 21) * 0x180; if (u(act) !== m) continue; const mp = u(mc + 20 * ((u(act + 0x44) >>> 14) & 0x3FF)); let buf = null; if (!okm(mp)) { if (process.env.NOROMMODELS) continue; buf = assetModel((u16(m + 0x3E) >>> 2) & 0x1FFF); if (!buf) continue; }
        const scl = fl32(act + 0x128) || 1, nr = norms(mp, buf), a58 = u(act + 0x58), a44 = u(act + 0x44), a124 = u(act + 0x124), m40 = u(m + 0x40), info = u(act + 0x12C), dd = isP(info) ? u16(info + 0x1A) : 0, mid = (m14 >>> 11) & 0x3FF; if (mid === 0x32) continue;   /* 0x32 = Banjo's shadow: drawn its own way, a few pixels */
        // code_A5BC0.c __marker_draw: drawn when these three flags allow; 3700 units at most unless the marker says otherwise; the actor's own draw distance (x / 1024)
        objs.push({ kind: 'act' + mid.toString(16), buf, mb: buf ? 0 : mp & 0x7FFFFF, pos: [fl32(act + 4), fl32(act + 8), fl32(act + 12)], yaw: m14 >>> 23, scale: scl, rad: nr[1] * scl, loc: nr[0] * scl, cube: cxyz, shown: (fl & 0x10) ? 1 : 0,
          draw: ((a124 & 0x80) && !(a44 & 8) && (a58 & 1)) ? 1 : 0, frust: (a58 & 4) ? 1 : 0, far: ((a58 & 4) && !(m40 & 0x800000) && !(m40 & 0x200000)) ? 3700 : 30000, pct: dd ? dd / 1024 : ((m40 & 0x200000) ? 2 : 1) }); }
      else if (fl & 2) { const idx = w0 >>> 20, mp = isP(pm) ? u(pm + 12 * idx) : 0; let buf = null; if (!okm(mp)) { if (process.env.NOROMMODELS) continue; buf = assetModel(idx + 0x2D1); if (!buf) continue; } const scl = (fl >>> 8) / 100, nr = norms(mp, buf); objs.push({ kind: 'prop', buf, mb: buf ? 0 : mp & 0x7FFFFF, pos, yaw: ((w0 >>> 8) & 0xFF) * 2, scale: scl, rad: nr[1] * scl, loc: nr[0] * scl, cube: cxyz, shown: (fl & 0x10) ? 1 : 0, draw: 1, frust: 1, far: 3700, pct: 1 }); } } };
  if (isP(cp) && cnt > 0 && cnt < 40000) { for (let i = 0; i < cnt; i++) cube(cp + 12 * i); cube(u(C + 0x40)); }
  // the sky (gc/sky.c gcSky = { sky info, 3 models, 3 model bins, timer }): found by its shape in the bss after the prop lists; drawn around the camera
  const sky = []; for (let a = 0x382D60; a < 0x383200; a += 4) { const si = u(a); if (si < 0x8036B000 || si > 0x8036D000) continue; const bins = [u(a + 16), u(a + 20), u(a + 24)]; if (!bins.every(p => p === 0 || okm(p)) || !okm(bins[0])) continue;
    for (let k = 0; k < 3; k++) if (okm(bins[k])) sky.push({ mb: bins[k] & 0x7FFFFF, scale: fl32(si + 4 + 12 * k + 4) || 1 }); break; }
  const bj = u(0x37CAB0); const banjo = okm(bj) ? { mb: bj & 0x7FFFFF, scale: fl32(0x37CABC) || 1 } : null;   /* Banjo's own model (ba/model.c baModelBin, PAL 0x8037CAB0; scale + 0xC) */
  return { ram, src, models, objs, sky, banjo, map: ram.readUInt32BE(0x383FB4) & 0xFF, scale: ram.readFloatBE(MAPMODEL + 0x30) || 1 }; }
// Which optional parts of a room model the game draws (geo layout command 0xC SELECTOR; core2/mapModel.c mapModel_opa_draw). A part not named here is not drawn.
// Flag-dependent ones use the state of a fresh file. fp = first-person view.
function mapSelectors(map, fp) { const M = { 0x01: { 1: 0, 2: 1 }, 0x12: { 1: 0, 2: 1, 5: 0 }, 0x14: { 5: fp ? 1 : 0 }, 0x0E: { 1: 1, 5: 1 }, 0x47: { 1: 2, 5: 2 }, 0x48: { 1: 3, 5: 3 }, 0x30: { 1: 4, 5: 4 }, 0x4A: { 1: 5, 5: 5 }, 0x4B: { 1: 6, 5: 6 }, 0x4C: { 1: 7, 5: 7 }, 0x4D: { 1: 8, 5: 8 },
    0x5E: { 1: 1, 2: 0 }, 0x5F: { 1: 1, 2: 0 }, 0x60: { 1: 1, 2: 0 }, 0x61: { 1: 0, 2: 1 }, 0x1D: { 1: 1 }, 0x7C: { 5: 1 }, 0x89: { 5: 1 }, 0x8A: { 5: 1 }, 0x8C: { 5: 1 }, 0x91: { 5: 1 }, 0x82: { 4: 1, 5: 1, 6: 1 }, 0x83: { 4: 1, 5: 1, 6: 1 }, 0x84: { 4: 1, 5: 1, 6: 1 }, 0x93: { 4: 1, 5: 1, 6: 0 } };
  return M[map] || {}; }
function clip(poly, f) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]); } } return out; }
function evalView(mapHex, cam, pitch, yaw, player) { const S = typeof mapHex === 'string' ? scene(mapHex) : mapHex; if (!S) return null; const ram = S.ram; const p = pitch * Math.PI / 180, y = yaw * Math.PI / 180;
  const fwd = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], right = [Math.cos(y), 0, -Math.sin(y)];
  const up = [fwd[1] * right[2] - fwd[2] * right[1], fwd[2] * right[0] - fwd[0] * right[2], fwd[0] * right[1] - fwd[1] * right[0]].map(v => -v); const upv = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  const ty = Math.tan(FOVY * Math.PI / 360), tx = ty * ASPECT; const sc = S.scale;
  let XF = null;   /* { pos, yaw (deg), scale } of the model being drawn; null = the map (scale only) */
  const toWorld = (v) => { if (!XF) return [v[0] * sc, v[1] * sc, v[2] * sc]; const a = XF.yaw * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), x = v[0] * XF.scale, yy = v[1] * XF.scale, z = v[2] * XF.scale; return [XF.pos[0] + x * c + z * sn, XF.pos[1] + yy, XF.pos[2] - x * sn + z * c]; };
  const toView = (v0) => { const v = toWorld(v0); const d = [v[0] - cam[0], v[1] - cam[1], v[2] - cam[2]]; return [d[0] * right[0] + d[1] * right[1] + d[2] * right[2], d[0] * upv[0] + d[1] * upv[1] + d[2] * upv[2], d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]]; };
  const boxIn = (mn, mx) => { const cs = []; for (let i = 0; i < 8; i++) cs.push(toView([i & 1 ? mx[0] : mn[0], i & 2 ? mx[1] : mn[1], i & 4 ? mx[2] : mn[2]].map(v => v))); 
    const txc = 45.168514251708984 / 89.21774;   /* the game's own side planes (core1/viewport.c) are a little wider than the picture */
    for (const f of [q => q[2] * txc - q[0], q => q[2] * txc + q[0], q => q[2] * ty - q[1], q => q[2] * ty + q[1]]) if (cs.every(q => f(q) < 0)) return false; return true; };
  const res = {}; const add = (k, a, sgn) => { const r = res[k] || (res[k] = { pos: 0, neg: 0, n: 0, ras: 0, wr: 0 }); if (sgn > 0) r.pos += a; else r.neg += a; r.n++; return r; }; let unk = {};
  // a real z-buffer at the game's picture size: per class, pixels the RDP goes over (ras) and pixels that pass the depth test and are written (wr).
  // zmode 0 = no depth (sky), 1 = compare + update (solid and the room's own see-through parts), 2 = compare only
  const zb = new Float32Array(W * H).fill(Infinity);
  const raster = (poly, r, zmode) => { const P = poly.map(q => [(q[0] / (q[2] * tx) * 0.5 + 0.5) * W, (0.5 - q[1] / (q[2] * ty) * 0.5) * H, 1 / q[2]]);
    for (let i = 1; i + 1 < P.length; i++) { const A0 = P[0], A1 = P[i], A2 = P[i + 1]; const den = (A1[0] - A0[0]) * (A2[1] - A0[1]) - (A2[0] - A0[0]) * (A1[1] - A0[1]); if (den === 0) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A0[0], A1[0], A2[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A0[0], A1[0], A2[0]))), y0 = Math.max(0, Math.floor(Math.min(A0[1], A1[1], A2[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A0[1], A1[1], A2[1])));
      for (let y = y0; y <= y1; y++) { const py = y + 0.5; for (let x = x0; x <= x1; x++) { const px = x + 0.5;
          const w1 = ((px - A0[0]) * (A2[1] - A0[1]) - (A2[0] - A0[0]) * (py - A0[1])) / den, w2 = ((A1[0] - A0[0]) * (py - A0[1]) - (px - A0[0]) * (A1[1] - A0[1])) / den, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          r.ras++; if (zmode === 0) { r.wr++; continue; } const z = 1 / (w0 * A0[2] + w1 * A1[2] + w2 * A2[2]); const k = y * W + x; if (z < zb[k]) { r.wr++; if (zmode === 1) zb[k] = z; } } } } };
  let ZMODE = 1; const STAT = { tris: 0, vtx: 0, cmds: 0, loads: 0, texels: 0 };   /* everything the RSP is handed, on screen or not */
  const drawModel = (mb, tagName, xf) => { const M = { nm: tagName }; const R = (xf && xf.buf) || ram; const i16 = (a) => R.readInt16BE(a), u32 = (a) => R.readUInt32BE(a), i32 = (a) => R.readInt32BE(a), f32 = (a) => R.readFloatBE(a);
    const gt = R.readInt16BE(mb + 0xA) & 6;   /* geo type: 2 = mip-mapped (two-cycle) textures, 4 = environment mapped */
    const geo = mb + i32(mb + 4), gfx = mb + i32(mb + 0xC) + 8, vtx = mb + i32(mb + 0x10) + 0x18, cao = i32(mb + 0x20); const dls = [];
    // camera areas the camera is inside (cameraAreaList_updateInBoundsFlag)
    const inArea = []; if (cao) { const ca = mb + cao, n = R[ca]; const sp = cam.map(v => Math.trunc(v / sc)); for (let k = 0; k < n; k++) { const b = ca + 2 + 14 * k; inArea[k] = [0, 1, 2].every(j => i16(b + 2 * j) <= sp[j] && sp[j] <= i16(b + 6 + 2 * j)); } }
    let guard = 0; XF = xf; const SEL = xf ? (xf.sel || {}) : Object.assign({ _known: 1 }, M.nm === 'xlu' ? (S.map === 0x1D ? { 1: 1 } : {}) : mapSelectors(S.map, !player));   /* the game clears the choices after every model */
    const walk = (a) => { for (;;) { if (++guard > 200000) return; const c = u32(a), nx = i32(a + 4);
        if (c === 3) dls.push(i16(a + 8)); else if (c === 7) dls.push(i16(a + 10));
        else if (c === 6) walk(a + i32(a + 8));
        else if (c === 0) { const bo = i16(a + 8); if (bo) walk(a + bo); }
        else if (c === 1) { const p1 = [f32(a + 8), f32(a + 12), f32(a + 16)], p2 = [f32(a + 20), f32(a + 24), f32(a + 28)], fl = i16(a + 32), b1 = i16(a + 34), b2 = i32(a + 36);
          const w1 = toWorld(p1), w2 = toWorld(p2); const r1 = [w1[0] - cam[0], w1[1] - cam[1], w1[2] - cam[2]], d = [w2[0] - w1[0], w2[1] - w1[1], w2[2] - w1[2]]; const dot = -(d[0] * r1[0] + d[1] * r1[1] + d[2] * r1[2]);
          if (fl & 1) { if (dot >= 0 && b2) walk(a + b2); else if (dot < 0 && b1) walk(a + b1); } else if (dot >= 0) { if (b1) walk(a + b1); if (b2) walk(a + b2); } else { if (b2) walk(a + b2); if (b1) walk(a + b1); } }
        else if (c === 8) { const mx = f32(a + 8), mn = f32(a + 12), pp = [f32(a + 16), f32(a + 20), f32(a + 24)], bo = i32(a + 28); if (bo) { const wp = toWorld(pp); const dd = Math.hypot(wp[0] - cam[0], wp[1] - cam[1], wp[2] - cam[2]); if (mn < dd && dd <= mx) walk(a + bo); } }
        else if (c === 0xD) { const mn = [i16(a + 8), i16(a + 10), i16(a + 12)], mx = [i16(a + 14), i16(a + 16), i16(a + 18)], bo = i16(a + 20); if (bo && boxIn(mn, mx)) walk(a + bo); }
        else if (c === 0xE) { const bo = i16(a + 16); if (bo) walk(a + bo); }
        else if (c === 0xF) { const bo = i16(a + 8), n = R[a + 10], fl = R[a + 11]; let found = false; for (let k = 0; k < n; k++) if (inArea[R[a + 12 + k]]) found = true; if (((!found && (fl & 1)) || (found && (fl & 2))) && bo) walk(a + bo); }
        else if (c === 0xC) { const n = i16(a + 8), ix = i16(a + 10); const sl = ix ? (SEL[ix] | 0) : 0; if (sl > 0) { if (sl <= n) walk(a + i32(a + 12 + 4 * (sl - 1))); } else if (sl < 0) { let m = -sl; for (let k = 0; k < n; k++, m >>= 1) if (m & 1) walk(a + i32(a + 12 + 4 * k)); } else if (xf && !SEL._known) unk.sel = (unk.sel | 0) + 1; }
        else if (c === 2 || c === 5 || c === 4 || c === 9 || c === 0xA || c === 0xB || c === 0x10) { if (c === 2) { const bo = R[a + 8]; if (bo) walk(a + bo); } }
        else { unk['cmd' + c] = 1; return; }
        if (!nx) return; a += nx; } };
    if (xf) inArea.length = 0; walk(geo);
    // run the display lists
    const st = { rm: -1, cyc: 1, geom: 0x2000, tex: 1 }; const cache = new Array(64).fill(null);
    const tri = (i0, i1, i2) => { STAT.tris++; const a = cache[i0], b = cache[i1], c = cache[i2]; if (!a || !b || !c) return; let poly = [a, b, c];
      poly = clip(poly, q => q[2] - NEAR); if (poly.length < 3) return; poly = clip(poly, q => q[2] * tx - q[0]); poly = clip(poly, q => q[2] * tx + q[0]); poly = clip(poly, q => q[2] * ty - q[1]); poly = clip(poly, q => q[2] * ty + q[1]); if (poly.length < 3) return;
      let ar = 0; for (let i = 0; i < poly.length; i++) { const q = poly[i], r = poly[(i + 1) % poly.length]; const ux = q[0] / (q[2] * tx), uy = q[1] / (q[2] * ty), vx = r[0] / (r[2] * tx), vy = r[1] / (r[2] * ty); ar += ux * vy - vx * uy; }
      ar *= 0.5 * (W / 2) * (H / 2); if (ar === 0) return; const cull = (st.geom & 0x3000) >> 12; const rr = add(M.nm + ':rm' + st.rm + ':c' + st.cyc + ':k' + cull + ':t' + st.tex + ':g' + gt, Math.abs(ar), ar);
      if (!process.env.NORASTER && (cull === 0 || (cull === 2 && ar > 0) || (cull === 1 && ar < 0))) raster(poly, rr, ZMODE); };
    const run = (idx, depth) => { let a = gfx + 8 * idx; for (let n = 0; n < 100000; n++, a += 8) { const w0 = u32(a), w1 = u32(a + 4), op = w0 >>> 24; STAT.cmds++;
        if (op === 0xB8) return; if (op === 0x04) { const v0 = ((w0 >>> 16) & 0xFF) >> 1, nn = (w0 >>> 10) & 0x3F, seg = w1 >>> 24, off = w1 & 0xFFFFFF; STAT.vtx += nn; if (seg === 1) for (let k = 0; k < nn; k++) { const b = vtx + off + 16 * k; cache[v0 + k] = toView([i16(b), i16(b + 2), i16(b + 4)]); } else unk.vseg = seg; }
        else if (op === 0xBF) tri(((w1 >>> 16) & 0xFF) >> 1, ((w1 >>> 8) & 0xFF) >> 1, (w1 & 0xFF) >> 1);
        else if (op === 0xB1) { tri(((w0 >>> 16) & 0xFF) >> 1, ((w0 >>> 8) & 0xFF) >> 1, (w0 & 0xFF) >> 1); tri(((w1 >>> 16) & 0xFF) >> 1, ((w1 >>> 8) & 0xFF) >> 1, (w1 & 0xFF) >> 1); }
        else if (op === 0xB5) { const q = [(w1 >>> 24) >> 1, ((w1 >>> 16) & 0xFF) >> 1, ((w1 >>> 8) & 0xFF) >> 1, (w1 & 0xFF) >> 1]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
        else if (op === 0x06) { const seg = w1 >>> 24, off = w1 & 0xFFFFFF; if (seg === 3) st.rm = off >> 3; else if (seg === 0 || seg === 0x80) { /* absolute: not in the model */ unk.absdl = 1; } else unk['dlseg' + seg] = (unk['dlseg' + seg] | 0) + 1; if ((w0 >>> 16) & 0xFF) return; }
        else if (op === 0xB7) st.geom |= w1; else if (op === 0xB6) st.geom &= ~w1;
        else if (op === 0xBA) { const sh = (w0 >>> 8) & 0xFF; if (sh === 20) st.cyc = (w1 >>> 20) & 3; }
        else if (op === 0xB9) { const sh = (w0 >>> 8) & 0xFF; if (sh === 3) st.rm = 'L' + (w1 >>> 0).toString(16); }
        else if (op === 0xBB) st.tex = w0 & 0xFF ? 1 : 0;
        else if (op === 0xF3 || op === 0xF0 || op === 0xF4) { STAT.loads++; if (op === 0xF3) STAT.texels += ((w1 >>> 12) & 0xFFF) + 1; }   /* texture loads: the RDP does them whether or not the triangles end up on screen */
        else if (op === 0xBE) { const v0 = (w0 & 0xFFFF) >> 1, vn = (w1 & 0xFFFF) >> 1; let all = [true, true, true, true, true]; for (let k = v0; k <= vn && k < 64; k++) { const q = cache[k]; if (!q) continue; if (!(q[2] < NEAR)) all[0] = false; if (!(q[0] > q[2] * tx)) all[1] = false; if (!(q[0] < -q[2] * tx)) all[2] = false; if (!(q[1] > q[2] * ty)) all[3] = false; if (!(q[1] < -q[2] * ty)) all[4] = false; } if (all.some(v => v)) return; } } };
    XF = xf; for (const d of dls) run(d, 0); XF = null; if (!xf) res['_' + M.nm + '_dls'] = { pos: dls.length, neg: 0, n: 0, list: dls.slice() }; };
  ZMODE = 0; NEAR = 5;   /* gc/sky.c draws the sky with the near plane at 5 (a small dome around the camera) */
  if (!process.env.NOSKY) for (const k of S.sky) drawModel(k.mb, 'sky', { pos: cam, yaw: 0, scale: k.scale }); NEAR = 30;
  ZMODE = 1; for (const M of S.models) if (M.nm === 'opa') drawModel(M.p, M.nm, null);
  // objects: model props and actors with a loaded model (rest pose; pitch / roll ignored), from the room's cubes
  // gccube.c + code_A5BC0.c + modelRender_draw: a cube is drawn when it is within 4 cubes and 4000 units of the camera and its box touches the view; then per object the
  // "shown" flag, the actor's flags, the distance limit (3700; small things further than 4000 only up to 50 x their size) and a sphere-in-view test.
  const vw = (d) => [d[0] * right[0] + d[1] * right[1] + d[2] * right[2], d[0] * upv[0] + d[1] * upv[1] + d[2] * upv[2], d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]];
  const PL = [q => -0.8921774 * q[0] - 0.45168514 * q[2], q => 0.8921774 * q[0] - 0.45168514 * q[2], q => 0.93969261 * q[1] - 0.34202011 * q[2], q => -0.93969261 * q[1] - 0.34202011 * q[2]];   /* how far outside each side plane */
  const camC = cam.map(v => Math.floor(v / 1000)); const cubeOk = new Map();
  const cubeSeen = (c) => { if (c[0] === -16) return true; const k = c.join(','); if (cubeOk.has(k)) return cubeOk.get(k); let ok = c.every((v, j) => Math.abs(v - camC[j]) <= 4);
    if (ok) { const ctr = c.map((v, j) => v * 1000 + 500 - cam[j]); if (ctr[0] * ctr[0] + ctr[1] * ctr[1] + ctr[2] * ctr[2] > 1.6e7) ok = false; }
    if (ok) { const cs = []; for (let i = 0; i < 8; i++) cs.push(vw(c.map((v, j) => v * 1000 - 150 + ((i >> j) & 1) * 1300 - cam[j]))); if (PL.some(f => cs.every(q => f(q) >= 0))) ok = false; } cubeOk.set(k, ok); return ok; };
  if (!process.env.NOOBJ) for (const o of S.objs) { if (!o.shown || !o.draw || !cubeSeen(o.cube)) continue; const d = [o.pos[0] - cam[0], o.pos[1] - cam[1], o.pos[2] - cam[2]], dist = Math.hypot(d[0], d[1], d[2]);
    let far = o.far; if (dist >= 4000 && o.loc * o.pct * 50 < far) far = o.loc * o.pct * 50; if (far <= dist) continue; if (o.frust) { const q = vw(d); if (PL.some(f => f(q) >= o.rad)) continue; }
    drawModel(o.mb, o.kind, { pos: o.pos, yaw: o.yaw, scale: o.scale, buf: o.buf }); }
  if (player && S.banjo && !process.env.NOBANJO) drawModel(S.banjo.mb, 'banjo', { pos: [player.pos[0], player.pos[1] + 2, player.pos[2]], yaw: player.yaw, scale: S.banjo.scale });   /* rest pose: about the right size on screen */
  ZMODE = 2; for (const M of S.models) if (M.nm !== 'opa') drawModel(M.p, M.nm, null);
  res._unk = unk; res._stat = STAT; return res; }
module.exports = { evalView, scene, sceneFromRam, W, H };
if (require.main === module) { const f = process.argv[2]; const L = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/); const Hd = L[0].split(','); const rows = L.slice(1).map(l => { const c = l.split(','), o = {}; Hd.forEach((h, i) => o[h] = c[i]); return o; });
  const out = []; for (const r of rows) { const pit = +r.cam_pitch > 180 ? +r.cam_pitch - 360 : +r.cam_pitch; const c = evalView(r.map, [+r.cam_x, +r.cam_y, +r.cam_z], pit, +r.cam_yaw, +r.fp ? null : { pos: [+r.x, +r.y, +r.z], yaw: +r.yaw }); if (!c) { console.log(r.map, r.view, 'no savestate'); continue; }
    const scr = W * H; const keys = Object.keys(c).filter(k => k[0] !== '_'); const draw = r.draw_med || '';
    console.log(r.map, r.view.padEnd(6), 'draw', draw, '|', keys.map(k => k + ' ' + (c[k].pos / scr).toFixed(2) + '/' + (c[k].neg / scr).toFixed(2) + ' n' + c[k].n).join(' | '), '| dls', c._opa_dls ? c._opa_dls.pos : 0, c._xlu_dls ? c._xlu_dls.pos : 0, JSON.stringify(c._unk));
    out.push({ map: r.map, view: r.view, src: scene(r.map).src, stat: c._stat, draw: +draw, cpu: +r.cpu_med, fp: +r.fp, cls: Object.fromEntries(keys.map(k => [k, [c[k].pos / scr, c[k].neg / scr, c[k].n, c[k].ras / scr, c[k].wr / scr]])) }); }
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out)); }
