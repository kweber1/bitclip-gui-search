// spline.js -- Claude 2026-11-30: the game's paths ("glspline": src/core2/code_B9770.c and code_9C170.c). Actors spawned on a path follow it
// instead of running their own code (code_9E370.c actor loop: marker->unk2C_2 -> update2 = actor_update_func_80326224 -> func_80343DEC).
//   build(nodes)            the room's paths from its setup nodes (tools/bkasset.js setup(): u31 = node id, u19 = next id, bit0 = key node,
//                           raw = the node's 20 bytes): func_803411B0. A path = Catmull-Rom points + key nodes sorted by their place t.
//   attach(paths, nodes, a) the path and place an actor spawned at setup node a gets (gccube.c func_803055E0)
//   step(A, P, env)         one update of an actor on a path (func_80343D50 / func_803438E0 / func_803431D0 / func_803422D4)
// Key nodes change the speed (or set it from a time to the next key node), wait, start an animation (lookup_getAnimAssetId), face the
// path / a fixed yaw and pitch / Banjo, turn smoothly, reverse, play the path's animation once or looped, or jump to another key node.
// Not modelled: music and sounds, dialogs, map flags; the hide / show keys change only whether the actor is drawn.
(function (root) {
const F = Math.fround;
const ANIM = [0x1,0x2,0x3,0x4,0x5,0x6,0x7,0x8,0x9,0xa,0x29e,0xc,0xd,0xe,0x29f,0x10,0x11,0x12,0x13,0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1b,0x1c,0x1d,0x1e,0x1f,0x20,0x21,0x22,0x23,0x291,0x292,0x29b,0x24,0x29d,0x2b2,0x25,0x26,0x27,0x2b8,0x2b9,0x2a,0x2b,0x2c,0x2d,0xfffe,0x2f,0x295,0x31,0x32,0x33,0x34,0x35,0x36,0x37,0x38,0x39,0x3a,0x3b,0x3c,0x3d,0x3e,0x3f,0x40,0x41,0x42,0x43,0x44,0x45,0x46,0x47,0x48,0x49,0x4a,0x4b,0x4c,0x4d,0x4e,0x4f,0x50,0x51,0x52,0x53,0x54,0x55,0x56,0x57,0x58,0x59,0x5a,0x5b,0x5c,0x5d,0x5e,0x5f,0x60,0x61,0x62,0x63,0x64,0x65,0x20d,0x20e,0x20f,0x210,0x6a,0x6b,0x6c,0x6d,0x6e,0x6f,0x70,0x71,0x72,0x73,0x74,0x75,0x76,0x294,0x8f,0x90,0x293,0x78,0x79,0x7a,0x7b,0x7c,0x7d,0x7e,0x7f,0x80,0x81,0x82,0x83,0x84,0x85,0x8f,0x8f,0x8f,0x8f,0x8f,0x8f,0x8c,0x8e,0x8d,0x91,0x93,0x98,0x161,0x15e,0xf9,0x10e,0x10f,0x15f,0x110,0x163,0x160,0x296,0x1b7,0xae,0x9d,0xad,0x1b8,0x1b9,0x1ba,0x13a,0x13b,0x139,0x13d,0x13c,0x1bb,0x1bc,0x1bd,0x1be,0x1bf,0x1c0,0xfffe,0x1c2,0x1c3,0x1c4,0x1c5,0x1c6,0x1c7,0x1c8,0x1c9,0x1ca,0x1cb,0x1cc,0x1cd,0x1ce,0x1cf,0x1d0,0x1d1,0x1d2,0x1d3,0x1d4,0x1d5,0x2a0,0xfffe,0x1f8,0x1f9,0x1f7,0x1f5,0x1fa,0x1fb,0x1fc,0x1fd,0x1fe,0x1ff,0x200,0x201,0x202,0x204,0x205,0x206,0x207,0x208,0x209,0x20a,0x20b,0x20c,0x1c1,0x297,0x298,0x299,0x29a,0x29c,0x2ae,0x2af,0x2b0,0x2b1,0x2b3,0x2b4,0x2b5,0x2b6,0x2b7,0x2ba,0x2bb,0x2bc,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0xfffe,0x8f,0x90,0x92,0x94,0x95,0x96,0x97,0x99,0x9a,0x9b,0x9c,0x9d,0x9e,0x9f,0xa0,0xa1,0xa2,0xa3,0xa4,0xa5,0xa6,0xa7,0xa8,0xa9,0xaa,0xab,0xac,0xad,0xae,0xaf,0xb0,0xb1,0xb2,0xb3,0xb4,0xb5,0xb6,0xb7,0xb8,0xb9,0xba,0xbb,0xbc,0xbd,0xbe,0xbf,0xc0,0xc1,0xc2,0xc3,0xc4,0xc5,0xc6,0xc7,0xc8,0xc9,0xca,0xcb,0xcc,0xcd,0xce,0xcf,0xd0,0xd1,0xd2,0xd3,0xd4,0xd5,0xfffe,0xd7,0xd8,0xd9,0xda,0xdb,0xdc,0xdd,0xde,0xdf,0xe0,0xe1,0xe2,0xe3,0xe4,0xe5,0xe6,0xe7,0xe8,0xe9,0xea,0xeb,0xec,0xed,0xee,0xef,0xf0,0xf1,0xf2,0xf3,0xf4,0xf5,0xf6,0xf7,0xf8,0xf9,0xfa,0xfb,0xfc,0xfd,0xfe,0xff,0x100,0x101,0x102,0x103,0x104,0x105,0x106,0x107,0x108,0x109,0x10a,0x10b,0x10c,0x10d,0x10e,0x10f,0x110,0x111,0x112,0x113,0x114,0x115,0x116,0x117,0x118,0x119,0x11a,0x11b,0x11c,0x11d,0x11e,0x11f,0x120,0x121,0x122,0x123,0x124,0x125,0x126,0x127,0x128,0x129,0x12a,0x12b,0x12c,0x12d,0x12e,0x12f,0xffff];   // lookup.c sAnimAssetIds
let ACOS = null; try { if (typeof require !== 'undefined') ACOS = require('./bkcol.js').ml_acosf; } catch (e) { }
const acosf = x => ACOS ? ACOS(F(x)) : F(Math.acos(Math.max(-1, Math.min(1, x))) * 180 / Math.PI);
const norm360 = a => { a = F(a); while (a < 0) a = F(a + 360); while (a >= 360) a = F(a - 360); return a; };   // mlNormalizeAngle
const clamp01 = x => x < 0 ? 0 : 1 < x ? 1 : x;   // func_80340700(x, 0, 1)
const len3 = (a, b) => { const d0 = F(b[0] - a[0]), d1 = F(b[1] - a[1]), d2 = F(b[2] - a[2]); return F(Math.sqrt(F(F(F(d0 * d0) + F(d1 * d1)) + F(d2 * d2)))); };   // ml_vec3f_length(a, b)
// ---- the curve (func_80340BE4): x in [0, 1] over n points (flat [x, y, z, ...])
function evalAt(x, n, P) { const out = [0, 0, 0];
  if (n < 4) { const q = [P[0], P[1], P[2], P[0], P[1], P[2], P[3], P[4], P[5]].concat(n - 1 === 1 ? [P[3], P[4], P[5]] : [P[6], P[7], P[8]]); return evalAt(x, 4, q.map(F)); }   // copies to a 3 x 3 array and its overflow row
  const t2 = F(F(clamp01(F(x))) * (n - 1)); let a = Math.trunc(t2); if (a > n - 1) a = n - 1; const u = F(t2 - a);
  const cub = (p0, p1, p2, p3, base) => { const f3 = F(-0.5 * p0 + 1.5 * p1 + -1.5 * p2 + 0.5 * p3), f1 = F(1.0 * p0 + -2.5 * p1 + 2.0 * p2 + -0.5 * p3), f2 = F(-0.5 * p0 + 0.0 * p1 + 0.5 * p2 + 0.0 * p3);
    return F(1.0 * base + F(F(F(F(F(f3 * u) + f1) * u) + f2) * u)); };
  if (a === 0) { for (let k = 0; k < 3; k++) out[k] = cub(P[k], P[k], P[3 + k], P[6 + k], P[k]); return out; }   // the first interval: P0 doubled
  a--;
  if (a === n - 2) { for (let k = 0; k < 3; k++) out[k] = P[3 * (n - 1) + k]; return out; }
  const b = 3 * a;
  if (a === n - 3) { for (let k = 0; k < 3; k++) out[k] = cub(P[b + k], P[b + 3 + k], P[b + 6 + k], P[b + 6 + k], P[b + 3 + k]); return out; }   // the last interval: Pn doubled
  for (let k = 0; k < 3; k++) out[k] = cub(P[b + k], P[b + 3 + k], P[b + 6 + k], P[b + 9 + k], P[b + 3 + k]); return out; }
const at = (S, t) => evalAt(t < 0 ? 0 : 1 < t ? 1 : t, S.n, S.P);   // func_80323240
function loopStart(S) { const n = S.n, P = S.P, e = 3 * (n - 1); for (let i = 0; i < n - 1; i++) if (P[3 * i] === P[e] && P[3 * i + 1] === P[e + 1] && P[3 * i + 2] === P[e + 2]) return F(i / (n - 1)); return 1; }   // func_803237E8
// func_80323A48: the place `dist` along the curve from t (doubles as the game; wraps to loop start l when l < 1)
function advance(S, t, dist, l) { const n = S.n, P = S.P; if (dist === 0) return t; let acc = 0, h = 0.01; if (dist < 0) { dist = -dist; h = -h; }
  let cur = t, pA = evalAt(F(cur), n, P), pB, nx, d; let near;
  do { nx = cur + h;
    if (h > 0) { if (nx >= 1.0) { if (l === 1) { nx = l; pB = evalAt(F(nx), n, P); d = acc + len3(pA, pB); }
        else { nx += l; nx = nx - Math.trunc(nx); const e1 = evalAt(1, n, P), dD = [F(e1[0] - pA[0]), F(e1[1] - pA[1]), F(e1[2] - pA[2])]; const s0 = evalAt(F(l), n, P); pB = evalAt(F(nx), n, P); const dC = [F(pB[0] - s0[0]), F(pB[1] - s0[1]), F(pB[2] - s0[2])];
          for (let k = 0; k < 3; k++) dD[k] = F(Math.abs(dD[k]) + Math.abs(dC[k])); d = acc + F(Math.sqrt(F(F(F(dD[0] * dD[0]) + F(dD[1] * dD[1])) + F(dD[2] * dD[2])))); } }
      else { pB = evalAt(F(nx), n, P); d = acc + len3(pA, pB); } }
    else { if (l === 1) { if (nx < 0) nx = 0; pB = evalAt(F(nx), n, P); d = acc + len3(pA, pB); }
      else if (nx < l) { nx -= l; nx = nx - Math.trunc(nx); nx += 1.0; const s0 = evalAt(F(l), n, P), dD = [F(s0[0] - pA[0]), F(s0[1] - pA[1]), F(s0[2] - pA[2])]; const e1 = evalAt(1, n, P); pB = evalAt(F(nx), n, P); const dC = [F(pB[0] - e1[0]), F(pB[1] - e1[1]), F(pB[2] - e1[2])];
        for (let k = 0; k < 3; k++) dD[k] = F(Math.abs(dD[k]) + Math.abs(dC[k])); d = acc + F(Math.sqrt(F(F(F(dD[0] * dD[0]) + F(dD[1] * dD[1])) + F(dD[2] * dD[2])))); }
      else { pB = evalAt(F(nx), n, P); d = acc + len3(pA, pB); } }
    near = Math.abs(dist - d) < 0.1;
    if (d < dist || near) { acc = d; cur = nx; pA = pB; if (l === 1) { if (h > 0) { if (cur === l) break; } else if (cur === 0) break; } }
    else h *= 0.5;
  } while (!near && 1e-7 < Math.abs(h));
  return F(cur); }
const advTime = (S, t, speed, dt) => advance(S, t, F(dt * speed), loopStart(S));   // func_80323F74
function arcLen(S, a, b, step) { if (F(b - a) < 1e-6) return 0; let s = a, p = evalAt(s, S.n, S.P), L = 0;   // func_803232AC (f32)
  while (F(s + step) < b) { s = F(s + step); const q = evalAt(s, S.n, S.P); L = F(L + len3(p, q)); p = q; } const q = evalAt(b, S.n, S.P); return F(L + len3(p, q)); }
function tangent(S, t) { if (t + 0.0001 >= 1.0) t = F(t - 0.0001); const a = evalAt(t, S.n, S.P); const t2 = advance(S, t, 5, loopStart(S)); const b = evalAt(t2, S.n, S.P);   // func_8032417C -> [pitch, yaw]
  const dx = F(a[0] - b[0]), dy = F(a[1] - b[1]), dz = F(a[2] - b[2]); const ft2 = F(F(dx * dx) + F(dz * dz)), h = F(Math.sqrt(ft2)); let yaw = 0, pitch = 0;   // ml_horizontal_and_vertical_angles(b, a)
  if (h > 0.01) { yaw = acosf(F(dx / h)); if (dz < 0) yaw = F(180 - yaw); if (dx < 0) yaw = F(360 - yaw); }
  const dd = F(Math.sqrt(F(F(dy * dy) + ft2))); if (dd > 0.01) { pitch = acosf(F(dy / dd)); if (dy < 0) pitch = F(360 - pitch); }
  return [norm360(-pitch), yaw]; }
function placeOf(S, pos) { const n = S.n, P = S.P; for (let i = 0; i < n; i++) if (P[3 * i] === pos[0] && P[3 * i + 1] === pos[1] && P[3 * i + 2] === pos[2]) return F(i / (n - 1));   // func_803243D0
  const near = (mn, mx, step) => { mn = Math.max(0, mn); mx = Math.min(1, mx); let best = 1e8, bt = mn, s = mn; for (;;) { const q = at(S, s); const d = F(F(F(F(pos[0] - q[0]) ** 2) + F(F(pos[1] - q[1]) ** 2)) + F(F(pos[2] - q[2]) ** 2)); if (d < best) { best = d; bt = s; } if (s === mx) break; s = F(s + step); if (s > mx) s = mx; } return bt; };
  let st = F(0.01), t = near(0, 1, st); for (let k = 0; k < 4; k++) { const a = F(t - st), b = F(t + st); st = F((st / 10.0) * 2); t = near(a, b, st); }
  const d2 = q => (pos[0] - q[0]) ** 2 + (pos[1] - q[1]) ** 2 + (pos[2] - q[2]) ** 2; return d2(at(S, t)) < d2(at(S, 1)) ? t : 1; }
// ---- key nodes (Union_glspline): t0 (unkC bit 0 set: music / sounds / show-hide / jump) and t1 (speed, wait, animation, facing)
function key(raw, other) { const b = Buffer.from(raw, 'hex'); let w4 = b.readUInt32BE(4) >>> 0; const w8 = b.readUInt32BE(8) >>> 0, wC = b.readUInt32BE(12) >>> 0; let w10 = b.readUInt32BE(16) >>> 0;
  if (other && (w4 & 1) && !(wC & 1)) { w4 = (w4 & ~0x30000) >>> 0; w10 = (w10 & ~0x1E) >>> 0; }   // code7AF80_initCubeFromFile: OtherNode unk4_17 / unk10_4
  return { t: F(b.readFloatBE(0)), w4, w8, wC, w10, id: w10 >>> 20, dir: w10 & 1 }; }
function build(nodes) { const pn = nodes.filter(n => n.u31 > 0); if (!pn.length) return [];
  const N = Math.max(...pn.map(n => n.u31)) + 1; const D = []; for (let i = 0; i < N; i++) D.push({ next: -1, key: 0, pos: [0, 0, 0], hasPrev: 0, raw: null, other: false });
  for (const n of pn) D[n.u31] = { next: n.u19, key: n.bit0, pos: n.pos.slice(), hasPrev: 0, raw: n.raw, other: !!n.other };   // func_80307EA8 order: the last node with an id wins
  for (let i = 1; i < N; i++) { if (D[i].next >= N || D[i].next === -1) D[i].next = 0; }
  for (let i = 1; i < N; i++) if (D[i].next > 0) D[D[i].next].hasPrev = 1;
  for (let i = 1; i < N; i++) { const d = D[i]; if (d.key === 1 && (d.hasPrev !== 0 || d.next <= 0) && (d.hasPrev !== 1 || d.next <= 0) && (d.hasPrev !== 1 || d.next !== 0)) { d.next = -1; d.key = 0; } }   // a lone key node is removed
  const out = [];
  for (let s = 1; s < N; s++) { const d0 = D[s]; if (!(d0.next > 0 && d0.hasPrev === 0 && d0.key === 0)) continue;
    const seen = new Set(); let np = 1, nk = 0; for (let v = s; D[v].next !== 0 && !seen.has(v); v = D[v].next) { seen.add(v); if (D[v].key === 0) np++; else nk++; }
    const keys = []; for (let a = s, k = nk; k !== 0; a = D[a].next) if (D[a].key === 1) { const K = key(D[a].raw, D[a].other); K.path = out.length; keys.push(K); k--; }
    for (let ch = true; ch;) { ch = false; for (let i = 0; i + 1 < keys.length; i++) if (keys[i].t > keys[i + 1].t) { const x = keys[i]; keys[i] = keys[i + 1]; keys[i + 1] = x; ch = true; } }   // bubble sort by t
    const P = []; for (let v = s, k = np; k !== 0; v = D[v].next) if (!D[v].key) { P.push(F(D[v].pos[0]), F(D[v].pos[1]), F(D[v].pos[2])); k--; }
    out.push({ n: np, P, keys, start: s }); }
  return out; }
// the path an actor gets at spawn (func_803055E0): the path holding its position followed by its node's first point node, else any path
// holding its position; its place on it (func_803243D0)
function attach(paths, nodes, a) { if (!paths.length) return null; const byId = new Map(); for (const n of nodes) if (n.u31 > 0) byId.set(n.u31, n);
  let nd = byId.get(a.u31), first = true; while (nd && (first || nd.bit0 === 1) && nd.u19 !== 0) { nd = byId.get(nd.u19); first = false; }
  const nextP = first || !nd || nd.bit0 === 1 ? null : nd.pos; const pos = a.pos.map(F); let idx = -1;
  const same = (P, i, q) => P[3 * i] === q[0] && P[3 * i + 1] === q[1] && P[3 * i + 2] === q[2];
  if (nextP) { for (let i = 0; i < paths.length && idx < 0; i++) for (let j = 0; j < paths[i].n; j++) if (same(paths[i].P, j, pos) && j + 1 < paths[i].n && same(paths[i].P, j + 1, nextP.map(F))) { idx = i; break; } }   // func_80341D5C
  else for (let i = 0; i < paths.length && idx < 0; i++) for (let j = 0; j < paths[i].n; j++) if (same(paths[i].P, j, pos)) { idx = i; break; }   // func_80341C78
  if (idx < 0) return null; return { path: idx, t: placeOf(paths[idx], pos) }; }

// ---- an actor on a path. A = { sp (unk44_14), t (unk48), speed (unk4C), wait (unk54), started (unk44_1), yaw, yawIdeal, pitch, pitchIdeal (unk6C),
// f4 / f8 / f7 (unk10_4 face Banjo, unk10_8 key yaw, unk10_7 key pitch), turnDiv (unk10_3), interp: f424 (unkF4_24), i70, i74, y13, y21, p31, p22,
// s140, s144; anim {id, dur, t, once, stopped, dir}; alpha / vis (unk124_11); marker; model }. env.mode = D_80371E80 (shared by every path actor)
const DIV = [1000, 20, 10.5, 1];   // D_8036E598
function turnTo(A, a, b, r) { if (b === a) return a; let d = F(b - a); if (d >= 180) d = F(d - 360); if (d < -180) d = F(d + 360);   // func_80328DCC on a path
  if (A.marker !== 0x12 && (d >= 50 || d < -50)) return b; d = F(d / DIV[A.turnDiv & 3]); d = 0 < d ? Math.min(d, r) : Math.max(d, -r); let y = F(d + a); while (y < 0) y = F(y + 360); while (y >= 360) y = F(y - 360); return y; }
const diffDeg = (a, b) => { let d = F(a - b); while (d > 180) d = F(d - 360); while (d <= -180) d = F(d + 360); return d; };   // mlDiffDegF
const flip = (A, y) => A.marker === 0x12 ? (y < 180 ? y + 180 : y - 180) : y;   // func_80342244 (marker 0x12)
const keyIdx = (S, t) => { let i = 0; for (const K of S.keys) { if (!(K.t < t)) break; i++; } return i; };   // func_803421A4
const flags = A => (A.f7 ? 0x1000 : 0x200) + (A.f8 ? 0x800 : 0x100);   // func_80343654
function speedFor(S, t, dur4) { return F(arcLen(S, t, 1.0, 0.0001) / F(F(dur4) / 4)); }   // func_80342260
function doKey(A, K, paths, env) { let sp84 = 0, sp64 = 1; const S = paths[A.sp];   // func_803422D4
  if (K.wC & 1) { if (sp64 === env.mode) sp84 = sp64; const kind = (K.w4 >>> 1) & 7;
    if (kind === 7) { if ((K.w10 >>> 1) & 1) { const b31 = K.w4 >>> 31, b30 = (K.w4 >>> 16) & 0x7FFF; A.vis = b31 === 0 ? 2 : (sp64 === b31 ? 1 : 0); A.fadeT = b30 ? F(b30 * 0.25) : 0; A.fadeAcc = 0; }
      const b23 = (K.wC >>> 22) & 3; if (b23 === 1 || b23 === 2) env.mode = b23 - 1; }
    const to = (K.wC >>> 1) & 0xFFF;
    if (to) { let fi = -1, fk = null; const look = i => { const L = paths[i].keys; for (const q of L) if (q.id === to) return q; return null; };   // func_80340760
      if (A.sp !== -1) { const q = look(A.sp); if (q) { fi = A.sp; fk = q; } }
      if (!fk) for (let i = 0; i < paths.length; i++) if (i !== A.sp) { const q = look(i); if (q) { fi = i; fk = q; break; } }
      if (fk) { sp84 = 2; A.sp = fi; A.t = fk.t; A.pos = at(paths[fi], fk.t);
        if ((fk.w4 & 1) && !(fk.wC & 1) && ((fk.w4 >>> 4) & 7) === 7) { A.yaw = A.yawIdeal = F(flip(A, fk.wC >>> 23)); A.pitch = A.pitchIdeal = F((fk.w4 >>> 7) & 0x1FF); } } } }
  else { if (sp64 === env.mode) sp84 = sp64;
    if ((K.w8 >>> 8) & 1) { if ((K.w10 >>> 5) & 1) A.music = 0; /* waits for a music cue (unk138_3): not modelled */ else A.wait = F(((K.wC >>> 1) & 0x7FF) / 4); }
    if ((K.w8 >>> 10) & 1) { A.anim = Object.assign({}, A.anim, { id: ANIM[K.w8 >>> 22] || 0, dur: F(((K.w8 >>> 11) & 0x7FF) / 4), t: 0, dir: 1, stopped: false }); }   // anctrl_setIndex / setDuration / start
    switch ((K.w4 >>> 4) & 7) { case 1: A.f4 = 1; A.f8 = 1; A.f7 = 1; break; case 2: A.f4 = 0; A.f8 = 0; break; case 3: A.f4 = 0; A.f8 = 1; break; case 4: A.f4 = 0; A.f7 = 0; break;
      case 5: A.f4 = 0; A.f7 = 1; break; case 6: A.f4 = 0; A.f8 = 0; A.f7 = 0; break; case 7: A.f4 = 0; A.f8 = 1; A.f7 = 1; break; }
    switch ((K.w4 >>> 1) & 7) { case 2: A.f6 = 0; A.speed = F(Math.abs(A.speed)); A.anim.once = true; A.anim.stopped = false; break; case 3: A.f6 = 0; A.speed = F(-Math.abs(A.speed)); A.anim.once = true; A.anim.stopped = false; break;
      case 4: A.f6 = 1; A.speed = F(Math.abs(A.speed)); A.anim.once = false; A.anim.stopped = false; break; case 5: A.f6 = 1; A.speed = F(-Math.abs(A.speed)); A.anim.once = false; A.anim.stopped = false; break; case 6: A.f6 = 2; break; }
    const b19 = (K.w4 >>> 18) & 3; if (b19) A.turnDiv = b19;
    if ((K.w8 >>> 9) & 1) A.speed = speedFor(S, A.t, (K.wC >>> 12) & 0x7FF);
    const link = K.w4 >>> 20;
    if (link) { const K2 = S.keys.find(q => q.id === link);
      if (K2) { A.f424 = (K.w4 >>> 16) & 3; A.i70 = K.t; A.i74 = K2.t;
        if (A.f424 & 1) { A.y13 = flip(A, K.wC >>> 23); A.y21 = flip(A, K2.wC >>> 23); A.p31 = (K.w4 >>> 7) & 0x1FF; A.p22 = (K2.w4 >>> 7) & 0x1FF; A.yaw = A.yawIdeal = F(A.y13); A.pitch = A.pitchIdeal = F(A.p31); }
        if (A.f424 & 2) { A.s140 = A.speed; A.s144 = speedFor(S, K2.t, (K2.wC >>> 12) & 0x7FF); } } }
    if (!A.f4) { if (A.f8) A.yawIdeal = F(flip(A, K.wC >>> 23)); if (A.f7) A.pitchIdeal = F((K.w4 >>> 7) & 0x1FF); } }
  return sp84; }
function keys(A, idx, begin, end, count, stride, paths, env) { const L = paths[idx].keys; let v = 0, sp48 = 0; if (!L.length) return 0;   // func_80343694
  let i = begin === -9999 ? L.length - 1 : begin; const e = end === -9999 ? L.length + count : end;
  for (; i !== e && v !== 1; i += stride) { if (i < -1 || i > L.length) break; const K = L[i]; if (!K) continue;
    if ((stride >= 1 && K.dir === 0) || (stride < 0 && K.dir === 1)) { if (env.mode === 1) sp48 = K.t; v = doKey(A, K, paths, env);
      if ((A.i70 !== 0 || A.i74 !== 0) && (!(A.i70 <= A.t) || !(A.t < A.i74))) { A.i70 = 0; A.i74 = 0; }
      if (v === 1 && A.model === 0x66 && A.i70 !== A.i74) v = 0; } }
  if (env.mode === 1 && v === 1) A.t = F(sp48 + 0.00001); return v; }
function face(A, arg1, r1, r2, paths, env) { const S = paths[A.sp];   // func_803431D0
  if (arg1 & 0x300) { const [pt, yw] = tangent(S, A.t); if (arg1 & 0x100) A.yawIdeal = yw >= 180 ? F(yw - 180) : F(yw + 180); if (arg1 & 0x200) A.pitchIdeal = F(360.0 - pt); }
  if (A.f4) { const p = env.feet || env.player || [0, 0, 0]; const dx = F(A.pos[0] - p[0]), dy = F(A.pos[1] - p[1]), dz = F(A.pos[2] - p[2]); const ft2 = F(F(dx * dx) + F(dz * dz)), h = F(Math.sqrt(ft2)); let yw = 0, pt = 0;   // func_802BC434(player, actor)
    if (h > 0.01) { yw = acosf(F(dx / h)); if (dz < 0) yw = F(180 - yw); if (dx < 0) yw = F(360 - yw); } const dd = F(Math.sqrt(F(F(dy * dy) + ft2))); if (dd > 0.01) { pt = acosf(F(dy / dd)); if (dy < 0) pt = F(360 - pt); } pt = norm360(-pt);
    if (A.marker !== 0x12) { yw = F(yw + 180); while (yw >= 360) yw = F(yw - 360); pt = F(360 - pt); } A.yawIdeal = yw; A.pitchIdeal = pt; }
  else if (A.i70 <= A.t && A.t < A.i74) { const k = F(F(A.t - A.i70) / F(A.i74 - A.i70));
    if (A.f424 & 1) { if (arg1 & 0x800) A.yawIdeal = norm360(F(F(diffDeg(A.y21, A.y13) * k) + A.y13)); if (arg1 & 0x1000) A.pitchIdeal = norm360(F(F(diffDeg(A.p22, A.p31) * k) + A.p31)); }
    if (A.f424 & 2) A.speed = F(F(F(A.s144 - A.s140) * k) + A.s140); }
  else if (A.i70 !== 0 || A.i74 !== 0) { A.i70 = 0; A.i74 = 0; }
  A.yaw = turnTo(A, A.yaw, A.yawIdeal, r1); A.pitch = turnTo(A, A.pitch, A.pitchIdeal, r2); }
function one(A, paths, env) { if (A.sp == null || A.sp < 0) return 0; const S = paths[A.sp], dt = env.dt, sp40 = A.speed;   // func_803438E0
  const k0 = keyIdx(S, A.t); let wrap = false;
  if (A.wait === 0 && !A.music) { const t0 = A.t; A.t = A.marker === 0xB0 ? advance(S, t0, F(sp40 * (1.0 / 30.0)), loopStart(S)) : advTime(S, t0, sp40, dt);
    wrap = sp40 > 0 ? A.t < t0 : sp40 < 0 ? t0 < A.t : false; A.pos = at(S, A.t); }
  else if (A.wait !== 0) { A.wait = F(A.wait - dt); if (A.wait < 0) A.wait = 0; }
  const k1 = keyIdx(S, A.t); if (!A.started) { A.started = true; A.yaw = A.yawIdeal; A.pitch = A.pitchIdeal; }
  const arg1 = flags(A);
  if (k0 === k1 && !wrap) face(A, arg1, 25, 25, paths, env);
  else { const s3c = flags(A), sp = A.sp;
    if (sp40 > 0) { if (!wrap) { if (keys(A, sp, k0, k1, 0, 1, paths, env) === 2) env.again = 1; } else if (keys(A, sp, k0, -9999, 0, 1, paths, env) === 0) keys(A, sp, keyIdx(paths[sp], loopStart(paths[sp])), k1, 0, 1, paths, env); }
    else if (sp40 < 0) { if (!wrap) keys(A, sp, k0 - 1, k1 - 1, 0, -1, paths, env); else if (!keys(A, sp, k0 - 1, -1, 0, -1, paths, env)) keys(A, sp, -9999, k1 - 1, 0, -1, paths, env); }
    const tmp = flags(A); if (s3c === tmp || (s3c !== tmp && s3c !== (arg1 & 0x3F00))) face(A, arg1, 25, 25, paths, env); else face(A, (arg1 & ~0x3F00) | (tmp & 0x3F00), 25, 25, paths, env); }
  return 1; }
function step(A, paths, env) { let n = 0, guard = 0; do { env.again = 0; n += one(A, paths, env); } while (env.again && ++guard < 8); return n ? 1 : 0; }   // func_80343D50
const api = { step, keyIdx, ANIM, evalAt, at, loopStart, advance, advTime, arcLen, tangent, placeOf, key, build, attach, norm360 };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKSPLINE = api;
})(typeof self !== 'undefined' ? self : this);
