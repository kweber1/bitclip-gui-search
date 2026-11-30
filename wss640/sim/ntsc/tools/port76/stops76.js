// NTSC TEST PORT (Claude 2026-11-29) of port76: 60 Hz (dt 1/30 per update), camera loop x5, user's PAL input rows stretched x 6/5 in time. NOT yet checked against an NTSC emulator trace.
// stops76.js -- Claude 2026-11-08: emulator-free bk_76_twirl_dump2.lua: one variant's swim-down stops (R 60..215), GPU SW_FULL rows.
// node stops76.js start-trace.csv live-inputs.csv <L|R|N> <F> outdir [settle=340] [settle2=340]   -> outdir/states-<v>.txt, meta-<v>.csv
'use strict';
const fs = require('fs'); const SIM = require('./sim76.js'); const BM = require(__dirname + '/../../bkmove.js'); const { Cam76, camFromHex } = require('./cam76.js');
const F = Math.fround;
function makeSim(st) { const P = new BM.Player(SIM.WB, { map: 0x76, pos: st.pos, vel: st.vel, yaw: st.yaw, yawIdeal: st.yawI, version: 'NTSC', grounded: true, gtimer: st.gt + 1, abilities: { dive: false } });   // the No-Dive file
  P.kaz = true; P.setState(BM.S.TROT_IDLE); P.keys.Z = [1, 0]; P.yawB = st.yawB.map(F); P.yawU = F(st.yawU);
  return { P, cam: new Cam76(SIM.WC, camFromHex(st.cammod)), bf62: st.bf62 }; }
// warp node (setup 0x76: category 3 at (0,-496,-2171), radius 210 = the tunnel end): the game takes Banjo out (swim drone 0x96, then the warp)
function inWarp(p) { const x = Math.trunc(p[0]), y = Math.trunc(p[1]), z = Math.trunc(p[2]); return -210 < x && x < 210 && -706 < y && y < -286 && -2381 < z && z < -1961; }
// cameraMode_update (code_9BD0.c) zoom: C-Down cycles the follow-camera distance set 2 -> 3 -> 1 -> 2 (func_80290F14; 0.4 s cooldown,
// batimer 7; not while looking in first person). The three sets in this room (no camera node): func_802BD8A4(D994, D998, D99C).
const ZOOM = { 1: [550, 600, 150], 2: [850, 900, 375], 3: [1100, 1150, 675] };
function cameraMode(s, k) { const P = s.P; s.zt = Math.max(0, F((s.zt || 0) - P.dt)) || 0; if (s.zl === undefined) s.zl = 2; if (s.mode === undefined) s.mode = 2;
  // func_80290D48 -> func_80290BC0: the distance set of the current zoom level is applied first (a zoom press takes effect next update)
  { const z = ZOOM[s.zl]; s.cam.D994 = F(z[0]); s.cam.D998 = F(z[1]); s.cam.D99C = F(z[2]); }
  const old = s.prevKeys || {}; const pressed = (n) => !!k[n] && !old[n];
  const zoom = () => { if (P.state !== 0x9A && s.zt === 0 && pressed('Cd')) { s.zl = s.zl === 1 ? 2 : s.zl === 2 ? 3 : 1; s.zt = F(0.4); } };
  const pl = { pos: P.pos.slice(), yaw: P.yaw, floorY: P.floorY(), inWater: s.bf62, waterY: P.tracker.unk59 ? P.tracker.posY : P.pos[1], under: false };
  const rotate = () => (pressed('Cl') && s.cam.startA(pl, -45)) || (pressed('Cr') && s.cam.startA(pl, 45));   // func_8029105C
  if (s.cam.rail) { }
  else if (s.mode === 7) { zoom(); if (!rotate() && s.cam.A.DB0) s.mode = 2; }   // func_80291268
  else if (s.mode === 4) { if (rotate()) s.mode = 7; else { zoom(); if (k.R) s.cam.holdR(pl); else if (s.cam.doneR()) s.mode = 2; } }   // func_802911E0
  else { if (k.R) { if (!s.cam.stateR) s.cam.startR(pl); s.mode = 4; zoom(); }   // func_80291154
    else { const t = rotate(); if (t) s.mode = 7; zoom(); if (!t && (s.cam.stateA || s.cam.stateR)) s.cam.enterB(pl); } }
  s.prevKeys = k; }
function update(s, i) { if (s.warped) return; const P = s.P, cam = s.cam, k = i[2];
  P.cam = cam.vpYaw !== undefined ? cam.vpYaw : cam.rot[1];   // viewport yaw (camera + the R-camera blend)
  P.step({ A: !!k.A, B: !!k.B, Z: !!k.Z, Cu: !!k.Cu, Cd: !!k.Cd, Cl: !!k.Cl, Cr: !!k.Cr, R: !!k.R, sx: i[0], sy: i[1] }, 2);
  if (P.inWater) s.bf62 = true; else if (P.isStable()) s.bf62 = false;
  const pl = { pos: P.pos.slice(), yaw: P.yaw, floorY: P.floorY(), inWater: s.bf62, waterY: P.tracker.unk59 ? P.tracker.posY : P.pos[1], under: false };
  if (inWarp(P.pos)) { s.warped = true; return; }
  cameraMode(s, k);
  cam.trigger(pl); cam.update(pl, 2);
  if (P.fp && P.fp.state === 1) { P.fp.timer = F(Math.max(0, F(P.fp.timer - P.dt))); if (P.fp.timer === 0) P.fp.state = 2; } }
