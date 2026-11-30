// cam76.js -- Claude 2026-11-08: the 640 room camera for the emulator-free route: bkcam.js follow camera (state 0xB) with the in-water
// target / height rules (func_802BD3CC, func_802BD51C), then the tunnel rail (state 0x12, rail76.js) from the switch trigger on.
// update(pl, frames) after the player's update; pl = { pos, yaw, floorY, inWater, waterY }.
'use strict';
const F = Math.fround;
const ROOT = __dirname + '/../..';
const CAM = require(ROOT + '/bkcam.js'); const R = require('./rail76.js');
function mlmap(v, i0, i1, o0, o1) { return R.mapf(v, i0, i1, o0, o1); }
const BASE = 0x8037E310;
function fl(h, off) { return Buffer.from(h.substr(off * 2, 8), 'hex').readFloatBE(0); }
// camera state from a hex dump of 0x8037E310..0x8037E5E4 (bk_76_trace.lua 'cammod')
function camFromHex(h) { const RM = CAM.RAM_PAL; const s = {}; const o = (a) => a - BASE;
  const v3 = (a) => [0, 1, 2].map(i => fl(h, o(a) + 4 * i));
  for (const k of ['D948', 'pos', 'rot', 'D9A8', 'D9B8', 'D9C8', 'D9E0', 'DB78', 'DB84', 'DB90']) s[k] = v3(RM[k]);
  for (const k of ['D974', 'D978', 'D97C', 'D980', 'D984', 'D988', 'D98C', 'D990', 'D994', 'D998', 'D99C', 'D9A0', 'D9D4', 'D9D8', 'D9EC', 'D9F0', 'DB70', 'DB9C']) s[k] = fl(h, o(RM[k]));
  s.D9F6 = Buffer.from(h.substr(o(RM.D9F6) * 2, 2), 'hex')[0];
  s.camstate = Buffer.from(h.substr(o(0x8037E3C4) * 2, 2), 'hex')[0];
  s.u8 = fl(h, o(0x8037E5B8)); s.u4 = fl(h, o(0x8037E5B4)); s.u18 = fl(h, o(0x8037E5C8)); s.uC = [0, 1, 2].map(i => fl(h, o(0x8037E5BC) + 4 * i));
  return s; }
