// bkcam.js -- Banjo-Kazooie's normal follow camera (dynamic camera state 0xB), ported from the n64decomp banjo-kazooie sources:
// core2/nc/dynamicCamera.c (ncDynamicCamera_update, func_802BCA58, func_802BCD60, func_802BD3CC/4C0/51C, func_802BD904,
// func_802BDF5C/func_802BE190, func_802BE258/384/484/60C, func_802BC84C/func_802BC640), nc/dynamicCamB.c, code_F8EAF0.c
// (target point mode 2), code_34790.c func_802BC434, core1/ml.c, core1/code_72B0.c (func_80244D94/func_80245314/func_8024575C).
// One update() = one game update, called AFTER the player's update for that frame (the player uses the yaw from the previous one).
// The camera's yaw (rot[1]) is what the stick is measured against (viewport_adjustAngleToRight).
// Not modelled: camera trigger nodes (setup category 9 volumes), C-button rotation (state 0xA), R / zoom changes, water, first person.
// f32 operations are rounded with Math.fround; the C code's double constants stay double.
(function (root) {
'use strict';
const BK = root.BK || (typeof require !== 'undefined' ? require('./bkcol.js') : null);
const F = Math.fround;
const fadd = (a, b) => F(a + b), fsub = (a, b) => F(a - b), fmul = (a, b) => F(a * b), fdiv = (a, b) => F(a / b);
const fsqrt = (x) => F(Math.sqrt(x));
const absf = (x) => (x > 0 ? x : -x);
const BAD_DTOR = 3.141592654 / 180.0;
const sinf = BK.lib_sinf, cosf = BK.lib_cosf, ml_acosf = BK.ml_acosf;
const FLAGS = 0x9E0000;
const LOOP = 6; // PAL: time_getDeltaReal_frames()*6 iterations (US *5); found by fitting the console spring

// ---- core1/ml.c
function mlNormalizeAngle(a) { a = F(a); if (a < 0.0) { a = mlNormalizeAngle(-a); a = F(360.0 - a); } if (a >= 360.0) a = F(a - 360.0 * Math.trunc(a / 360.0)); return a; }
function mlDiffDegF(a, b) { let d = fsub(a, b); while (d > 180) d = fsub(d, 360); while (d <= -180) d = fadd(d, 360); return d; }
function ml_map_f(v, i0, i1, o0, o1) {
  v = F(v); i0 = F(i0); i1 = F(i1); o0 = F(o0); o1 = F(o1);
  if (i1 !== i0) { const r = fadd(fmul(fdiv(fsub(v, i0), fsub(i1, i0)), fsub(o1, o0)), o0);
    if (o0 < o1) { if (r > o1) return o1; if (r < o0) return o0; } else { if (r < o1) return o1; if (r > o0) return o0; } return r; }
  return o1;
}
const ml_max_f = (a, b) => (a > b ? a : b);
const vcopy = (v) => [v[0], v[1], v[2]];
const vsub = (a, b) => [fsub(a[0], b[0]), fsub(a[1], b[1]), fsub(a[2], b[2])];
const vadd = (a, b) => [fadd(a[0], b[0]), fadd(a[1], b[1]), fadd(a[2], b[2])];
const vscale = (a, k) => [fmul(a[0], k), fmul(a[1], k), fmul(a[2], k)];
const dot = (a, b) => fadd(fadd(fmul(a[0], b[0]), fmul(a[1], b[1])), fmul(a[2], b[2]));
const lensq = (a) => dot(a, a);
function normalize(v) { const l2 = lensq(v); if (l2 !== 0) { const inv = F(1.0 / fsqrt(l2)); return vscale(v, inv); } return vcopy(v); }
function set_length(v, len) { const m = fsqrt(lensq(v)); if (m !== 0) return vscale(v, fdiv(F(len), m)); return vcopy(v); }
function vlen(a, b) { const d = vsub(a, b); const s = lensq(d); return s !== 0 ? fsqrt(s) : 0; }          // ml_vec3f_length
function vdist(a, b) { return fsqrt(lensq(vsub(a, b))); }                                                     // ml_vec3f_distance
function func_80256E24(theta, phi, x, y, z) {
  theta = F(theta * BAD_DTOR); phi = F(phi * BAD_DTOR);
  const tmp = fadd(fmul(y, sinf(theta)), fmul(cosf(theta), z));
  return [fadd(fmul(tmp, sinf(phi)), fmul(cosf(phi), x)), fsub(fmul(y, cosf(theta)), fmul(sinf(theta), z)), fsub(fmul(tmp, cosf(phi)), fmul(sinf(phi), x))];
}
function yaw_rotate(src, yaw) { yaw = F(yaw * BAD_DTOR); const c = cosf(yaw), s = sinf(yaw);
  return [fadd(fmul(src[2], s), fmul(src[0], c)), src[1], fsub(fmul(src[2], c), fmul(src[0], s))]; }
function func_8025801C(v) { const h = fsqrt(fadd(fmul(v[2], v[2]), fmul(v[0], v[0]))); if (h < 0.01) return 0;
  let y = ml_acosf(fdiv(v[0], h)); if (v[2] < 0) y = fsub(180, y); if (v[0] < 0) y = fsub(360, y); return y; }
function hv_angles(a, b) { // ml_horizontal_and_vertical_angles(a -> b): [o1 (pitch), o2 (yaw)]
  const dx = fsub(b[0], a[0]), dy = fsub(b[1], a[1]), dz = fsub(b[2], a[2]);
  const ft2 = fadd(fmul(dx, dx), fmul(dz, dz)); const hd = fsqrt(ft2); let o2, o1;
  if (hd > 0.01) { o2 = ml_acosf(fdiv(dx, hd)); if (dz < 0) o2 = fsub(180, o2); if (dx < 0) o2 = fsub(360, o2); } else o2 = 0;
  const dist = fsqrt(fadd(fmul(dy, dy), ft2));
  if (dist > 0.01) { o1 = ml_acosf(fdiv(dy, dist)); if (hd < 0) o1 = fsub(180, o1); if (dy < 0) o1 = fsub(360, o1); } else o1 = 0;
  return [o1, o2];
}

// ---- world queries (func_80320B98 line, func_80320C94 moving sphere, func_80320DB0 sphere); end points are updated in place
function line(W, a, b, n) { return W.line(a, b, n, FLAGS); }
function func_80244D94(W, a, b, n, ext) { // line extended by ext; on a hit b = hit point pulled back by ext
  let s20 = vcopy(b); const s2c = set_length(vsub(s20, a), ext); s20 = vadd(s20, s2c);
  const t = W.line(a, s20, n, FLAGS); if (!t) return null; const r = vsub(s20, s2c); b[0] = r[0]; b[1] = r[1]; b[2] = r[2]; return t; }
function func_8024575C(W, a, b, r, n, steps) { if (r < vdist(a, b)) return null; return W.moving_sphere(a, b, r, n, steps, FLAGS); }

class Camera {
  // s: state read from RAM (see camRamState in the tools), all f32
  constructor(world, s) {
    this.W = world;
    Object.assign(this, JSON.parse(JSON.stringify(s)));
  }
  // time: PAL = 50 frames a second, update time capped at 0.06 s, 6 spring steps per frame; NTSC (this.rate = 60) = 60, 0.05 s, 5 steps
  _dt(frames) { const r = this.rate || 50; return F(Math.min(frames * (1.0 / r), r === 60 ? 0.05 : 0.06)); }
  _n(frames) { return frames * ((this.rate || 50) === 60 ? 5 : LOOP); }
  // player view: { pos, yaw, floorY }
  _target(pl) { // func_802BD4C0 (mode 2): func_802BD3CC + lead offset
    const a = vcopy(pl.pos); const fl = pl.floorY;
    if (fadd(fl, this.D974) < a[1]) a[1] = fadd(a[1], fsub(80.0, this.D974)); else a[1] = fadd(fl, 80.0);
    return vadd(a, this.D9B8);
  }
  _floorCam() { // func_802BCD60
    const s = vcopy(this.pos); const a = [s[0], fadd(s[1], 10), s[2]], b = [s[0], fadd(s[1], -600), s[2]]; const n = [0, 0, 0];
    const t = this.W.line(a, b, n, 0x800000);
    this.D9A0 = t ? b[1] : fsub(s[1], 600.0);
  }
  _lead(pl) { // func_802BCA58
    const d = vsub(pl.pos, this.pos); const yaw = pl.yaw;
    const k = ml_map_f(absf(F(mlNormalizeAngle(fsub(this.rot[1], yaw)) - 180.0)), 0, 180, this.D97C, this.D980);
    this.D9A8 = func_80256E24(0, yaw, 0, 0, ml_map_f(fsqrt(fadd(fmul(d[0], d[0]), fmul(d[2], d[2]))), 300, 450, 0, k));
    const s = vscale(vsub(this.D9A8, this.D9B8), F(0.08));
    this.D9B8 = vadd(this.D9B8, s);
  }
  _height(pl) { // func_802BD51C
    const fl = pl.floorY; const s1c = fadd(fadd(this.D9A0, 35.0), 20.0);
    if (fsub(pl.pos[1], fl) > 130.0) this.D978 = fsub(fadd(pl.pos[1], this.D99C), 130.0); else this.D978 = fadd(this.D99C, fl);
    if (this.D978 < s1c) this.D978 = s1c;
    return this.D978;
  }
  _spring(goal, frames) { // func_802BE190 / func_802BDF5C
    const p = vcopy(this.pos); const n = this._n(frames);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        const d = fsub(goal[k], p[k]); const s48 = F(this.D9EC * (0.003333 * d)); const s3c = fsub(s48, this.D9E0[k]);
        this.D9E0[k] = F(this.D9E0[k] + s3c * 0.003333 * this.D9F0);
        p[k] = p[k]; // (snap below uses the same d)
        this._d = this._d || []; this._d[k] = d;
      }
      for (let k = 0; k < 3; k++) { const v = this.D9E0[k], d = this._d[k]; if (absf(d) < absf(v) && 0.0 <= fmul(v, d)) { this.D9E0[k] = 0; p[k] = goal[k]; } }
      for (let k = 0; k < 3; k++) p[k] = fadd(p[k], this.D9E0[k]);
    }
    this.pos = p;
  }
  _pushSphere(a, r) { // func_802BE258: one push of a out of the walls
    const n = [0, 0, 0];
    if (this.W.sphere(a, r, n, FLAGS)) { if (fadd(fadd(fmul(n[0], n[0]), fmul(n[1], n[1])), fmul(n[2], n[2])) < 0.01) return;
      a[0] = fadd(a[0], fmul(1.5, n[0])); a[1] = fadd(a[1], fmul(1.5, n[1])); a[2] = fadd(a[2], fmul(1.5, n[2])); }
  }
  _collide() { // func_802BE60C -> func_802BE484(D948, pos); true when the camera position changed
    const before = vcopy(this.pos); const a0 = this.D948, a1 = this.pos;
    this._pushSphere(a0, 35.0);
    const s48 = vcopy(a0); let s3c = vcopy(a1); const s30 = vscale(normalize(vsub(s3c, s48)), 35.0); s3c = vadd(s3c, s30);
    const n = [0, 0, 0];
    const hit1 = line(this.W, s48, s3c, n);
    s3c = vsub(s3c, s30);
    const hit2 = func_8024575C(this.W, s48, s3c, 35.0, n, 3);
    if (hit1 || hit2) {
      // func_802BE384(s48, s3c, a0, a1, n)
      const s34 = vsub(a1, a0), s28 = vsub(s3c, s48), s1c = vsub(s34, s28); const dp = F(-dot(n, s1c));
      a1[0] = fadd(a1[0], fmul(dp, n[0])); a1[1] = fadd(a1[1], fmul(dp, n[1])); a1[2] = fadd(a1[2], fmul(dp, n[2]));
      const s30b = vscale(normalize(vsub(a1, a0)), 35.0); const e = vadd(a1, s30b);
      line(this.W, a0, e, [0, 0, 0]); const r = vsub(e, s30b); a1[0] = r[0]; a1[1] = r[1]; a1[2] = r[2];
    }
    return !(before[0] === this.pos[0]) || !(before[1] === this.pos[1]) || !(before[2] === this.pos[2]);
  }
  _sightCheck(pl, mode) { // func_802BC84C
    const pp = [pl.pos[0], fadd(pl.pos[1], 80.0), pl.pos[2]]; const cp = vcopy(this.pos);
    let d = vsub(pp, cp); const dir = normalize(d); let s44 = vcopy(pp);
    const dist = fsqrt(fadd(fadd(fmul(d[0], d[0]), fmul(d[1], d[1])), fmul(d[2], d[2])));
    if (1500.0 < dist) { d = vscale(dir, 1500.0); s44 = vadd(cp, d); }
    let s2c;
    switch (this.D9F6) { case 1: s2c = yaw_rotate(vscale(dir, 100.0), -90.0); break; case 2: s2c = yaw_rotate(vscale(dir, 100.0), 90.0); break;
      case 3: s2c = [0, 100, 0]; break; default: s2c = [0, 0, 0]; }
    const s20 = vadd(s2c, s44);
    if (line(this.W, cp, s20, [0, 0, 0])) { this.D9F6++; if (this.D9F6 >= 5) { this.D9F6 = 0; return this._relocate(pp, dir, dist, mode); } }
    else this.D9F6 = 0;
    return 0;
  }
  _relocate(pp, dir, dist, mode) { // func_802BC640
    let f26 = ml_max_f(150.0, fsub(dist, 100.0)); let list;
    if (mode === 1) list = [0, -25, 25, -50, 50, -80, 80, -120, 120, -140, 140]; else if (mode === 2 || mode === 3) list = [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340]; else { list = [0]; f26 = 150.0; }
    for (let a of list) { if (mode === 3) a = -a;
      const s9c = yaw_rotate(vscale(dir, F(-dist)), a); const s78 = vadd(pp, s9c); const n = [0, 0, 0];
      func_80244D94(this.W, pp, s78, n, 40.0); func_8024575C(this.W, pp, s78, 40.0, n, 4);
      if (f26 < vlen(pp, s78)) { this.pos = s78; this.D9C8 = [0, 0, 0]; this.D9E0 = [0, 0, 0]; return 1; } }
    return 0;
  }
  _rotSmooth(tr, dt) { // func_802BD904
    const cr = vcopy(this.rot); const d0 = mlDiffDegF(tr[0], cr[0]), d1 = mlDiffDegF(tr[1], cr[1]);
    const s44 = [fmul(fmul(d0, dt), this.D9D4), fmul(fmul(d1, dt), this.D9D4)];
    const s38 = [fsub(s44[0], this.D9C8[0]), fsub(s44[1], this.D9C8[1])];
    s38[0] = F(this.D9D8 * (0.0333 * s38[0])); s38[1] = F(this.D9D8 * (0.0333 * s38[1]));
    this.D9C8[0] = fadd(this.D9C8[0], s38[0]); this.D9C8[1] = fadd(this.D9C8[1], s38[1]);
    let s30 = absf(this.D9C8[0]); if (absf(d0) < s30 && fmul(this.D9C8[0], d0) > 0) { this.D9C8[0] = 0; cr[0] = tr[0]; }
    s30 = absf(this.D9C8[1]); if (absf(d1) < s30 && fmul(this.D9C8[1], d1) > 0) { this.D9C8[1] = 0; cr[1] = tr[1]; }
    cr[0] = mlNormalizeAngle(fadd(cr[0], this.D9C8[0])); cr[1] = mlNormalizeAngle(fadd(cr[1], this.D9C8[1]));
    this.rot = cr;
  }
  // one game update; pl = { pos, yaw, floorY } after the player's update; frames = VIs of this update
  update(pl, frames) {
    const dt = this._dt(frames);
    this._floorCam();
    this.D948 = vcopy(this.pos);
    this._lead(pl);
    // ncDynamicCamB_update
    this.DB84 = vcopy(this.pos);
    let tgt = this._target(pl);
    const off = func_80256E24(0, this.DB70, 0, 0, this.D994);
    const goal = vadd(tgt, off); goal[1] = this._height(pl); this.DB90 = vcopy(goal);
    this._spring(goal, frames);
    let set = 0;
    if (this._collide()) {
      if (this._sightCheck(pl, 1)) set = 1;
      else { // func_802C03BC
        this.DB78 = vcopy(this.pos); const a = normalize(vsub(this.DB90, this.DB84)), b = normalize(vsub(this.DB78, this.DB84)); const k = dot(a, b);
        if (k < 0 || this.DB9C < 0) this.pos = vcopy(this.DB84);
        this.DB9C = k;
      }
      tgt = this._target(pl); this.DB70 = func_8025801C(vsub(this.pos, tgt)); // func_802C04B0
    }
    tgt = this._target(pl);
    const ang = hv_angles(tgt, this.pos); const tr = [mlNormalizeAngle(-ang[0]), ang[1], 0];
    if (set) this.rot = vcopy(tr);
    this._rotSmooth(tr, dt);
    return this.rot[1];
  }
}
// ---- flight camera (dynamic camera state 4: nc/ba/fly.c ncbafly_init/update, then func_802BCE94). pl = { pos, yaw, pitch, floorY }.
// It starts from wherever the normal camera was (pos/rot/D948/D9B8... carried over) and swings behind Banjo along his pitch/yaw.
// bomb(true) = ncbafly_func_802BFE74(1) (faster yaw follow while beak bombing). lookVector() = viewport_getLookVector (from rot).
class FlyCam extends Camera {
  constructor(world, s, o = {}) { super(world, s); this.D984 = F(10); this.D988 = F(20); this.D98C = F(120); this.D990 = F(200);
    if (o.battlements) { this.DB10 = F(10); this.DB14 = F(800); this.DB18 = F(1350); } else { this.DB10 = F(2); this.DB14 = F(800); this.DB18 = F(350); }
    this.bomb(false); this.D974 = this.D974 ?? F(130); this.D9B8 = this.D9B8 || [0, 0, 0]; this.D9A8 = this.D9A8 || [0, 0, 0]; this.D9C8 = this.D9C8 || [0, 0, 0];
    this.D97C = this.D97C ?? F(110); this.D980 = this.D980 ?? F(180); this.D9F6 = this.D9F6 ?? 0; this.rate = o.rate || 50; }
  bomb(on) { if (on) { this.DB1C = F(6); this.DB20 = F(270); } else { this.DB1C = F(2); this.DB20 = F(90); } }
  update(pl, frames) {
    const dt = F(Math.min(frames * (1.0 / this.rate), this.rate === 60 ? 0.05 : 0.06));
    this._floorCam(); this.D948 = vcopy(this.pos); this._lead(pl);
    // ncbafly_update
    const s6c = vcopy(this.pos); const s84 = this._target(pl); s84[1] = fadd(s84[1], 40.0);
    let p = F(pl.pitch), s3c;
    if (p > 180.0) { s3c = ml_map_f(p, 300, 360, 900, this.DB18); s84[1] = fadd(s84[1], ml_map_f(p, 300, 360, -140, 70)); }
    else { s3c = this.DB18; s84[1] = fadd(s84[1], 70.0); }
    const s48 = vsub(s6c, s84); let s44 = fsqrt(fadd(fadd(fmul(s48[0], s48[0]), fmul(s48[1], s48[1])), fmul(s48[2], s48[2])));
    const t10 = fmul(fsub(s3c, s44), dt); s44 = fadd(s44, clampAbs(fmul(t10, this.DB10), fmul(dt, this.DB14)));
    const a = hv_angles(s84, s6c);
    if (p > 180.0 && p < 360.0) p = ml_min_f(100.0, F((360.0 - p) * 1.4));
    let d0 = mlDiffDegF(mlNormalizeAngle(p), a[0]), d1 = mlDiffDegF(mlNormalizeAngle(F(pl.yaw + 180.0)), a[1]);
    d0 = F(d0 * (dt * 0.8)); d1 = fmul(d1, fmul(dt, this.DB1C));
    d0 = clampAbs(d0, fmul(dt, 40.0)); d1 = clampAbs(d1, fmul(dt, this.DB20));
    const a0 = mlNormalizeAngle(fadd(a[0], d0)), a1 = mlNormalizeAngle(fadd(a[1], d1));
    const s60 = func_80256E24(F(-a0), a1, 0, 0, s44); this.pos = vadd(s84, s60);
    const b = hv_angles(s84, this.pos); const tr = [F(-b[0]), b[1], 0];
    // func_802BD720 -> func_802BD780: time_getDeltaReal_frames()*5 steps of func_802BD610
    const n = frames * (this.rate === 60 ? 5 : 6); const r = vcopy(this.rot); // PAL build: 6 per VI (as LOOP above)
    for (let i = 0; i < n; i++) { let e0 = mlDiffDegF(tr[0], r[0]), e1 = mlDiffDegF(tr[1], r[1]);
      e0 = F(e0 * (0.003333 * this.D984)); e1 = F(e1 * (0.003333 * this.D988)); e0 = clampAbs(e0, F(this.D98C * 0.003333)); e1 = clampAbs(e1, F(this.D990 * 0.003333));
      r[0] = mlNormalizeAngle(fadd(r[0], e0)); r[1] = mlNormalizeAngle(fadd(r[1], e1)); }
    this.rot = r;
    if (this._collide()) this._sightCheck(pl, 0); // func_802BCE94
    return this.rot[1];
  }
  lookVector() { // viewport: mlMtxIdent, RotYaw(rot[1]), RotPitch(rot[0]), apply (0,0,-1)
    const m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; let y = F(this.rot[1]);
    if (y !== 0) { y = F(y * BAD_DTOR); const s = sinf(y), c = cosf(y); for (let i = 0; i < 3; i++) { const a = m[0][i], b = m[2][i]; m[0][i] = fsub(fmul(a, c), fmul(b, s)); m[2][i] = fadd(fmul(a, s), fmul(b, c)); } }
    let pp = F(this.rot[0]);
    if (pp !== 0) { pp = F(pp * BAD_DTOR); const s = sinf(pp), c = cosf(pp); for (let i = 0; i < 3; i++) { const a = m[1][i], b = m[2][i]; m[1][i] = fadd(fmul(a, c), fmul(b, s)); m[2][i] = fadd(fmul(a, -s), fmul(b, c)); } }
    return [0, 1, 2].map(i => fadd(fadd(fmul(0, m[0][i]), fmul(0, m[1][i])), fmul(-1, m[2][i])));
  }
}
function clampAbs(v, m) { m = absf(m); return v > m ? m : v < -m ? F(-m) : v; } // ml_clamp_abs_f
const ml_min_f = (a, b) => (a < b ? a : b);
// RAM layout (PAL = US decomp name + 0x9D0) for reading the state out of a savestate
// ---- splines (core2/code_B9770.c func_80340BE4: Catmull-Rom with double coefficients stored to float; core2/code_9C170.c: walking a spline by arc
// length, closest point). Used by the rail camera. General form of port76/rail76.js (which matches the console bit for bit in the 640 room).
class Spline {
  constructor(pts) { const Q = pts.map(p => p.map(F)); this.Q = Q; const n = Q.length;
    this.loop = F(1); for (let i = 0; i < n - 1; i++) if (Q[i][0] === Q[n - 1][0] && Q[i][1] === Q[n - 1][1] && Q[i][2] === Q[n - 1][2]) { this.loop = F(F(i) / F(n - 1)); break; }   // func_803237E8
    this.P = n >= 4 ? Q : n === 2 ? [Q[0], Q[0], Q[1], Q[1]] : n === 3 ? [Q[0], Q[0], Q[1], Q[2]] : [Q[0], Q[0], Q[0], Q[0]]; }
  ev(x) { x = F(x); const P = this.P, L = P.length; const cx = x < 0 ? 0 : (1 < x ? F(1) : x); const temp = F(cx * F(L - 1)); let a3 = Math.trunc(temp); if (a3 > L - 1) a3 = L - 1; x = F(temp - F(a3)); const d = [0, 0, 0];
    const horner = (f3, f1, f2) => { let h = F(f3 * x); h = F(h + f1); h = F(h * x); h = F(h + f2); h = F(h * x); return h; };
    if (a3 === 0) { for (let i = 0; i < 3; i++) { const p0 = P[0][i], p1 = P[1][i], p2 = P[2][i];
        const f3 = F(-0.5 * p0 + 1.5 * p0 + -1.5 * p1 + 0.5 * p2), f1 = F(1.0 * p0 + -2.5 * p0 + 2.0 * p1 + -0.5 * p2), f2 = F(-0.5 * p0 + 0.0 * p0 + 0.5 * p1 + 0.0 * p2);
        d[i] = F(1.0 * p0 + horner(f3, f1, f2)); } return d; }
    a3--;
    if (a3 === L - 2) return [P[L - 1][0], P[L - 1][1], P[L - 1][2]];
    if (a3 === L - 3) { for (let i = 0; i < 3; i++) { const p0 = P[a3][i], p1 = P[a3 + 1][i], t0 = P[a3 + 2][i];
        const f3 = F(-0.5 * p0 + 1.5 * p1 + -1.5 * t0 + 0.5 * t0), f1 = F(1.0 * p0 + -2.5 * p1 + 2.0 * t0 + -0.5 * t0), f2 = F(-0.5 * p0 + 0.0 * p1 + 0.5 * t0 + 0.0 * t0);
        d[i] = F(1.0 * p1 + horner(f3, f1, f2)); } return d; }
    for (let i = 0; i < 3; i++) { const p0 = P[a3][i], p1 = P[a3 + 1][i], t0 = P[a3 + 2][i], p3 = P[a3 + 3][i];
      const f3 = F(-0.5 * p0 + 1.5 * p1 + -1.5 * t0 + 0.5 * p3), f1 = F(1.0 * p0 + -2.5 * p1 + 2.0 * t0 + -0.5 * p3), f2 = F(-0.5 * p0 + 0.0 * p1 + 0.5 * t0 + 0.0 * p3);
      d[i] = F(1.0 * p1 + horner(f3, f1, f2)); }
    return d; }
  // func_80323A48: from parameter t, walk the arc length `arc` (negative = backwards); closed splines wrap at their loop point
  move(arg2, arg3) { arg2 = F(arg2); arg3 = F(arg3); const arg4 = this.loop; let spF4, spDC, spB8, var_f22, var_f24, var_f26 = 0.0, var_f28 = 0.01, sp94;
    if (arg3 === 0) return arg2;
    if (arg3 < 0) { arg3 = F(-arg3); var_f28 = -var_f28; }
    const wrapLen = (a, b, c, e) => { const d0 = [0, 1, 2].map(k => F(Math.abs(F(a[k] - b[k])) + Math.abs(F(c[k] - e[k])))); return fsqrt(sq3f(d0[0], d0[1], d0[2])); };   // func_80258CDC + length
    spB8 = arg2; spF4 = this.ev(F(spB8));
    for (;;) {
      var_f24 = spB8 + var_f28;
      if (var_f28 > 0.0) {
        if (var_f24 >= 1.0) {
          if (arg4 === 1.0) { var_f24 = 1.0; spDC = this.ev(1); var_f22 = var_f26 + s_len(spF4, spDC); }
          else { var_f24 += arg4; var_f24 = var_f24 - Math.trunc(var_f24); const e1 = this.ev(1), eL = this.ev(arg4); spDC = this.ev(F(var_f24)); var_f22 = var_f26 + wrapLen(e1, spF4, spDC, eL); } }
        else { spDC = this.ev(F(var_f24)); var_f22 = var_f26 + s_len(spF4, spDC); } }
      else if (arg4 === 1.0) { if (var_f24 < 0.0) var_f24 = 0; spDC = this.ev(F(var_f24)); var_f22 = var_f26 + s_len(spF4, spDC); }
      else if (var_f24 < arg4) { var_f24 -= arg4; var_f24 = var_f24 - Math.trunc(var_f24); var_f24 += 1.0; const eL = this.ev(arg4), e1 = this.ev(1); spDC = this.ev(F(var_f24)); var_f22 = var_f26 + wrapLen(eL, spF4, spDC, e1); }
      else { spDC = this.ev(F(var_f24)); var_f22 = var_f26 + s_len(spF4, spDC); }
      let ad = F(arg3 - var_f22); if (ad < 0) ad = F(-ad); sp94 = ad < 0.1;
      if (var_f22 < arg3 || sp94) { var_f26 = var_f22; spB8 = var_f24; spF4 = spDC; if (arg4 === 1.0) { if (var_f28 > 0.0) { if (spB8 === 1.0) break; } else if (spB8 === 0.0) break; } }
      else var_f28 *= 0.5;
      let aq = F(var_f28); if (aq < 0) aq = F(-aq); if (!(!sp94 && 1e-7 < aq)) break;
    }
    return F(spB8); }
  _scan(p, mn, mx, step) { mn = F(0 > mn ? 0 : mn); mx = F(1 < mx ? 1 : mx); step = F(step); let f24 = F(1e8), f28 = mn, f20 = mn;   // func_8032429C
    for (;;) { const q = this.ev(f20); const f2 = sq3f(F(p[0] - q[0]), F(p[1] - q[1]), F(p[2] - q[2])); if (f2 < f24) { f24 = f2; f28 = f20; }
      if (f20 === mx) break; f20 = F(f20 + step); if (f20 > mx) f20 = mx; }
    return f28; }
  closest(p) { const Q = this.Q;   // func_803243D0 (func_8032358C first: p exactly on a control point)
    for (let i = 0; i < Q.length; i++) if (Q[i][0] === p[0] && Q[i][1] === p[1] && Q[i][2] === p[2]) return F(F(i) / F(Q.length - 1));
    let s = F(0.01); let t = this._scan(p, 0, 1, s);
    for (let i = 0; i < 5; i++) { const lo = F(t - s), hi = F(t + s); s = F((s / 10.0) * 2); t = this._scan(p, lo, hi, s); }
    const a = this.ev(t), b = this.ev(1);
    const da = sq3f(F(p[0] - a[0]), F(p[1] - a[1]), F(p[2] - a[2])), db = sq3f(F(p[0] - b[0]), F(p[1] - b[1]), F(p[2] - b[2]));
    return da < db ? t : F(1); }
  arc(a, b) { a = F(a); b = F(b); const st = F(F(b - a) / F(15)); let f22 = F(0);   // func_80323540(.., 15) -> func_803232AC
    if (F(b - a) < 1e-6) return F(0);
    let f20 = a; let p = this.ev(f20);
    while (F(f20 + st) < b) { f20 = F(f20 + st); const q = this.ev(f20); f22 = F(f22 + s_len(p, q)); p = q; }
    f22 = F(f22 + s_len(p, this.ev(b))); return f22; }
}
function sq3f(a, b, c) { return F(F(F(a * a) + F(b * b)) + F(c * c)); }
function s_len(a, b) { const v = sq3f(F(a[0] - b[0]), F(a[1] - b[1]), F(a[2] - b[2])); return v !== 0 ? F(Math.sqrt(v)) : 0; }   // ml_vec3f_length
function s_dist(a, b) { return F(Math.sqrt(sq3f(F(a[0] - b[0]), F(a[1] - b[1]), F(a[2] - b[2])))); }                         // ml_vec3f_distance
// ---- the whole room camera: the camera controller (code_9290.c + code_9BD0.c cameraMode_update), which picks the camera state from the room's
// camera trigger spheres (setup category 9 volumes, gccube.c func_803077FC) and camera nodes (nc/cameranodelist.c), plus the states it picks:
//   0xB  normal follow camera (nc/dynamicCamB.c, the Camera class above)
//   0x11 zoom node (nc/dynamicCam11.c): the camera stays on the line from Banjo toward a fixed node point (DAC0), between the node's close and far
//        distances (never past the node), at the node's height; it looks at Banjo (within 150 of the node it takes the yaw toward the node's own look point instead)
//   0x8  pivot node (nc/dynamicCam8.c): the camera sits at the node point (its own height unless the node fixes it) and turns to look at Banjo
// A random node (type 4) only changes the follow camera's distances (code_35520.c table). C-Down zoom is handled; C-Left/C-Right (state 0xA), R (0x13),
// underwater (3), flying (4), climbing (0x10), rail cameras (0x12) and first person are not: `unsim` is set to the reason and the camera keeps its last state.
// Room data lives in world.camData = { map, zones: [{ node, s: [[x, y, z, radius, bits], ...] }], nodes: { index: { type, ... } } } (bkstate.js reads it
// from a savestate's RAM). The camera's own controller values are in this.ctl = { g, si, node, latch, force, pend, zoom, mode, t7 }.
// pl for update(): { pos, yaw, floorY, state, stable, wasWater, waterY, pad: { Cd, Cl, Cr, R } } (the pad of this update; Cd/Cl/Cr = pressed this update).
const ZOOM = [[0x1,1,800,850,375,950,1000,525,1100,1150,675], [0x2,1,800,850,550,950,1000,750,1100,1150,1050], [0x2,0,550,600,175,850,900,375,1100,1150,675], [0x8F,0,375,425,175,525,575,575,675,725,975], [0x7,4,550,600,175,850,900,375,1100,1150,675], [0x7,3,550,600,175,850,900,375,1100,1150,675], [0x7,2,550,600,175,850,900,475,950,1000,775], [0x7,1,700,750,450,850,900,750,1000,1050,1050], [0x7,0,550,600,175,850,900,375,1100,1150,675], [0xB,1,650,700,275,875,925,475,1100,1150,675], [0xD,5,550,600,225,850,900,450,1100,1150,750], [0xD,3,550,600,225,850,900,375,1100,1150,675], [0xD,2,550,600,175,750,800,475,950,1000,750], [0xD,1,550,600,175,850,900,425,1100,1150,675], [0x12,4,550,600,175,750,800,375,950,1000,675], [0x12,3,550,600,175,850,900,375,1100,1150,675], [0x12,2,550,600,175,725,775,475,900,950,775], [0x12,1,550,600,175,750,800,575,950,1000,975], [0x26,1,550,600,175,850,900,225,1100,1150,275], [0x1B,3,550,600,200,750,800,375,950,1000,675], [0x1B,2,550,600,200,750,800,325,950,1000,450], [0x1B,1,550,600,175,850,900,375,1100,1150,675], [0x34,1,550,600,175,775,825,575,900,950,1000], [0x34,0,550,600,175,775,825,475,900,950,775], [0x31,3,550,600,350,675,725,725,800,850,1100], [0x31,2,550,600,175,750,800,525,950,1000,875], [0x31,1,550,600,175,850,900,375,1100,1150,675], [0x43,2,550,600,225,850,900,425,1100,1150,675], [0x44,2,550,600,225,850,900,425,1100,1150,675], [0x45,2,550,600,225,850,900,425,1100,1150,675], [0x46,2,550,600,225,850,900,425,1100,1150,675], [0x43,1,800,850,550,950,1000,800,1100,1150,1050], [0x44,1,800,850,550,950,1000,800,1100,1150,1050], [0x45,1,800,850,550,950,1000,800,1100,1150,1050], [0x46,1,800,850,550,950,1000,800,1100,1150,1050], [0x90,0,600,650,200,1200,1300,325,1800,1900,450]];
const isLair = (m) => (m >= 0x69 && m <= 0x80) || m === 0x8E || m === 0x93;
function zoomVec(map, id) { // code35520_getDistanceVectors: [near x3, medium x3, far x3]
  for (const e of ZOOM) if (e[0] === map && e[1] === id) return e.slice(2);
  return map === 0x90 ? [600, 650, 200, 1200, 1300, 325, 1800, 1900, 450] : isLair(map) ? [550, 600, 150, 850, 900, 375, 1100, 1150, 675] : [550, 600, 175, 850, 900, 375, 1100, 1150, 675];
}
const FLYSET = new Set([0x2A, 0x57, 0x18, 0x59, 0x91, 0x76, 0x24, 0x99]), CLIMBSET = new Set([0x4F, 0x50, 0x9E]), DIVESET = new Set([0x2B, 0x2C, 0x39, 0x30, 0x78, 0x7F, 0x54, 0x97]);
class DynCam extends Camera {
  constructor(world, s) { super(world, s); this.ctl = this.ctl || null; this.unsim = this.unsim || ''; this.DB40 = this.DB40 ?? 2;
    this.R = this.R || { i: -1, u4: 0, u8: 0, uC: [0, 0, 0], u18: 0, u1C: [0, 0, 0], u28: 0, u2C: 0, u2D: 0, u2E: 0, u2F: 0 };   // rail camera (D_8037DBE0)
    this.A = this.A || { DA0: 0, DA4: 0, DA8: 0, DAC: F(100), DB0: 0, DB4: 0 };   // C-Left / C-Right turn (dynamicCamA.c data)
    this.R13 = this.R13 || { DBA0: 0, DBA4: 0, DBA8: 0, DBAC: 0 };                // R camera (dynamicCam13.c)
    this.vb = this.vb || { st: 0 }; this.vpYaw = this.rot[1]; }
  // func_802BD3CC: the point on Banjo the camera looks at (water: the height follows the surface while he is in or just out of it)
  _tgt1(pl) { const a = vcopy(pl.pos); let fl = pl.floorY;
    if (pl.wasWater && !DIVESET.has(pl.state)) { const w = F(pl.waterY), w2 = fsub(w, 500.0); fl = ml_map_f(a[1], fsub(w, 80.0), w2, w, w2); }
    if (fadd(fl, this.D974) < a[1]) a[1] = fadd(a[1], fsub(80.0, this.D974)); else a[1] = fadd(fl, 80.0); return a; }
  _target(pl) { const m = this.DB40;   // func_802C02D4: 1 = the point on Banjo, 2 / 6 = that point + the lead offset, 4 = Banjo + 60, 5 = lead offset at Banjo's height + 60
    if (m === 1) return this._tgt1(pl); if (m === 4) return [pl.pos[0], fadd(pl.pos[1], 60.0), pl.pos[2]];
    if (m === 3) { const b = pl.poleBottom || pl.pos; return [F(b[0]), fadd(pl.pos[1], 90.0), F(b[2])]; }   // func_802C01DC (climbing)
    const a = vadd(this._tgt1(pl), this.D9B8); if (m === 5) a[1] = fadd(pl.pos[1], 60.0); return a; }
  _height(pl) { let fl = pl.floorY; const s1c = fadd(fadd(this.D9A0, 35.0), 20.0); if (pl.wasWater) fl = F(pl.waterY);   // func_802BD51C
    if (fsub(pl.pos[1], fl) > 130.0) this.D978 = fsub(fadd(pl.pos[1], this.D99C), 130.0); else this.D978 = fadd(this.D99C, fl);
    if (this.D978 < s1c) this.D978 = s1c; return this.D978; }
  // ---- gccube.c: which trigger sphere group Banjo's latched point is in
  _zfind(p, h, m) { const Z = this.W.camData.zones; const top = p[1] + (h >> 1), bot = p[1] - (h >> 1);   // func_80306EF4
    for (let gi = 0; gi < Z.length; gi++) for (const s of Z[gi].s) { if (!(s[4] & m)) continue;
      if (!((!(m & 1) && (s[4] & 2)) || (top >= s[1] && bot < s[1]))) continue;
      const dx = p[0] - s[0], dz = p[2] - s[2]; if (dx * dx + dz * dz < s[3] * s[3]) return gi; }
    return -1; }
  _zcheck(p, gi, si, h, m) { const S = this.W.camData.zones[gi].s; const top = p[1] + (h >> 1), bot = p[1] - (h >> 1);   // func_80307504
    const hit = (s) => (s[4] & m) && ((!(m & 1) && (s[4] & 2)) || (!(top < s[1]) && bot < s[1])) && ((p[0] - s[0]) * (p[0] - s[0]) + (p[2] - s[2]) * (p[2] - s[2]) < s[3] * s[3]);
    if (S[si] && hit(S[si])) return si; for (let k = 0; k < S.length; k++) if (hit(S[k])) return k; return -1; }
  _zone(pf, h, m) { const c = this.ctl; const p = [Math.trunc(pf[0]), Math.trunc(pf[1]), Math.trunc(pf[2])];   // func_803077FC
    if (c.g === -1) { c.g = this._zfind(p, h, m); if (c.g === -1) { c.si = -1; return false; } }
    c.si = this._zcheck(p, c.g, c.si === -1 ? 0 : c.si, h, m); if (c.si >= 0) return true;
    c.g = this._zfind(p, h, m); if (c.g === -1) { c.si = -1; return false; }
    c.si = this._zcheck(p, c.g, 0, h, m); if (c.si >= 0) return true; c.g = -1; return false; }
  setState(st, pl) { if (st === this.state) return;   // ncDynamicCamera_setState: end of the old state, init of the new one
    if (this.state === 0x12) { this.R = { i: -1, u4: F(0), u8: F(0), uC: [0, 0, 0], u18: F(0), u1C: [0, 0, 0], u28: 0, u2C: 0, u2D: this.R.u2D, u2E: 0, u2F: 0 }; this.D97C = F(110); this.D980 = F(180); }   // ncDynamicCam12_end
    this.state = st;
    if (st === 0xB) { this.D9D4 = F(5.0); this.D9D8 = F(10.0); this.D9EC = F(3.0); this.D9F0 = F(8.0); this.DB40 = 2; this.DB70 = func_8025801C(vsub(this.pos, this._target(pl))); }   // ncDynamicCamB_init
    else if (st === 0x11) { this.DAE5 = 1; this.DB40 = 1; }
    else if (st === 0x8) this.DB0E = 1;
    else if (st === 0x12) { this.DB40 = 4; this.D9D4 = F(5.0); this.D9D8 = F(10.0); this.D9EC = F(3.0); this.D9F0 = F(8.0); this.D97C = F(100); this.D980 = F(100); }   // dynamicCam12_init
    else if (st === 0x13) { this.D9EC = F(5.0); this.D9F0 = F(8.0); this.D9D4 = F(8.0); this.D9D8 = F(15.0); this.DB40 = 6;                                       // ncDynamicCam13_init
      this.vb = { st: 1, dur: F(0.5), rem: F(0.5), pos: vcopy(this.pos), rot: vcopy(this.rot) }; this._r069c(pl); this.R13.DBA4 = mlNormalizeAngle(F(pl.yaw + 180.0)); }
    else if (st === 0xA) { /* ncDynamicCamA_init: nothing */ }
    else if (st === 0x3) { this.D984 = F(10.0); this.D988 = F(20.0); this.D98C = F(120.0); this.D990 = F(200.0); this.DB40 = 4; this.DC10 = F(600.0); }   // ncDynamicCam3_init (underwater)
    else if (st === 0x4) { this.D984 = F(10.0); this.D988 = F(20.0); this.D98C = F(120.0); this.D990 = F(200.0);                                          // ncbafly_init (flying)
      if (this.W.camData && this.W.camData.map === 0x90) { this.FB10 = F(10.0); this.FB14 = F(800.0); this.FB18 = F(1350.0); } else { this.FB10 = F(2.0); this.FB14 = F(800.0); this.FB18 = F(350.0); }
      this.FB1C = F(2.0); this.FB20 = F(90.0); }
    else if (st === 0x10) { this.D9D4 = F(4.0); this.D9D8 = F(16.0); this.D9EC = F(1.1); this.D9F0 = F(14.0); this.DB40 = 3;                               // ncDynamicCam10_init (climbing)
      this.DAA0 = func_8025801C(vsub(this.pos, this._tgt10(pl))); }
    else this.unsim = this.unsim || ('camera state 0x' + st.toString(16) + ' is not simulated'); }
  _tgt10(pl) { this.DB40 = CLIMBSET.has(pl.state) ? 3 : 1; return this._target(pl); }   // func_802BF0E0
  _dist(id) { const c = this.ctl; const v = zoomVec(this.W.camData.map, id); c.dist = v;   // func_80290BC0
    if (c.zoom === 3 && v[6] === 0) c.zoom = 2;
    const k = (c.zoom - 1) * 3; if (c.zoom >= 1 && c.zoom <= 3) { this.D994 = F(v[k]); this.D998 = F(v[k + 1]); this.D99C = F(v[k + 2]); } }
  _inNode(pl) { const c = this.ctl; const N = this.W.camData.nodes; const nd = c.node === -1 ? null : N[c.node];   // func_80290D48
    if (!nd) { this._dist(0); return false; }
    if (nd.type === 4) { this._dist(nd.id); return false; }
    if (nd.type === 3) { this.setState(0x11, pl);   // func_802BF798
      this.DAE4 = nd.flag & 1; this.DAD0 = vadd(nd.pos.map(F), nd.pyr.map(F)); this.DAC0 = nd.pos.map(F); this.D9EC = F(nd.hs); this.D9F0 = F(nd.vs); this.D9D4 = F(nd.rot); this.D9D8 = F(nd.acc);
      this.DAE0 = F(nd.close); this.DADC = F(nd.far); this.DAE5 = 0; c.mode = 9; return true; }
    if (nd.type === 1) { this.setState(0x8, pl);    // ncDynamicCam8_func_802BF9B8
      this.DB0C = nd.flag & 2 ? 1 : 0; this.DB0D = nd.flag & 1; this.DB00 = vadd(nd.pos.map(F), nd.pyr.map(F)); this.DAF0 = nd.pos.map(F); this.D9EC = F(nd.hs); this.D9F0 = F(nd.vs); this.D9D4 = F(nd.rot); this.D9D8 = F(nd.acc);
      this.DB0E = 0; c.mode = 9; return true; }
    return false; }
  _zoomKey(pl) { const c = this.ctl; if (!c.kp.Cd || c.t7 !== 0) return;   // func_80290F14 (C-Down pressed; not while firing eggs backwards)
    if (c.zoom === 1) c.zoom = 2; else if (c.zoom === 2) c.zoom = c.dist[6] ? 3 : 1; else c.zoom = 1; c.t7 = F(0.4); }
  control(pl, dt) { const c = this.ctl; if (!c || !this.W.camData) return;   // cameraMode_update
    // Claude 2026-11-25: what the player code asked of the camera during its own update (it runs before this):
    // func_802914CC(n) 'set', func_80291548() 'clear', the flight camera's values (nc/ba/fly.c ncbafly_func_802BFE50 / FE74)
    const setMode = (m) => { if (c.mode === 0xA && m !== c.mode) c.force = 1; c.mode = m; };   // func_80291488
    const ask = (n) => { c.pend = n; if (c.mode !== 9 && c.mode !== 0xA) { setMode(1); this.setState(n, pl); } };   // func_802914CC
    for (const q of pl.camReq || []) {
      if (q[0] === 'set') ask(q[1]);
      else if (q[0] === 'clear') { c.pend = 0; if (c.mode !== 9 && c.mode !== 0xA) setMode(2); }
      else if (q[0] === 'flyp') { this.FB10 = F(q[1]); this.FB14 = F(q[2]); this.FB18 = F(q[3]); }
      else if (q[0] === 'flym') { this.FB1C = F(q[1] ? 6 : 2); this.FB20 = F(q[1] ? 270 : 90); } }
    { // bakey_pressed + bainput_isEnabled: a C button counts on the update it goes down, unless the move it started this update took it
      // (C-Left the update talon trot starts, C-Right the update wonderwing starts, C-Down while firing eggs backwards)
      const h = c.kh || {}, p = pl.pad || {}, ent = pl.state !== c.pst;
      c.kp = { Cd: !!p.Cd && !h.Cd && pl.state !== 0xA, Cl: !!p.Cl && !h.Cl && !(ent && pl.state === 0x14), Cr: !!p.Cr && !h.Cr && !(ent && pl.state === 0x1A) };
      c.kh = { Cd: !!p.Cd, Cl: !!p.Cl, Cr: !!p.Cr }; c.pst = pl.state; }
    if (c.t7 !== 0) c.t7 = ml_max_f(0, fsub(c.t7, dt));
    const fly = FLYSET.has(pl.state), climb = CLIMBSET.has(pl.state);   // func_80290298
    if (c.force || pl.stable || pl.wasWater || climb || pl.state === 0xB) c.latch = pl.pos.map(F);
    if (fly) c.node = -1; else c.node = this._zone(c.latch, 300, pl.wasWater ? 6 : 1) ? this.W.camData.zones[c.g].node : -1;
    c.force = 0;
    const rHeld = !!(pl.pad && pl.pad.R);
    const underCam = () => { if (!DIVESET.has(pl.state)) return false; this.setState(0x3, pl); c.mode = 0xB; if (this.W.camData.map === 0xB && pl.pos[1] < 1201.0) this.DC10 = F(1100.0); return true; };   // func_80290E8C
    const turn = (m) => { if (c.kp.Cl && this._startA(pl, -45.0)) { c.mode = m; return true; } if (c.kp.Cr && this._startA(pl, 45.0)) { c.mode = m; return true; } return false; };   // func_8029105C
    const pend = () => { if (c.pend) { c.mode = 1; this.setState(c.pend, pl); return true; } return false; };
    switch (c.mode) {
      case 9: if (this._inNode(pl)) break; if (!pend()) c.mode = 2; break;
      case 5: case 6: case 0: break;
      case 0xA: if (this.R.u28 < 1) c.mode = 2; break;                                               // func_80291328: the rail let go
      case 7: if (this._inNode(pl)) break; if (underCam()) break;   // func_80291268: a C turn is running
        this._zoomKey(pl); if (!turn(7) && this.A.DB0) c.mode = 2; break;
      case 4: case 0xC: if (this._inNode(pl)) break; if (underCam()) break;   // func_802911E0: the R camera
        if (turn(7)) break; this._zoomKey(pl);
        if (rHeld) this.R13.DBA4 = mlNormalizeAngle(F(pl.yaw + 180.0)); else if (Math.abs(mlDiffDegF(this.R13.DBA4, this.R13.DBA8)) < 4.0) c.mode = 2; break;
      case 1: if (!this._inNode(pl) && this.state === 0x10) { this._zoomKey(pl); turn(8); } break;                 // func_80291108: a camera the player code asked for; on a pole C-Left / C-Right still turn it
      case 8: if (this._inNode(pl)) break; this._zoomKey(pl); if (!turn(8) && this.A.DB0) ask(0x10); break;        // func_802912D0: that turn is running; back to the pole camera when it ends
      default: if (pend()) break;
        if (this._inNode(pl)) break;                                          // func_80291154
        if (underCam()) break;
        if (rHeld) { this.setState(0x13, pl); c.mode = 4; this._zoomKey(pl); }
        else { const t = turn(7); this._zoomKey(pl); if (!t) this.setState(0xB, pl); } }
  }
  // ---- rail camera (state 0x12, nc/dynamicCam12.c): trigger boxes (setup category 4, actor 0x16..0x29; 0x2A = let go) put the camera on a spline
  _spl(i) { const D = this.W.camData; D._spl = D._spl || D.splines.map(q => new Spline(q)); return D._spl[i]; }
  _los(S, t, C) { const hit = (q) => !!this.W.line(vcopy(C), vcopy(q), [0, 0, 0], 0x5E0000);   // func_802453DC(spline, t, camera, 0x400000 | 0x1E0000)
    if (!hit(S.ev(t))) return t; if (!hit(S.ev(F(1)))) return F(1); if (!hit(S.ev(F(0)))) return F(0); return t; }
  _c11c8(pl, arg0, dt) { const R = this.R, S = this._spl(R.i);   // func_802C11C8: 0 = off the end of the rail, 1 = moving, 2 = settled
    const tg = [fadd(pl.pos[0], this.D9B8[0]), fadd(pl.pos[1], 60.0), fadd(pl.pos[2], this.D9B8[2])];   // func_802C0FF4 (target mode 5)
    if (DIVESET.has(pl.state)) { this.D97C = F(20); this.D980 = F(200); } else { this.D97C = F(80); this.D980 = F(200); }
    let sp30; { const t = S.closest(tg);                                                                 // func_802C1030
      if (t === 0 || t === 1) { const p48 = S.ev(t); let p3C = S.ev(F(t === 0 ? t + 0.001 : t - 0.001)); p3C = vadd(set_length(vsub(p3C, p48), 400.0), p48);
        sp30 = s_dist(BK.func_80259554(p48, p3C, tg), arg0); }
      else sp30 = t < R.u8 ? S.arc(t, R.u8) : S.arc(R.u8, t); }
    const p64 = S.ev(S.move(R.u8, F(dt * F(1000)))), p58 = S.ev(S.move(R.u8, F(dt * F(-1000))));
    const sp48 = s_dist(tg, p64), sp44 = s_dist(tg, p58); let dd = F(sp48 - sp44); if (dd < 0) dd = F(-dd);
    if (!(dd > 3)) return 1;
    const sp34 = sp48 < sp44 ? 1 : -1; let sp38 = F(0);
    if (550 < sp30) sp38 = F(ml_map_f(sp30, 550, 650, 0, 1500) * sp34); else if (sp30 < 500) sp38 = F(ml_map_f(sp30, 400, 500, 1500, 0) * -sp34);
    if (Math.abs(R.u4) < Math.abs(sp38)) R.u4 = F(R.u4 + F(sp38 - R.u4) * 0.08); else R.u4 = sp38;
    R.u8 = S.move(R.u8, F(dt * R.u4));
    if ((sp38 > 0 && R.u8 === 1 && !R.u2F) || (sp38 < 0 && R.u8 === 0 && !R.u2E)) return 0;
    return sp38 !== 0 ? 1 : 2; }
  _node(actor, pp) { const D = this.W.camData, C = D.cube; const ci = pp.map(v => { const f = F(v); return Math.trunc(f >= 0 ? F(f / 1000) : F(F(f / 1000) - 1.0)); });   // cubeList_findNodePropByActorIdAndPosition_s32
    const lo = ci.map((v, k) => Math.max(v - 1, C.min[k])), hi = ci.map((v, k) => Math.min(v + 1, C.max[k]));
    const at = (x, y, z) => D.props.find(q => q.actor === actor && q.c[0] === x && q.c[1] === y && q.c[2] === z);
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const n = at(x, y, z); if (n) return n; }
    for (let y = C.min[1]; y <= C.max[1]; y++) for (let x = C.min[0]; x <= C.max[0]; x++) for (let z = C.min[2]; z <= C.max[2]; z++) { const n = at(x, y, z); if (n) return n; }
    return null; }
  _triggers(pl, dt) { const D = this.W.camData, c = this.ctl; if (!D.props || !D.props.length) return;   // gccube.c func_80307CA0 (runs in Banjo's update, before the controller)
    const m = [Math.trunc(pl.pos[0]), Math.trunc(pl.pos[1]), Math.trunc(pl.pos[2])]; const R = this.R;
    for (const q of D.props) { if (q.cat !== 4 || !q.first || q.actor < 0x16 || q.actor > 0x2A) continue;
      if (!(q.pos[0] - q.rad < m[0] && m[0] < q.pos[0] + q.rad && q.pos[1] - q.rad < m[1] && m[1] < q.pos[1] + q.rad && q.pos[2] - q.rad < m[2] && m[2] < q.pos[2] + q.rad)) continue;
      if (q.actor === 0x2A) { if (R.u28) R.u28 = -1; continue; }                                         // func_802C1674: let go of the rail
      const want = q.actor - 0x16 + 0xCC; if (want === R.u28 || R.u28 === -1) continue;                  // func_802C16CC
      const nd = this._node(want, m); if (!nd) continue;
      R.u2E = (nd.scale === 1 || nd.scale === 3) ? 1 : 0; R.u2F = (nd.scale === 2 || nd.scale === 3) ? 1 : 0;
      R.u2D = this.state; const C = vcopy(this.pos); R.uC = C; R.u18 = F(0); R.u28 = want;
      const np = nd.pos.map(F); R.i = D.splines.findIndex(sp => sp.some(pt => F(pt[0]) === np[0] && F(pt[1]) === np[1] && F(pt[2]) === np[2]));   // func_80341EC4
      if (R.i < 0) { this.unsim = this.unsim || 'a rail camera trigger has no rail'; R.u28 = 0; continue; }
      const S = this._spl(R.i); R.u8 = this._los(S, S.closest(C), C); R.u2C = 1; R.u1C = S.ev(R.u8);
      if (this._c11c8(pl, R.u1C, dt) === 1) { this.setState(0x12, pl); c.mode = 0xA; continue; }
      R.u28 = 0; } }
  // ---- C-Left / C-Right (state 0xA, nc/dynamicCamA.c). _startA = ncDynamicCamA_func_802C1DB0: false when the first step of the turn is blocked
  _startA(pl, arg0) { const cp = vcopy(this.pos); const tg = this._target(pl); const d = vsub(cp, tg); const A = this.A;
    A.DAC = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[2], d[2]))); A.DA4 = func_8025801C(d); A.DA8 = F(0); A.DA0 = mlNormalizeAngle(F(A.DA4 + arg0)); A.DB0 = 0;
    const yaw = F(mlNormalizeAngle(F(A.DA4 + F(arg0 / 5.0))) * BAD_DTOR);                               // func_802589E4
    const b = [fadd(fmul(sinf(yaw), A.DAC), tg[0]), cp[1], fadd(fmul(cosf(yaw), A.DAC), tg[2])]; const n = [0, 0, 0];
    if (func_80244D94(this.W, cp, vcopy(b), n, 40.0)) return false; if (func_8024575C(this.W, cp, vcopy(b), 40.0, n, 4)) return false;   // func_802BCE0C
    this.setState(0xA, pl); return true; }
  _updA(pl, frames, dt) { const A = this.A; const s9c = vcopy(this.pos); const tg = this._target(pl);
    if (A.DB0) return;
    { const sp34 = mlDiffDegF(A.DA0, A.DA4); const sp30 = F(F(F(sp34 * dt) * 50) - A.DA8); A.DA8 = F((0.0333 * sp30) * 3);   // func_802BDCE0(.., 50, 3)
      if (Math.abs(sp34) < 0.5 || (Math.abs(A.DA8) > Math.abs(sp34) && F(sp34 * A.DA8) > 0)) { A.DA8 = F(0); A.DA4 = A.DA0; } A.DA4 = mlNormalizeAngle(F(A.DA4 + A.DA8)); }
    A.DB0 = Math.abs(F(A.DA0 - A.DA4)) < 0.5 ? 1 : 0;
    { const d = [fsub(s9c[0], tg[0]), fsub(s9c[2], tg[2])]; A.DAC = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[1], d[1]))); }
    { const n = this._n(frames); for (let i = 0; i < n; i++) { const t14 = fsub(this.D994, A.DAC); const t2 = fsub(fmul(t14, F(0.01)), A.DB4); A.DB4 = fadd(A.DB4, fmul(t2, F(0.008)));   // func_802BDE88
        if (Math.abs(t14) < Math.abs(A.DB4) && 0 <= fmul(A.DB4, t14)) { A.DB4 = F(0); A.DAC = F(this.D994); break; } A.DAC = fadd(A.DB4, A.DAC); } }
    const np = vadd(tg, func_80256E24(0, A.DA4, 0, 0, A.DAC));
    const h = this.DB40 === 3 ? s9c[1] : this._height(pl); np[1] = fadd(s9c[1], fmul(fmul(fsub(h, s9c[1]), dt), 2)); this.pos = np;
    let s78 = 0, s7c = 0;
    if (this._collide()) { A.DB0 = 1; A.DB4 = F(0); s7c = 1; }
    if (this._sightCheck(pl, mlDiffDegF(A.DA0, A.DA4) > 0 ? 2 : 3)) { A.DB4 = F(0); s78 = 1; s7c++; }
    const ang = hv_angles(tg, this.pos); const tr = [mlNormalizeAngle(F(-ang[0])), ang[1], 0];
    if (s7c) { const d = [fsub(this.pos[0], tg[0]), fsub(this.pos[2], tg[2])]; A.DAC = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[1], d[1]))); }
    if (s78) { A.DB0 = 1; this.rot = tr; return; }
    const r = this.rot; const d0 = mlDiffDegF(tr[0], r[0]), d1 = mlDiffDegF(tr[1], r[1]);
    this.rot = [fadd(r[0], fmul(fmul(d0, dt), 4)), fadd(r[1], d1), 0];
    if (A.DB0) A.DB4 = F(0); }
  // ---- R held (state 0x13, nc/dynamicCam13.c): the camera swings behind Banjo; the picture blends over 0.5 s (code_3B2C0.c)
  _r069c(pl) { const tg = this._target(pl); const d = vsub(this.pos, tg); this.R13.DBA0 = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[2], d[2]))); this.R13.DBA8 = func_8025801C(d); this.R13.DBAC = F(0); }
  _updR(pl, frames, dt) { const Q = this.R13; const s54 = vcopy(this.pos); const tg = this._target(pl);
    if (Q.DBA4 !== Q.DBA8) { const sp38 = mlDiffDegF(Q.DBA4, Q.DBA8);   // func_802BDB30(.., 800, 160, 100)
      if (Math.abs(sp38) < 100) Q.DBAC = sp38 < 0 ? ml_map_f(sp38, -0, -100, -10, -160) : ml_map_f(sp38, 0, 100, 10, 160);
      else { let ph = F(800 * dt); if (sp38 < 0) ph = F(-ph); Q.DBAC = F(Q.DBAC + ph); if (Q.DBAC < 0) { if (Q.DBAC < -160) Q.DBAC = F(-160); } else if (160 < Q.DBAC) Q.DBAC = F(160); }
      let sp2C = F(Q.DBAC * dt); if (Math.abs(sp2C) > Math.abs(sp38) && F(sp2C * sp38) > 0) { Q.DBAC = F(0); Q.DBA8 = Q.DBA4; sp2C = F(0); }
      Q.DBA8 = mlNormalizeAngle(F(Q.DBA8 + sp2C)); } else Q.DBAC = F(0);
    const d = [fsub(s54[0], tg[0]), fsub(s54[2], tg[2])]; let sp40 = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[1], d[1]))); sp40 = fadd(sp40, fmul(fmul(fsub(this.D994, sp40), dt), 2));
    const np = vadd(tg, func_80256E24(0, Q.DBA8, 0, 0, sp40));
    const h = this._height(pl); np[1] = fadd(s54[1], fmul(fmul(fsub(h, s54[1]), dt), 2)); this.pos = np;
    if (this._collide() && this._sightCheck(pl, 0)) this._r069c(pl);
    const ang = hv_angles(tg, this.pos); const tr = [mlNormalizeAngle(F(-ang[0])), ang[1], 0];
    const r = this.rot; const d0 = mlDiffDegF(tr[0], r[0]); this.rot = [fadd(r[0], fmul(fmul(d0, dt), 4)), tr[1], 0]; }
  _viewportYaw(dt) { const v = this.vb; if (!v || v.st === 0) return this.rot[1];   // func_802C22C0: what the stick is measured against
    if (v.st === 1) { v.drot = [mlDiffDegF(v.rot[0], this.rot[0]), mlDiffDegF(v.rot[1], this.rot[1])]; v.st = 2; }
    v.rem = fsub(v.rem, dt); if (v.rem <= 0) { v.st = 0; return this.rot[1]; }
    return mlNormalizeAngle(fadd(this.rot[1], fmul(v.drot[1], ml_map_f(v.rem, 0, v.dur, 0, 1)))); }
  update(pl, frames) { this._upd(pl, frames); const dt = this._dt(frames); this.vpYaw = this._viewportYaw(dt); return this.vpYaw; }
  _upd(pl, frames) {
    const dt = this._dt(frames);
    if (this.ctl && this.W.camData) { this._triggers(pl, dt); this.control(pl, dt); }
    if (this.state === 0xB) return super.update(pl, frames);
    this._floorCam(); this.D948 = vcopy(this.pos); this._lead(pl);
    if (this.state === 0x12) { const R = this.R; if (R.i === -1) return this.rot[1];
      if (R.u2C === 1) R.u2C = 2;
      if (R.u28 === -1 || this._c11c8(pl, vcopy(this.pos), dt) === 0) { R.u28 = 0; return this.rot[1]; }
      let cp = this._spl(R.i).ev(R.u8);
      if (R.u18 < 1.0) { const s4c = ml_map_f(R.u18, 0.5, 1.0, 0.05, 0.01); R.u18 = fadd(R.u18, fmul(fmul(F(30), dt), s4c));
        if (R.u18 < 1.0) cp = vadd(R.uC, vscale(vsub(cp, R.uC), R.u18)); }
      this.pos = cp; const tg = this._target(pl); const ang = hv_angles(tg, this.pos);
      this._rotSmooth([mlNormalizeAngle(F(-ang[0])), ang[1], 0], dt); return this.rot[1]; }
    if (this.state === 0xA) { this._updA(pl, frames, dt); return this.rot[1]; }
    if (this.state === 0x10) { const tg = this._tgt10(pl);   // ncDynamicCam10_update (climbing): at the zoom distance from the pole, on the side it started
      const goal = vadd(tg, func_80256E24(0, this.DAA0, 0, 0, this.D994)); this._spring(goal, frames); if (this._collide()) this._sightCheck(pl, 0);
      const ang = hv_angles(tg, this.pos); this._rotSmooth([mlNormalizeAngle(F(-ang[0])), ang[1], 0], dt); return this.rot[1]; }
    if (this.state === 0x4) { const s6c = vcopy(this.pos); const s84 = vadd(this._tgt1(pl), this.D9B8); s84[1] = fadd(s84[1], 40.0);   // ncbafly_update (flying), as FlyCam above
      let p = F(pl.pitch || 0), s3c;
      if (p > 180.0) { s3c = ml_map_f(p, 300, 360, 900, this.FB18); s84[1] = fadd(s84[1], ml_map_f(p, 300, 360, -140, 70)); } else { s3c = this.FB18; s84[1] = fadd(s84[1], 70.0); }
      const s48 = vsub(s6c, s84); let s44 = fsqrt(fadd(fadd(fmul(s48[0], s48[0]), fmul(s48[1], s48[1])), fmul(s48[2], s48[2])));
      const t10 = fmul(fsub(s3c, s44), dt); s44 = fadd(s44, clampAbs(fmul(t10, this.FB10), fmul(dt, this.FB14)));
      const a = hv_angles(s84, s6c); if (p > 180.0 && p < 360.0) p = ml_min_f(100.0, F((360.0 - p) * 1.4));
      let d0 = mlDiffDegF(mlNormalizeAngle(p), a[0]), d1 = mlDiffDegF(mlNormalizeAngle(F(pl.yaw + 180.0)), a[1]);
      d0 = F(d0 * (dt * 0.8)); d1 = fmul(d1, fmul(dt, this.FB1C)); d0 = clampAbs(d0, fmul(dt, 40.0)); d1 = clampAbs(d1, fmul(dt, this.FB20));
      const a0 = mlNormalizeAngle(fadd(a[0], d0)), a1 = mlNormalizeAngle(fadd(a[1], d1));
      this.pos = vadd(s84, func_80256E24(F(-a0), a1, 0, 0, s44)); const b = hv_angles(s84, this.pos); const tr = [F(-b[0]), b[1], 0];
      const n = this._n(frames); const q = vcopy(this.rot);   // func_802BD720 -> func_802BD780
      for (let i = 0; i < n; i++) { let e0 = mlDiffDegF(tr[0], q[0]), e1 = mlDiffDegF(tr[1], q[1]);
        e0 = F(e0 * (0.003333 * this.D984)); e1 = F(e1 * (0.003333 * this.D988)); e0 = clampAbs(e0, F(this.D98C * 0.003333)); e1 = clampAbs(e1, F(this.D990 * 0.003333));
        q[0] = mlNormalizeAngle(fadd(q[0], e0)); q[1] = mlNormalizeAngle(fadd(q[1], e1)); }
      this.rot = q; const pre = vcopy(this.pos); const cl = this._collide(); let sc = null; if (cl) sc = this._sightCheck(pl, 0); if (typeof process !== 'undefined' && process.env && process.env.FLYDBG) console.log('FLYDBG pitch', pl.pitch, 's3c', s3c, 's44', s44, 'pre', pre.join(','), 'collide', cl, 'sight', sc, 'pos', this.pos.join(','), 'D9B8', this.D9B8.join(',')); return this.rot[1]; }
    if (this.state === 0x3) { const s64 = vcopy(this.pos), tg = this._target(pl);   // ncDynamicCam3_update (underwater): behind Banjo at distance DC10
      const d = vsub(s64, tg); let r = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[2], d[2]))); r = fadd(r, clampAbs(fmul(fmul(dt, fsub(this.DC10, r)), 2), fmul(dt, 800.0)));
      const a = hv_angles(tg, s64); let e = F(dt * 0.77 * mlDiffDegF(mlNormalizeAngle(F(pl.yaw + 180.0)), a[1])); e = clampAbs(e, fmul(dt, 300.0)); const yw = mlNormalizeAngle(fadd(a[1], e));
      const off = func_80256E24(0, yw, 0, 0, r); const np = [fadd(tg[0], off[0]), s64[1], fadd(tg[2], off[2])]; const dy = fsub(tg[1], s64[1]);
      if (Math.abs(dy) > 200.0) np[1] = fsub(s64[1], dy > 0 ? fmul(fmul(dt, fsub(200.0, dy)), 2) : fmul(fmul(dt, fsub(-200.0, dy)), 2));
      this.pos = np; if (this._collide()) this._sightCheck(pl, 0);
      const b = hv_angles(tg, this.pos); const tr = [mlNormalizeAngle(F(-b[0])), b[1], 0];
      const n = this._n(frames); const q = vcopy(this.rot);   // func_802BD720 -> func_802BD780
      for (let i = 0; i < n; i++) { let e0 = mlDiffDegF(tr[0], q[0]), e1 = mlDiffDegF(tr[1], q[1]);
        e0 = F(e0 * (0.003333 * this.D984)); e1 = F(e1 * (0.003333 * this.D988)); e0 = clampAbs(e0, F(this.D98C * 0.003333)); e1 = clampAbs(e1, F(this.D990 * 0.003333));
        q[0] = mlNormalizeAngle(fadd(q[0], e0)); q[1] = mlNormalizeAngle(fadd(q[1], e1)); }
      this.rot = q; return this.rot[1]; }
    if (this.state === 0x13) { this._updR(pl, frames, dt); return this.rot[1]; }
    if (this.state === 0x11) { if (!this.DAE5) {
      const t = this._target(pl);
      const d = vsub(this.pos, t); d[1] = 0; let r = fsqrt(fadd(fmul(d[0], d[0]), fmul(d[2], d[2])));
      if (r < this.DAE0) r = this.DAE0; if (this.DADC < r) r = this.DADC;
      const n = vsub(this.DAC0, t); n[1] = 0; const nd = fsqrt(fadd(fmul(n[0], n[0]), fmul(n[2], n[2]))); if (nd < r) r = nd;
      const g = set_length(n, r); g[0] = fadd(g[0], t[0]); g[2] = fadd(g[2], t[2]); g[1] = this.DAC0[1];
      this._spring(g, frames);
      if (this.DAE4) this._collide();
      const a1 = hv_angles(t, this.pos), a2 = hv_angles(t, this.DAD0); const tr = [mlNormalizeAngle(-a1[0]), a1[1], 0];
      if (nd < 150.0) tr[1] = a2[1];
      this._rotSmooth(tr, dt); } }
    else if (this.state === 0x8) { if (!this.DB0E) {
      const g = [this.DAF0[0], this.DB0C ? this.DAF0[1] : this._height(pl), this.DAF0[2]];
      this._spring(g, frames); if (this.DB0D) this._collide();
      const t = vadd(this._tgt1(pl), this.D9B8); const d = vsub(t, this.pos);
      const a1 = hv_angles(t, this.pos), a2 = hv_angles(t, this.DB00); const tr = [mlNormalizeAngle(-a1[0]), a1[1], 0];
      if (fsqrt(fadd(fmul(d[0], d[0]), fmul(d[2], d[2]))) < 100.0) tr[1] = a2[1];
      this._rotSmooth(tr, dt); } }
    return this.rot[1];
  }
}
const Cam11 = DynCam;
// build the camera from the RAM block that starts at PAL 0x8037E310 (0x2D4 bytes, hex): { cam, state }. cam is null for states that are not simulated.
// ctl (optional) = the controller values from bkstate.js (camCtl.ctl); the room's zones and nodes must be in world.camData for the controller to run.
function fromRam(world, h, base = 0x8037E310, ctl = null, rate = 50) {   // NTSC: the same block layout (pass the NTSC block with the default base) and rate 60
  const fl = (a) => { const b = new DataView(new ArrayBuffer(4)); b.setUint32(0, parseInt(h.substr((a - base) * 2, 8), 16) >>> 0); return b.getFloat32(0); }; const u8 = (a) => parseInt(h.substr((a - base) * 2, 2), 16); const v3 = (a) => [0, 1, 2].map(i => fl(a + 4 * i));
  const st = {}; for (const k of ['D948', 'pos', 'rot', 'D9A8', 'D9B8', 'D9C8', 'D9E0', 'DB78', 'DB84', 'DB90']) st[k] = v3(RAM_PAL[k]);
  for (const k of ['D974', 'D978', 'D97C', 'D980', 'D984', 'D988', 'D98C', 'D990', 'D994', 'D998', 'D99C', 'D9A0', 'D9D4', 'D9D8', 'D9EC', 'D9F0', 'DB70', 'DB9C']) st[k] = fl(RAM_PAL[k]);
  st.D9F6 = u8(RAM_PAL.D9F6); const state = u8(RAM_PAL.state); st.state = state; st.DB40 = u8(RAM_PAL.DB40);
  Object.assign(st, { DAC0: v3(0x8037E490), DAD0: v3(0x8037E4A0), DADC: fl(0x8037E4AC), DAE0: fl(0x8037E4B0), DAE4: u8(0x8037E4B4), DAE5: u8(0x8037E4B5),
    DAF0: v3(0x8037E4C0), DB00: v3(0x8037E4D0), DB0C: u8(0x8037E4DC), DB0D: u8(0x8037E4DD), DB0E: u8(0x8037E4DE) });
  if (ctl) st.ctl = Object.assign({ t7: 0 }, JSON.parse(JSON.stringify(ctl))); st.rate = rate;
  const i32 = (a) => parseInt(h.substr((a - base) * 2, 8), 16) | 0;
  st.R = { i: i32(0x8037E5B0), u4: fl(0x8037E5B4), u8: fl(0x8037E5B8), uC: v3(0x8037E5BC), u18: fl(0x8037E5C8), u1C: v3(0x8037E5CC), u28: i32(0x8037E5D8), u2C: u8(0x8037E5DC), u2D: u8(0x8037E5DD), u2E: u8(0x8037E5DE), u2F: u8(0x8037E5DF) };
  st.DC10 = fl(0x8037E5E0);
  st.R13 = { DBA0: fl(0x8037E570), DBA4: fl(0x8037E574), DBA8: fl(0x8037E578), DBAC: fl(0x8037E57C) };
  if (state === 0xB || state === 0x11 || state === 0x8 || state === 0x3 || (state === 0x12 && world.camData && world.camData.splines)) return { cam: new DynCam(world, st), state };
  return { cam: null, state };
}
const RAM_PAL = { D948: 0x8037E318, pos: 0x8037E328, rot: 0x8037E338, D974: 0x8037E344, D978: 0x8037E348, D97C: 0x8037E34C, D980: 0x8037E350,
  D984: 0x8037E354, D988: 0x8037E358, D98C: 0x8037E35C, D990: 0x8037E360, D994: 0x8037E364, D998: 0x8037E368, D99C: 0x8037E36C, D9A0: 0x8037E370,
  D9A8: 0x8037E378, D9B8: 0x8037E388, D9C8: 0x8037E398, D9D4: 0x8037E3A4, D9D8: 0x8037E3A8, D9E0: 0x8037E3B0, D9EC: 0x8037E3BC, D9F0: 0x8037E3C0,
  D9F6: 0x8037E3C6, state: 0x8037E3C4, DB40: 0x8037E510, DB70: 0x8037E540, DB78: 0x8037E548, DB84: 0x8037E554, DB90: 0x8037E560, DB9C: 0x8037E56C };
const api = { Camera, DynCam, Cam11, Spline, fromRam, zoomVec, FlyCam, RAM_PAL, hv_angles, func_80256E24, func_8025801C };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKCAM = api;
})(typeof self !== 'undefined' ? self : this);
