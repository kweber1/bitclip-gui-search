// replay.js -- Claude 2026-11-30: one water launch setup played from the ledge to the launch, update by update, for the 3D viewer.
// The part up to the stop is stops76.js's own script (the same updates, recorded). After the stop it follows gpu/swim76.cu's protocol:
// W neutral updates (float up), the push stick until the slide (z grows by more than 1 past z -1340), k more updates of it, then the
// pull stick until Banjo's feet pass y -98; it is a launch when his vertical speed is still above 2000 there.
// flip 1 = the "-flip" results (the game's 2-step timer on the other phase): the timer is advanced by one at the stop.
// Output: { trace: [[x, y, z, facing, state, vy, frames, phase], ...], phases: [...], launch: {...}|null, stop: {...} }
//   node replay.js job.json [out.json]      job = { ver, mode: "live" | "cup", start, d, F, R, W, creep: [sx, sy], k, pull: [sx, sy], flip,
//                                                   live: opt (as wss.py SETS)   |   cup: SK ("U" | "UL" | "UR"), cam ("C Down:2;C Left:1"), rd (0 | 1) }
// mode "cup" = the page's searches (C-Up dive, cupstops.js); mode "live" = wss.py run (the recorded swim, stops76.js).
'use strict';
const fs = require('fs'), path = require('path');
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), outF = process.argv[3];
const ver = job.ver === 'ntsc' ? 'ntsc' : 'pal', d = job.d, Fn = +job.F, R = +job.R, W = +job.W, k = +job.k, creep = job.creep, pull = job.pull, flip = !!job.flip, cup = job.mode === 'cup';
const T = path.join(__dirname, ver, 'tools', 'port76'); const SIM = require(path.join(T, 'sim76.js')), STP = require(path.join(T, 'stops76.js'));
const PH = ['On the ledge: twirl and camera', cup ? 'Dive and swim down' : 'Swim down', 'Stick released: drift to the stop', 'Wait: float up', 'Push', 'Pull', 'Launched', 'Left the water too slowly (no launch)'];
SIM.worlds(); const st = SIM.startFromTrace(job.start); const tr = []; let ph = 0, lastF = 0, s, UPD = STP.update;
const rec = (frames, inp) => { const P = s.P; tr.push([+P.pos[0].toFixed(3), +P.pos[1].toFixed(3), +P.pos[2].toFixed(3), +P.yaw.toFixed(2), s.warped ? 0x96 : P.state, +P.vel[1].toFixed(1), frames, ph, inp[0], inp[1]]); };
if (cup) { const C = require(path.join(T, 'cup76.js')), CS = require(path.join(T, 'cupstops.js')); UPD = C.update; const SK = job.SK || 'UR', cam = job.cam || '', rd = !!+job.rd; const LAGS = +(process.env.CUP_LAGS || 0);
  const PB = CS.runVariant(st, d, Fn, SK, cam, rd).PB; if (PB === null || PB === undefined) { console.log(JSON.stringify({ error: 'this twirl never dives into the tunnel' })); process.exit(0); }
  const sc = C.script(d, Fn, SK, cam, PB); const frames = sc.frames, f0 = sc.f0, hold = rd ? { R: true } : {}; const phase = (st.phaseRow ?? 2) & 1;
  s = STP.makeSim(st); s.sch = LAGS > 0 ? new SIM.Sched(phase, C.nPauses(C.script(d, Fn, SK, cam, 4).frames), LAGS) : new SIM.Sched(phase, 99, 1); if (LAGS <= 0) s.lagAtWater = true;
  if (+(process.env.CUP_RES1 || 36) === 35 && d !== 'N') s.sch.flipAt = 103 + Fn;
  const inp = (g) => (g >= 1 && g <= frames.length) ? frames[g - 1] : (g === 0 ? [0, 0, { Z: true }] : (g < f0 + R ? [sc.SX, sc.SY, hold] : [0, 0, {}]));
  rec(0, [0, 0]); let n = 0; for (let f = 1; n < 20; f++) if (s.sch.isUpdate(f, inp)) { const i = inp(f - 1); ph = f - 1 < sc.nPre ? 0 : f - 1 < f0 + R ? 1 : 2; UPD(s, i); rec(f - lastF, i); lastF = f; if (f >= f0 + R) n++; if (tr.length > 20000) break; } }