class Cam76 extends CAM.Camera {
  constructor(world, s) { super(world, s); this.rail = s.camstate === 0x12; if (this.rail) { this.c = { camt: s.u8, camu4: s.u4 }; this.u18 = s.u18; this.C = s.uC.slice(); } }
  _target(pl) { const a = [pl.pos[0], pl.pos[1], pl.pos[2]]; let sp2c = pl.floorY;
    if (pl.inWater && !pl.under) { const t0 = pl.waterY, t2 = F(t0 - 500.0); sp2c = mlmap(a[1], F(t0 - 80.0), t2, t0, t2); }
    if (F(sp2c + this.D974) < a[1]) a[1] = F(a[1] + F(80.0 - this.D974)); else a[1] = F(sp2c + 80.0);
    return [F(a[0] + this.D9B8[0]), F(a[1] + this.D9B8[1]), F(a[2] + this.D9B8[2])]; }
  _height(pl) { let sp20 = pl.floorY; const s1c = F(F(this.D9A0 + 35.0) + 20.0); if (pl.inWater) sp20 = pl.waterY;
    if (F(pl.pos[1] - sp20) > 130.0) this.D978 = F(F(pl.pos[1] + this.D99C) - 130.0); else this.D978 = F(this.D99C + sp20);
    if (this.D978 < s1c) this.D978 = s1c; return this.D978; }
  _tg(pl) { return [F(pl.pos[0] + this.D9B8[0]), F(pl.pos[1] + 60), F(pl.pos[2] + this.D9B8[2])]; }
  // Claude 2026-11-09: func_802453DC(rail, t, camera, baMarker_8028D694() | 0x1E0000 = 0x5E0000): if the line camera -> rail(t) hits the
  // collision, try rail(1), then rail(0); else keep t. (It was assumed clear; a C-Right-rotated camera on spot 143 L39UR is blocked.)
  _los(t, C) { const hit = (q) => !!this.W.line(C.slice(), q.slice(), [0, 0, 0], 0x5E0000);
    if (!hit(R.r_eval(t))) return t; if (!hit(R.r_eval(F(1)))) return F(1); if (!hit(R.r_eval(F(0)))) return F(0); return t; }
  // marker trigger (runs in the player's frame, before the camera update): func_802C16CC
  trigger(pl) {
    if (this.rail || !R.inTrigger(pl.pos)) return false;
    const C = this.pos.slice(); const c = { camt: this._los(R.r_closest(C), C), camu4: F(0) };   // func_803243D0 + func_802453DC line-of-sight check
    // Claude 2026-11-09: a FAILED trigger still has side effects: func_802C11C8 calls func_802BD82C(80, 200) (20, 200 when diving; the
    // No-Dive file never dives) before it can fail, and the game keeps those follow-camera values (D97C/D980). unk28 = 0 so it retries
    // every update while Banjo is in the box. Found on spot 143 L39UR zoom x2 + C-Right x1 diagonal (camera diverged at the box edge).
    if (R.c11c8(c, this._tg(pl)) !== 1) { this.D97C = F(80); this.D980 = F(200); return false; }
    this.rail = true; this.stateR = false; this.stateA = false; this.c = c; this.u18 = F(0); this.C = C; this.D97C = F(100); this.D980 = F(100);   // dynamicCam12_init: func_802BD82C(100, 100)
    this.D9D4 = F(5); this.D9D8 = F(10); this.D9EC = F(3); this.D9F0 = F(8); return true; }
  // ---- C-Left / C-Right: dynamic camera state 0xA (nc/dynamicCamA.c). startA = ncDynamicCamA_func_802C1DB0 (from the camera mode).
  startA(pl, arg0) { const BK = global.BK; this.stateR = false; const cp = this.pos.slice(); const tg = this._target(pl);
    const d = [F(cp[0] - tg[0]), F(cp[1] - tg[1]), F(cp[2] - tg[2])]; const A = this.A = { DAC: F(Math.sqrt(F(F(d[0] * d[0]) + F(d[2] * d[2])))), DA4: CAM.func_8025801C(d), DA8: F(0), DB0: 0, DB4: this.A ? this.A.DB4 : F(0) };
    A.DA0 = CAM.mlNormalizeAngle(F(A.DA4 + arg0)); const pad = F(arg0 / 5.0); const yaw = F(CAM.mlNormalizeAngle(F(A.DA4 + pad)) * (3.141592654 / 180.0));
    const b = [F(F(BK.lib_sinf(yaw) * A.DAC) + tg[0]), cp[1], F(F(BK.lib_cosf(yaw) * A.DAC) + tg[2])];
    const b2 = b.slice(); const n = [0, 0, 0];   // func_802BCE0C: free line + moving sphere from the camera to the first step
    if (CAM.func_80244D94(this.W, cp, b2, n, 40.0)) return false; if (CAM.func_8024575C(this.W, cp, b2, 40.0, n, 4)) return false;
    this.stateA = true; return true; }
  updateA(pl, frames) { const A = this.A; const dt = F(Math.min(frames * (1.0 / 60), 0.05)); const s9c = this.pos.slice(); const tg = this._target(pl);
    if (A.DB0) return;
    { const sp34 = CAM.mlDiffDegF(A.DA0, A.DA4); const sp30 = F(F(F(sp34 * dt) * 50) - A.DA8); A.DA8 = F((0.0333 * sp30) * 3);   // func_802BDCE0(.., 50, 3)
      if (Math.abs(sp34) < 0.5 || (Math.abs(A.DA8) > Math.abs(sp34) && F(sp34 * A.DA8) > 0)) { A.DA8 = F(0); A.DA4 = A.DA0; } A.DA4 = CAM.mlNormalizeAngle(F(A.DA4 + A.DA8)); }
    A.DB0 = Math.abs(F(A.DA0 - A.DA4)) < 0.5 ? 1 : 0;
    { const d = [F(s9c[0] - tg[0]), F(s9c[2] - tg[2])]; A.DAC = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[1] * d[1])))); }
    { const n = frames * 5;   /* NTSC */ for (let i = 0; i < n; i++) { const t14 = F(this.D994 - A.DAC); const t2 = F(F(t14 * F(0.01)) - A.DB4); A.DB4 = F(A.DB4 + F(t2 * F(0.008)));   // func_802BDE88; PAL: time_getDeltaReal_frames()*6 (US *5), as bkcam LOOP
        if (Math.abs(t14) < Math.abs(A.DB4) && 0 <= F(A.DB4 * t14)) { A.DB4 = F(0); A.DAC = F(this.D994); break; } A.DAC = F(A.DB4 + A.DAC); } }
    const off = CAM.func_80256E24(0, A.DA4, 0, 0, A.DAC); const np = [F(tg[0] + off[0]), F(tg[1] + off[1]), F(tg[2] + off[2])];
    const h = this._height(pl); np[1] = F(s9c[1] + F(F(F(h - s9c[1]) * dt) * 2)); this.pos = np;
    let s78 = 0, s7c = 0;
    if (this._collide()) { A.DB0 = 1; A.DB4 = F(0); s7c = 1; }
    if (this._sightCheck(pl, CAM.mlDiffDegF(A.DA0, A.DA4) > 0 ? 2 : 3)) { A.DB4 = F(0); s78 = 1; s7c++; }
    const ang = CAM.hv_angles(tg, this.pos); const tr = [CAM.mlNormalizeAngle(F(-ang[0])), ang[1], 0];
    if (s7c) { const d = [F(this.pos[0] - tg[0]), F(this.pos[2] - tg[2])]; A.DAC = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[1] * d[1])))); }
    if (s78) { A.DB0 = 1; this.rot = tr; return; }
    const r = this.rot; const d0 = CAM.mlDiffDegF(tr[0], r[0]), d1 = CAM.mlDiffDegF(tr[1], r[1]);
    this.rot = [F(r[0] + F(F(d0 * dt) * 4)), F(r[1] + d1), 0];
    if (A.DB0) A.DB4 = F(0); }
  // ---- R held: dynamic camera state 0x13 (nc/dynamicCam13.c), with the 0.5 s viewport blend func_802C2264 / func_802C22C0
  startR(pl) { this.stateA = false; this.stateR = true; this.D9EC = F(5); this.D9F0 = F(8); this.D9D4 = F(8); this.D9D8 = F(15);
    this.vb = { st: 1, dur: F(0.5), rem: F(0.5), pos: this.pos.slice(), rot: this.rot.slice() }; this._r069c(pl); this.R13.DBA4 = CAM.mlNormalizeAngle(F(pl.yaw + 180.0)); }
  _r069c(pl) { const tg = this._target(pl); const d = [F(this.pos[0] - tg[0]), F(this.pos[1] - tg[1]), F(this.pos[2] - tg[2])]; this.R13 = this.R13 || {};
    this.R13.DBA0 = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[2] * d[2])))); this.R13.DBA8 = CAM.func_8025801C(d); this.R13.DBAC = F(0); }
  holdR(pl) { this.R13.DBA4 = CAM.mlNormalizeAngle(F(pl.yaw + 180.0)); }   // func_802C095C
  doneR() { return Math.abs(CAM.mlDiffDegF(this.R13.DBA4, this.R13.DBA8)) < 4.0; }   // func_802C0640
  updateR(pl, frames) { const Q = this.R13; const dt = F(Math.min(frames * (1.0 / 60), 0.05)); const s54 = this.pos.slice(); const tg = this._target(pl);
    if (Q.DBA4 !== Q.DBA8) { const sp38 = CAM.mlDiffDegF(Q.DBA4, Q.DBA8);   // func_802BDB30(.., 800, 160, 100)
      if (Math.abs(sp38) < 100) Q.DBAC = sp38 < 0 ? R.mapf(sp38, -0, -100, -10, -160) : R.mapf(sp38, 0, 100, 10, 160);
      else { let ph = F(800 * dt); if (sp38 < 0) ph = F(-ph); Q.DBAC = F(Q.DBAC + ph); if (Q.DBAC < 0) { if (Q.DBAC < -160) Q.DBAC = F(-160); } else if (160 < Q.DBAC) Q.DBAC = F(160); }
      let sp2C = F(Q.DBAC * dt); if (Math.abs(sp2C) > Math.abs(sp38) && F(sp2C * sp38) > 0) { Q.DBAC = F(0); Q.DBA8 = Q.DBA4; sp2C = F(0); }
      Q.DBA8 = CAM.mlNormalizeAngle(F(Q.DBA8 + sp2C)); } else Q.DBAC = F(0);
    const d = [F(s54[0] - tg[0]), F(s54[2] - tg[2])]; let sp40 = F(Math.sqrt(F(F(d[0] * d[0]) + F(d[1] * d[1])))); sp40 = F(sp40 + F(F(F(this.D994 - sp40) * dt) * 2));
    const off = CAM.func_80256E24(0, Q.DBA8, 0, 0, sp40); const np = [F(tg[0] + off[0]), F(tg[1] + off[1]), F(tg[2] + off[2])];
    const h = this._height(pl); np[1] = F(s54[1] + F(F(F(h - s54[1]) * dt) * 2)); this.pos = np;
    if (this._collide() && this._sightCheck(pl, 0)) this._r069c(pl);
    const ang = CAM.hv_angles(tg, this.pos); const tr = [CAM.mlNormalizeAngle(F(-ang[0])), ang[1], 0];
    const r = this.rot; const d0 = CAM.mlDiffDegF(tr[0], r[0]); this.rot = [F(r[0] + F(F(d0 * dt) * 4)), tr[1], 0]; }
  // viewport = camera + the fading blend offset (what the stick is measured against)
  viewportYaw(frames) { const v = this.vb; if (!v || v.st === 0) return this.rot[1]; const dt = F(Math.min(frames * (1.0 / 60), 0.05));
    if (v.st === 1) { v.dpos = [0, 1, 2].map(i => F(v.pos[i] - this.pos[i])); v.drot = [CAM.mlDiffDegF(v.rot[0], this.rot[0]), CAM.mlDiffDegF(v.rot[1], this.rot[1])]; v.st = 2; }
    v.rem = F(v.rem - dt); if (v.rem <= 0) { v.st = 0; return this.rot[1]; }
    const t = R.mapf(v.rem, 0, v.dur, 0, 1); return CAM.mlNormalizeAngle(F(this.rot[1] + F(v.drot[1] * t))); }
  // back to the follow camera (ncDynamicCamB_init: func_802C04B0)
  enterB(pl) { this.stateA = false; this.stateR = false; this.D9D4 = F(5); this.D9D8 = F(10); this.D9EC = F(3); this.D9F0 = F(8); const tg = this._target(pl); this.DB70 = CAM.func_8025801C([F(this.pos[0] - tg[0]), F(this.pos[1] - tg[1]), F(this.pos[2] - tg[2])]); }
  update(pl, frames) { this._upd(pl, frames); this.vpYaw = this.viewportYaw(frames); return this.vpYaw; }
  _upd(pl, frames) {
    if (this.stateR) { this._floorCam(); this.D948 = this.pos.slice(); this._lead(pl); this.updateR(pl, frames); return this.rot[1]; }
    if (this.stateA) { this._floorCam(); this.D948 = this.pos.slice(); this._lead(pl); this.updateA(pl, frames); return this.rot[1]; }
    if (!this.rail) return super.update(pl, frames);
    const dt = F(Math.min(frames * (1.0 / 60), 0.05));
    this._floorCam(); this.D948 = this.pos.slice(); this._lead(pl);
    if (R.c11c8(this.c, this._tg(pl)) === 0) return this.rot[1];
    this.D97C = F(80); this.D980 = F(200);   // func_802C11C8: func_802BD82C(80, 200) (not underwater)
    let cp = R.r_eval(this.c.camt);
    if (this.u18 < 1.0) { const s4c = R.mapf(this.u18, 0.5, 1.0, 0.05, 0.01); this.u18 = F(this.u18 + F(F(F(30) * R.DT) * s4c));
      if (this.u18 < 1.0) { const d = [0, 1, 2].map(i => F(F(cp[i] - this.C[i]) * this.u18)); cp = [0, 1, 2].map(i => F(this.C[i] + d[i])); } }
    this.pos = cp;
    const tgt = [pl.pos[0], F(pl.pos[1] + 60), pl.pos[2]]; const ang = CAM.hv_angles(tgt, this.pos);
    this._rotSmooth([CAM.mlNormalizeAngle(F(-ang[0])), ang[1], 0], dt);
    return this.rot[1]; }
}
module.exports = { Cam76, camFromHex };