function g9(v) { if (v === 0) return '0'; let s = Number(v).toPrecision(9); if (s.includes('e')) { let [m, e] = s.split('e'); if (m.includes('.')) m = m.replace(/0+$/, '').replace(/\.$/, ''); const n = +e; return m + 'e' + (n < 0 ? '-' : '+') + String(Math.abs(n)).padStart(2, '0'); }
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s; }
function fullRow(s) { const P = s.P, c = s.cam; const camt = c.rail ? c.c.camt : 0, camu4 = c.rail ? c.c.camu4 : 0; const gt = P.gtimer - 1;
  return [P.pos[0], P.pos[1], P.pos[2], P.vel[0], P.vel[1], P.vel[2], P.ideal, c.rot[1]].map(g9).join(' ') + ' 0 ' + [P.yaw, c.D9B8[0], c.D9B8[2], camt, camu4, c.D9C8[1]].map(g9).join(' ') + ' ' + (P.state === 0x2E && !s.warped ? 1 : 0) + ' ' + (gt % 2); }
function run(startTrace, live, d, Fn, opt = {}) {
  SIM.worlds(); const st = SIM.startFromTrace(startTrace); const rows = SIM.liveRows(live);
  const sc = SIM.preScript(d, Fn, { settle: opt.settle ?? 340, settle2: opt.settle2 ?? 340, zoom: opt.zoom, camkey: opt.camkey, settle3: opt.settle3, zoom2: opt.zoom2, camkey2: opt.camkey2, dive: opt.dive }, rows);
  const pre = sc.frames, f0 = sc.f0; const phase = opt.phase ?? ((st.phaseRow ?? 2) & 1);
  const nPause = pre.reduce((n, fr, j) => n + (fr[2].Start && !(j > 0 && pre[j - 1][2].Start) ? 1 : 0), 0) / 2;   // press + unpress per pause
  const s = makeSim(st); s.sch = new SIM.Sched(phase, nPause, 1);
  // BizHawk runs one odd-length (lag) update somewhere after an R tap at the ledge, which flips the update phase for the rest of the
  // route (v99rtap dumps: every stop = the simulator's stop one R later). Reproduced here (inside the settle, inputs constant) to match.
  if (opt.camkey === 'R' || opt.camkey2 === 'R') s.sch.flipAt = sc.nPre - 10;
  const inpPre = (f) => (f >= 1 && f <= pre.length) ? pre[f - 1] : (f === 0 ? [0, 0, { Z: true }] : [0, 127, {}]);   // (rows >= f0 come from the R loop)
  for (let f = 1; f < f0; f++) if (s.sch.isUpdate(f, inpPre)) update(s, inpPre(f - 1));
  const out = [], meta = []; const dive = opt.dive || [0, 127]; const hold = opt.rdown ? { R: true } : {};
  const R0 = opt.dive ? 48 : 72, R1 = opt.dive ? 504 : 258; /* NTSC: PAL frame counts x 6/5 */ let seen = false, outN = 0;   // diagdump: R 40..420, stop 10 R after leaving the tunnel
  for (let R = R0; R <= R1; R++) {
    const b = SIM.clone(s); const inp = (f) => f < f0 ? inpPre(f) : (f < f0 + R ? [dive[0], dive[1], hold] : [0, 0, {}]);
    let n = 0, rel = null;
    for (let f = f0; n < 20; f++) { if (f === f0 + R) rel = { x: b.P.pos[0], z: b.P.pos[2] }; if (b.sch.isUpdate(f, inp)) { update(b, inp(f - 1)); if (f >= f0 + R) n++; } }
    out.push(fullRow(b)); meta.push([R - R0, R, ...b.P.pos.map(v => v.toFixed(4)), b.P.vel[1].toFixed(2), b.warped ? '96' : b.P.state.toString(16).toUpperCase(), b.P.gtimer - 1, rel.x.toFixed(4), rel.z.toFixed(4)].join(','));
    if (opt.dive) { const q = b.P.pos; const inside = !b.warped && b.P.state === 0x2D && q[1] < -300 && q[2] < -1300 && Math.abs(q[0]) < 1000;
      if (inside) { seen = true; outN = 0; } else if (seen) outN++; if (seen && outN >= 10) break; if (!seen && R >= 240) break; }
  }
  return { states: out, meta };
}
module.exports = { run, makeSim, update, fullRow, inWarp };
if (require.main === module) {   // node stops76.js start-trace live-inputs <L|R|N> <F> outdir ['{"zoom":1,"camkey":"Cl","dive":[-80,80],"rdown":1,...}'] [name suffix]
  const [tr, live, d, Fn, od, js, suf] = process.argv.slice(2); const t = Date.now(); const o = js ? JSON.parse(js) : {};
  const r = run(tr, live, d, +Fn, o);
  const name = d + Fn + (suf || ''); fs.mkdirSync(od, { recursive: true });
  fs.writeFileSync(od + '/states-' + name + '.txt', r.states.join('\n') + '\n'); fs.writeFileSync(od + '/meta-' + name + '.csv', 'idx,R,x,y,z,vy,st,gt,rel_x,rel_z\n' + r.meta.join('\n') + '\n');
  console.log(name, r.states.length, 'stops', ((Date.now() - t) / 1000).toFixed(1) + ' s');
}
