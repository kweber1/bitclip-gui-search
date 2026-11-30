// rail76.js -- Claude 2026-11-08: the 640 note-door room's tunnel rail camera (dynamic camera state 0x12, nc/dynamicCam12.c) and the
// B -> 0x12 switch (radius trigger node, setup 0x76: actor 0x17, category 4, at (0,-500,-1558), radius 315; func_80307CA0 box test on the
// truncated player position; func_802C16CC). Exact JS port of the GPU model's C code (swim76.cu r_eval / r_move / r_scan / r_closest /
// r_arc / r_c11c8 / r_trigger / r_update), which matches the console bit-for-bit on 7 traced routes. Float ops are Math.fround'ed;
// the C code's double steps stay double.
'use strict';
const F = Math.fround;
const P = [[0, -500, 655], [0, -500, -698], [0, -500, -1417], [0, -500, -2185]].map(p => p.map(F)); // struct56s, PAL RDRAM 0x128D30
const DT = F(2 * (1.0 / 60));   // NTSC
function mapf(v, i0, i1, o0, o1) { v = F(v); i0 = F(i0); i1 = F(i1); o0 = F(o0); o1 = F(o1); let r;
  if (i1 !== i0) { r = F(F(F(F(v - i0) / F(i1 - i0)) * F(o1 - o0)) + o0); if (o0 < o1) { if (r > o1) return o1; if (r < o0) return o0; } else { if (r < o1) return o1; if (r > o0) return o0; } return r; }
  return o1; }
// func_80340BE4 (Catmull-Rom; double coefficients stored to float, single-precision Horner, double final add)
function r_eval(x) { x = F(x); const L = 4; const cx = x < 0 ? 0 : (1 < x ? F(1) : x); const temp = F(cx * F(L - 1)); let a3 = Math.trunc(temp); if (a3 > L - 1) a3 = L - 1; x = F(temp - F(a3)); const d = [0, 0, 0];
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
function sq3f(a, b, c) { return F(F(F(a * a) + F(b * b)) + F(c * c)); }
function r_len(a, b) { const v = sq3f(F(a[0] - b[0]), F(a[1] - b[1]), F(a[2] - b[2])); return v !== 0 ? F(Math.sqrt(v)) : 0; }
function r_dist(a, b) { return F(Math.sqrt(sq3f(F(a[0] - b[0]), F(a[1] - b[1]), F(a[2] - b[2])))); }
// func_80323A48 (no loop point): move from t by arc length arg3
function r_move(arg2, arg3) { arg2 = F(arg2); arg3 = F(arg3); let spF4, spDC, spB8, var_f22, var_f24, var_f26 = 0.0, var_f28 = 0.01, sp94;
  if (arg3 === 0) return arg2;
  if (arg3 < 0) { arg3 = F(-arg3); var_f28 = -var_f28; }
  spB8 = arg2; spF4 = r_eval(F(spB8));
  for (;;) {
    var_f24 = spB8 + var_f28;
    if (var_f28 > 0.0) { if (var_f24 >= 1.0) { var_f24 = 1.0; spDC = r_eval(1); } else spDC = r_eval(F(var_f24)); }
    else { if (var_f24 < 0.0) var_f24 = 0; spDC = r_eval(F(var_f24)); }
    var_f22 = var_f26 + r_len(spF4, spDC);
    let ad = F(arg3 - var_f22); if (ad < 0) ad = F(-ad); sp94 = ad < 0.1;
    if (var_f22 < arg3 || sp94) { var_f26 = var_f22; spB8 = var_f24; spF4 = spDC; if (var_f28 > 0.0) { if (spB8 === 1.0) break; } else if (spB8 === 0.0) break; }
    else var_f28 *= 0.5;
    let aq = F(var_f28); if (aq < 0) aq = F(-aq); if (!(!sp94 && 1e-7 < aq)) break;
  }
  return F(spB8); }
function r_scan(p, mn, mx, step) { mn = F(0 > mn ? 0 : mn); mx = F(1 < mx ? 1 : mx); step = F(step); let f24 = F(1e8), f28 = mn, f20 = mn;
  for (;;) { const q = r_eval(f20); const f2 = sq3f(F(p[0] - q[0]), F(p[1] - q[1]), F(p[2] - q[2])); if (f2 < f24) { f24 = f2; f28 = f20; }
    if (f20 === mx) break; f20 = F(f20 + step); if (f20 > mx) f20 = mx; }
  return f28; }
function r_closest(p) { // func_803243D0
  let s = F(0.01); let t = r_scan(p, 0, 1, s);
  for (let i = 0; i < 5; i++) { const lo = F(t - s), hi = F(t + s); s = F((s / 10.0) * 2); t = r_scan(p, lo, hi, s); }
  const a = r_eval(t), b = r_eval(1);
  const da = sq3f(F(p[0] - a[0]), F(p[1] - a[1]), F(p[2] - a[2])), db = sq3f(F(p[0] - b[0]), F(p[1] - b[1]), F(p[2] - b[2]));
  return da < db ? t : F(1); }
function r_arc(a, b) { a = F(a); b = F(b); const st = F(F(b - a) / F(15)); let f22 = F(0);
  if (F(b - a) < 1e-6) return F(0);
  let f20 = a; let p = r_eval(f20);
  while (F(f20 + st) < b) { f20 = F(f20 + st); const q = r_eval(f20); f22 = F(f22 + r_len(p, q)); p = q; }
  f22 = F(f22 + r_len(p, r_eval(b))); return f22; }
// func_802C11C8: c = { camt, camu4 } (unk8, unk4); tg = (P + B, Py + 60); returns 0 / 1 / 2
function c11c8(c, tg) {
  const t = r_closest(tg); let sp30;
  if (t === 0 || t === 1) sp30 = F(0); else sp30 = t < c.camt ? r_arc(t, c.camt) : r_arc(c.camt, t);
  const p64 = r_eval(r_move(c.camt, F(DT * F(1000)))), p58 = r_eval(r_move(c.camt, F(DT * F(-1000))));
  const sp48 = r_dist(tg, p64), sp44 = r_dist(tg, p58); let dd = F(sp48 - sp44); if (dd < 0) dd = F(-dd);
  if (!(dd > 3)) return 1;
  const sp34 = sp48 < sp44 ? 1 : -1; let sp38 = F(0);
  if (550 < sp30) sp38 = F(mapf(sp30, 550, 650, 0, 1500) * sp34); else if (sp30 < 500) sp38 = F(mapf(sp30, 400, 500, 1500, 0) * -sp34);
  const a28 = Math.abs(c.camu4), a38 = Math.abs(sp38);
  if (a28 < a38) c.camu4 = F(c.camu4 + F(sp38 - c.camu4) * 0.08); else c.camu4 = sp38;
  c.camt = r_move(c.camt, F(DT * c.camu4));
  if ((sp38 > 0 && c.camt === 1) || (sp38 < 0 && c.camt === 0)) return 0;
  return sp38 !== 0 ? 1 : 2; }
function inTrigger(pos) { const ix = Math.trunc(pos[0]), iy = Math.trunc(pos[1]), iz = Math.trunc(pos[2]);
  return -315 < ix && ix < 315 && -815 < iy && iy < -185 && -1873 < iz && iz < -1243; }
module.exports = { r_eval, r_move, r_closest, r_arc, c11c8, inTrigger, mapf, DT, P };