else { const opt = job.live || {}; const rows = SIM.liveRows(path.join(__dirname, ver, 'live-inputs-153836.csv'));
  const sc = SIM.preScript(d, Fn, { settle: opt.settle ?? 340, settle2: opt.settle2 ?? 340, zoom: opt.zoom, camkey: opt.camkey, settle3: opt.settle3, zoom2: opt.zoom2, camkey2: opt.camkey2, dive: opt.dive }, rows);
  const pre = sc.frames, f0 = sc.f0; const phase = opt.phase ?? ((st.phaseRow ?? 2) & 1);
  const nPause = pre.reduce((n, fr, j) => n + (fr[2].Start && !(j > 0 && pre[j - 1][2].Start) ? 1 : 0), 0) / 2;
  s = STP.makeSim(st); s.sch = new SIM.Sched(phase, nPause, 1); if (opt.camkey === 'R' || opt.camkey2 === 'R') s.sch.flipAt = sc.nPre - 10;
  const dive = opt.dive || [0, 127], hold = opt.rdown ? { R: true } : {};
  const inp = (f) => f < f0 ? ((f >= 1 && f <= pre.length) ? pre[f - 1] : [0, 0, { Z: true }]) : (f < f0 + R ? [dive[0], dive[1], hold] : [0, 0, {}]);
  rec(0, [0, 0]); let n = 0; for (let f = 1; n < 20; f++) if (s.sch.isUpdate(f, inp)) { const i = inp(f - 1); ph = f - 1 < f0 ? 0 : f - 1 < f0 + R ? 1 : 2; UPD(s, i); rec(f - lastF, i); lastF = f; if (f >= f0 + R) n++; } }
const P = s.P; const stop = { x: P.pos[0], y: P.pos[1], z: P.pos[2], vy: P.vel[1], state: P.state, update: tr.length - 1, ok: !s.warped && P.state === 0x2D, row: (cup ? require(path.join(T, 'cupstops.js')).fullRow : STP.fullRow)(s) };
if (flip) P.gtimer += 1;
const step = (sx, sy) => { UPD(s, [sx, sy, {}]); rec(2, [sx, sy]); return P.pos[1] > -98 || s.warped; };
let launch = null, note = '';
(() => { ph = 3; for (let i = 0; i < W; i++) if (step(0, 0)) { note = 'left the water during the wait'; return; }
  ph = 4; let sl = false; for (let i = 0; i < 3000; i++) { const zp = P.pos[2]; if (step(creep[0], creep[1])) { note = 'left the water during the push'; return; } if (P.pos[2] - zp > 1 && P.pos[2] > -1340) { sl = true; break; } }
  if (!sl) { note = 'no slide'; return; } const slideVy = P.vel[1];
  for (let i = 0; i < k; i++) if (step(creep[0], creep[1])) { note = 'left the water before the pull'; return; }
  ph = 5; for (let i = 0; i < 400; i++) { if (step(pull[0], pull[1])) { launch = { vy: P.vel[1], x: P.pos[0], y: P.pos[1], z: P.pos[2], slideVy, real: P.vel[1] > 2000, update: tr.length - 1 }; break; } if (P.vel[1] < 2) { note = 'lost his speed in the pull'; return; } }
  if (launch) { ph = launch.real ? 6 : 7; for (let i = 0; i < 60 && !s.warped; i++) { UPD(s, [pull[0], pull[1], {}]); rec(2, pull); } } })();
const BMS = require(path.join(__dirname, ver, 'bkmove.js')).S; const names = {}; for (const r of tr) if (!(r[4] in names)) names[r[4]] = Object.keys(BMS).find(n => BMS[n] === r[4]) || (r[4] === 0x9A ? 'FIRST_PERSON' : r[4] === 0x96 ? 'WARP' : '0x' + r[4].toString(16));
const out = { version: ver, trace: tr, phases: PH, stateNames: names, stop, launch, note };
if (outF) fs.writeFileSync(outF, JSON.stringify(out)); console.log(JSON.stringify({ updates: tr.length, stop, launch, note }));
