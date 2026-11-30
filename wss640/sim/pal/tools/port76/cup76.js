// cup76.js -- Claude 2026-11-19: the C-Up dive (bk_cup_twdump.lua) in the emulator-free simulator (port76).
// Adds to stops76's update: the first-person camera's EXIT blend (nc/ba/1p.c __ncba1p_getPositionAndRotation_exiting): for 1 s after
// leaving first person the viewport yaw (what the stick is measured against) goes from the eye yaw to the dynamic camera's yaw over the
// first 0.5 s, eased with func_80257658. The dive leaves first person with Down held, so the trot walk and the fall use that blend.
'use strict';
const fs = require('fs');
const SIM = require(__dirname + '/sim76.js'); const STP = require(__dirname + '/stops76.js'); const BM = require(__dirname + '/../../bkmove.js'); const BK = global.BK;
const F = Math.fround; const { lib } = BM; const norm = lib.mlNormalizeAngle;
function ml_map_f(v, i0, i1, o0, o1) { v = F(v); i0 = F(i0); i1 = F(i1); o0 = F(o0); o1 = F(o1); if (i1 !== i0) { const r = F(F(F(F(v - i0) / F(i1 - i0)) * F(o1 - o0)) + o0);
  if (o0 < o1) { if (r > o1) return o1; if (r < o0) return o0; } else { if (r < o1) return o1; if (r > o0) return o0; } return r; } return o1; }
const g1 = (v) => F((BK.lib_sinf(F(v * 3.141592654 + -3.141592654 / 2)) + 1) / 2.0);   // func_802575BC
const ease2 = (a, b, c, d, e) => ml_map_f(g1(g1(ml_map_f(a, b, c, 0, 1))), 0, 1, d, e);   // func_80257CF8
function diffDeg(a, b) { let d = F(a - b); while (d > 180) d = F(d - 360); while (d <= -180) d = F(d + 360); return d; }
function update(s, i) { const w0 = !!s.P.inWater; STP.update(s, i); if (s.warped) return; const P = s.P, fp = P.fp, cam = s.cam;
  // BizHawk: the update in which Banjo enters the water is followed by one long (4-frame) slot (with the no-lag patch only the slot is lost)
  if (s.lagAtWater && !w0 && P.inWater && !s.lagDone) { s.sch.skip = 1; s.lagDone = true; }
  if (fp && fp.state === 3) { if (fp.xt === undefined) fp.xt = F(1);
    fp.xt = F(fp.xt - P.dt); if (fp.xt < 0) fp.xt = F(0);
    const dyn = cam.vpYaw !== undefined ? cam.vpYaw : cam.rot[1]; const zin = norm(fp.eye);
    cam.vpYaw = norm(F(zin + ease2(fp.xt, 1.0, 0.5, 0.0, diffDeg(dyn, zin))));
    if (fp.xt === 0) fp.state = 4; }
  else if (fp && fp.state === 2 && P.state === 0x9A) cam.vpYaw = norm(fp.eye); }   // first person, idle: the viewport looks along the eye (the dive waits there > 2 s, so the view's own smoothing has settled)
// bsbtrot_fall_update: "if (player_inWater()) next = BS_4C_LANDING_IN_WATER" (missing from bkmove.js's water table: without it a trot fall
// into the water sinks like the trot exit does; the game gives a shallow landing there)
{ const S = BM.S; const orig = lib.UPDATE[S.TROT_FALL]; lib.UPDATE[S.TROT_FALL] = function () { this._wt = function () { return this.inWater ? S.LAND_WATER : 0; }; orig.call(this); this._wt = null; }; }
const KEYMAP = { 'C Left': 'Cl', 'C Right': 'Cr', 'C Down': 'Cd', 'R': 'R' };
// frames of the dump script from the start state (trot, Z held): [sx, sy, keys]; f0 = first swim row (1-based)
function script(d, Fn, SK, camSpec, p) { const fr = []; const st = (sx, sy, keys) => fr.push([sx, sy, Object.fromEntries((keys || []).map(k => [k, true]))]); const rep = (n, sx, sy, keys) => { for (let i = 0; i < n; i++) st(sx, sy, keys); };
  const SX = SK === 'UL' ? -80 : SK === 'UR' ? 80 : 0, SY = SK === 'U' ? 127 : 80;
  rep(2, 0, 0, ['Z', 'Cu']); rep(60, 0, 0, ['Z']);
  if (d !== 'N') { const sx = d === 'L' ? -128 : 127; rep(Fn - 1, sx, 0, ['Z']); st(sx, 0, ['Z', 'Start']); rep(40, 0, 0, ['Z']); rep(6, 0, 0, ['Z', 'Start']); }
  rep(64, 0, 0, ['Z']); rep(2, 0, 0, ['Z', 'Cu']); rep(266, 0, 0, ['Z']);
  if (camSpec) { for (const part of camSpec.split(';')) { const [kk, nn] = part.split(':'); for (let k = 0; k < +nn; k++) { rep(3, 0, 0, ['Z', KEYMAP[kk]]); rep(20, 0, 0, ['Z']); } rep(60, 0, 0, ['Z']); } rep(340, 0, 0, ['Z']); }
  rep(2, 0, 0, ['Z', 'Cu']); rep(1, 0, 0, ['Z']); rep(120, 0, -128, ['Z']);
  const nPre = fr.length;
  rep(2, 0, -128, ['Z', 'Cu']); rep(Math.max(0, p - 3), 0, -128, ['Z']); rep(6, 0, -128, ['Z', 'Start']); rep(40, SX, SY, []); rep(6, SX, SY, ['Start']);
  return { frames: fr, nPre, f0: fr.length + 1, SX, SY }; }
function nPauses(pre) { return pre.reduce((n, fr, j) => n + (fr[2].Start && !(j > 0 && pre[j - 1][2].Start) ? 1 : 0), 0) / 2; }
module.exports = { update, script, nPauses, SIM, STP, BM };
