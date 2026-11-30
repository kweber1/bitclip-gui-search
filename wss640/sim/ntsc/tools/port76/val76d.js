// val76d.js (Claude 2026-11-09): val76.js + DIVE='dx,dy' diagonal swim-down (rows 484+ and the release)
// val76.js -- Claude 2026-11-08: sim76 (no emulator) vs a bk_76_trace.lua trace: node val76.js trace.csv live-inputs.csv <L|R|N> <F> [R] [settle]
'use strict';
const fs = require('fs'); const SIM = require('./sim76.js'); const BM = require(__dirname + '/../../bkmove.js'); const { Cam76, camFromHex } = require('./cam76.js');
const F = Math.fround; const hf = (h) => Buffer.from(h, 'hex').readFloatBE(0);
const [TR, LIVE, D, FN, RR, SET] = process.argv.slice(2); const Rrel = +(RR || 110);
SIM.worlds();
const lines = fs.readFileSync(TR, 'utf8').replace(/\r/g, '').trim().split('\n'); const H = lines[0].split(',');
const rows = lines.map(l => { const c = l.split(','); const o = {}; H.forEach((h, i) => o[h] = c[i]); return o; }).slice(1); // rows[f] = trace row with frame f
const st = SIM.startFromTrace(TR); const live = SIM.liveRows(LIVE);
const sc = SIM.preScript(D, +FN, { settle: +(SET || 340), settle2: +(process.env.SET2 || 340), zoom: +(process.env.ZOOM || 0), camkey: process.env.CAMKEY, zoom2: +(process.env.ZOOM2 || 0), camkey2: process.env.CAMKEY2, dive: process.env.DIVE ? process.env.DIVE.split(',').map(Number) : undefined, settle3: +(process.env.SET3 || 0) }, live);
const frames = sc.frames.slice(); const DV = process.env.DIVE ? process.env.DIVE.split(',').map(Number) : [0, 127]; for (let i = 0; i < Rrel; i++) frames.push([DV[0], DV[1], process.env.RDOWN ? { R: true } : {}]); for (let i = 0; i < 400; i++) frames.push([0, 0, {}]);
const inp = (f) => (f >= 1 && f <= frames.length) ? frames[f - 1] : (f === 0 ? [0, 0, { Z: true }] : null);
// phase: first row where gt changes
let ph = 0; for (let f = 1; f < rows.length; f++) if (rows[f].gt !== rows[f - 1].gt) { ph = f & 1; break; }
const STP = require('./stops76.js'); const SS = STP.makeSim(st); const P = SS.P; const cam = SS.cam; // (start: stops76.makeSim)
let bf62 = parseInt(rows[0].player.substr((0x8037C932 - 0x8037C800) * 2, 2), 16) !== 0;
// lag slot (one 4-frame update after a resume: BizHawk timing, no effect on the inputs) taken from the trace for the row-by-row compare
let lagP = D === 'N' ? 1 : 2, lagS = 1; { let pz = 0, last = -1; const ur = []; for (let f = 1; f < rows.length; f++) if (rows[f].gt !== rows[f - 1].gt) ur.push(f);
  for (let j = 1; j < ur.length; j++) { const g = ur[j] - ur[j - 1]; if (g > 8) { pz++; last = j; } else if (g === 4) { lagP = pz; lagS = j - last; } } }
const sch = new SIM.Sched(ph, lagP, lagS); let nu = 0, firstP = null, firstC = null, okP = 0, okC = 0;
const updRows = []; for (let f = 1; f < rows.length; f++) if (rows[f].gt !== rows[f - 1].gt) updRows.push(f);
let ui = 0; const lastRowOf = (f) => { const j = updRows.indexOf(f); return (j >= 0 && j + 1 < updRows.length ? updRows[j + 1] : rows.length) - 1; };
for (let f = 1; f < frames.length && f < rows.length; f++) {
  if (!sch.isUpdate(f, inp)) continue;
  const i = inp(f - 1); const k = i[2];
  STP.update(SS, i);
  nu++;
  const g = rows[f]; const gtOk = rows[f].gt !== rows[f - 1].gt;
  const gp = [hf(g.x), hf(g.y), hf(g.z)]; const pOk = gtOk && gp.every((v, j) => v === P.pos[j]) && hf(g.yaw) === P.yaw;
  if (pOk) okP++; else if (!firstP) firstP = { u: nu, f, gtOk, gt: g.gt, simSt: P.state.toString(16), st: g.state, sim: P.pos.concat([P.yaw]).map(v => v.toFixed(4)).join(','), game: gp.concat([hf(g.yaw)]).map(v => v.toFixed(4)).join(',') };
  const gc = camFromHex(rows[lastRowOf(f)].cammod); const cOk = [0, 1, 2].every(j => gc.pos[j] === cam.pos[j]) && gc.rot[1] === cam.rot[1];
  if (cOk) okC++; else if (!firstC) firstC = { u: nu, f, gt: g.gt, st: g.state, sim: cam.pos.concat([cam.rot[1]]).map(v => v.toFixed(4)).join(','), game: gc.pos.concat([gc.rot[1]]).map(v => v.toFixed(4)).join(',') };
  if (process.env.V && nu <= +process.env.V) console.log(nu, f, g.gt, P.state.toString(16), g.state, pOk ? 'P' : 'p', cOk ? 'C' : 'c', P.yaw, hf(g.yaw), 'I', P.ideal, hf(g.yawI));
}
console.log(TR.split('/').slice(-2, -1)[0], 'updates', nu, 'player ok', okP, 'first', JSON.stringify(firstP)); console.log('   camera ok', okC, 'first', JSON.stringify(firstC));
