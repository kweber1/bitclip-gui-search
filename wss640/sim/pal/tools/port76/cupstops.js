// cupstops.js -- Claude 2026-11-19: emulator-free bk_cup_twdump.lua: the C-Up dive stops of one camera group.
// node cupstops.js <start trace csv (row 0 = the trot start state)> <outdir> '<cam spec, e.g. C Down:2;C Left:2>' <rd 0/1> <variants file | "L 171 UL,N 0 U"> [part/NP]
// Writes states-<v>.txt and meta-<v>.csv exactly as the dump script does (GPU SW_FULL rows; R = swim-stick frames, stops R >= 30).
'use strict';
const fs = require('fs'); const C = require(__dirname + '/cup76.js'); const { SIM, STP } = C;
const LAGS = +(process.env.CUP_LAGS || 0);   // 0 = the long slot comes after the water entry (default); n = fixed: n-th slot after the last unpause
function g9(v) { if (v === 0) return '0'; const e0 = Math.floor(Math.log10(Math.abs(Number(v).toPrecision(9)))); let s;   // C's %.9g
  if (e0 < -4 || e0 >= 9) { let [m, e] = Number(v).toExponential(8).split('e'); if (m.includes('.')) m = m.replace(/0+$/, '').replace(/\.$/, ''); const n = +e; s = m + 'e' + (n < 0 ? '-' : '+') + String(Math.abs(n)).padStart(2, '0'); }
  else { s = Number(v).toFixed(Math.max(0, 8 - e0)); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); }
  return s; }
function fullRow(s) { const P = s.P, c = s.cam; const camt = c.rail ? c.c.camt : 0, camu4 = c.rail ? c.c.camu4 : 0; const gt = P.gtimer - 1; const vp = c.vpYaw !== undefined ? c.vpYaw : c.rot[1];
  return [P.pos[0], P.pos[1], P.pos[2], P.vel[0], P.vel[1], P.vel[2], P.ideal, vp].map(g9).join(' ') + ' 0 ' + [P.yaw, c.D9B8[0], c.D9B8[2], camt, camu4, c.D9C8[1]].map(g9).join(' ') + ' ' + (P.state === 0x2E && !s.warped ? 1 : 0) + ' ' + (gt % 2); }
function runVariant(st, d, Fn, SK, cam, rd) {
  const phase = (st.phaseRow ?? 2) & 1; const hold = rd ? { R: true } : {};
  const mk = (p) => { const sc = C.script(d, Fn, SK, cam, p); return sc; };
  const sc0 = mk(4); const nPre = sc0.nPre; const SX = sc0.SX, SY = sc0.SY;
  // run the common part once (rows 1..nPre); the update at row f reads row f-1
  const base = STP.makeSim(st); base.sch = LAGS > 0 ? new SIM.Sched(phase, C.nPauses(sc0.frames), LAGS) : new SIM.Sched(phase, 99, 1); if (LAGS <= 0) base.lagAtWater = true;
  // CUP_RES1=35: the game resumes from the twirl pause 35 frames after the unpause press instead of 36 (BizHawk does this on a few
  // twirls, e.g. spot 143 no camera L51: a lag frame in the pause menu is one frame shorter). The update phase is then flipped for the rest.
  if (+(process.env.CUP_RES1 || 36) === 35 && d !== 'N') base.sch.flipAt = 103 + Fn;
  const inpOf = (frames) => (f) => (f >= 1 && f <= frames.length) ? frames[f - 1] : (f === 0 ? [0, 0, { Z: true }] : [SX, SY, hold]);
  { const inp = inpOf(sc0.frames); for (let f = 1; f <= nPre; f++) if (base.sch.isUpdate(f, inp)) C.update(base, inp(f - 1)); }
  const dive = (p) => { const sc = mk(p); const s = SIM.clone(base); const inp = inpOf(sc.frames); for (let f = nPre + 1; f < sc.f0; f++) if (s.sch.isUpdate(f, inp)) C.update(s, inp(f - 1)); return { s, sc, inp }; };
  let PB = null;
  for (let p = +(process.env.CUP_PMIN || 3); p <= 11 && PB === null; p++) { const { s, sc, inp } = dive(p); let mn = 1e9;
    for (let f = sc.f0; f < sc.f0 + 150; f++) { if (s.sch.isUpdate(f, inp)) C.update(s, inp(f - 1)); if (s.P.pos[1] < mn) mn = s.P.pos[1]; }
    if (mn < -500 && s.P.pos[1] < -300 && s.P.pos[2] < -1300 && !s.warped) PB = p; }
  // Claude 2026-11-23: CUP_PLATE=n presses the dive pause n frames after the first frame that dives (the late-dive search); default 0 = unchanged
  if (PB !== null && +(process.env.CUP_PLATE || 0)) PB += +process.env.CUP_PLATE;
  const out = [], meta = []; if (PB === null) return { states: out, meta, PB };
  const { s, sc } = dive(PB); const f0 = sc.f0; const frames = sc.frames; const info = { PB, nPre, f0, st0: s.P.state.toString(16), paused: s.sch.paused, resumeAt: s.sch.resumeAt, water: null, firstTick: null, y0: s.P.pos[1] };
  let seen = false, outN = 0, miny = 1e9;
  for (let R = 1; R <= 700; R++) { const f = f0 + R - 1; const inp = (g) => (g >= 1 && g <= frames.length) ? frames[g - 1] : [SX, SY, hold];
    { const w0 = !!s.P.inWater; if (s.sch.isUpdate(f, inp)) { C.update(s, inp(f - 1)); if (info.firstTick === null) info.firstTick = f; if (!w0 && s.P.inWater && info.water === null) { info.water = f; info.wst = s.P.state.toString(16); info.wy = s.P.pos[1]; } } } if (s.P.pos[1] < miny) miny = s.P.pos[1];
    if (R >= 30) { const b = SIM.clone(s); const rel = b.P.pos.slice(); const inb = (g) => g < f0 + R ? inp(g) : [0, 0, {}];
      let n = 0; for (let g = f0 + R; n < 20; g++) if (b.sch.isUpdate(g, inb)) { C.update(b, inb(g - 1)); n++; }
      const q = b.P; out.push(fullRow(b));
      meta.push([R - 30, R, q.pos[0].toFixed(4), q.pos[1].toFixed(4), q.pos[2].toFixed(4), q.vel[1].toFixed(2), b.warped ? '96' : q.state.toString(16).toUpperCase(), q.gtimer - 1, rel[0].toFixed(4), rel[1].toFixed(4), rel[2].toFixed(4), miny.toFixed(2)].join(','));
      const inside = !b.warped && q.state === 0x2D && q.pos[1] < -300 && q.pos[2] < -1300 && Math.abs(q.pos[0]) < 1000;
      if (inside) { seen = true; outN = 0; } else if (seen) outN++;
      if (seen && outN >= 10) break; if (!seen && R >= 320) break; } }
  return { states: out, meta, PB, info };
}
module.exports = { runVariant, fullRow };
if (require.main === module) {
  const [tr, od, cam, rd, vs, part] = process.argv.slice(2); SIM.worlds(); const st = SIM.startFromTrace(tr); fs.mkdirSync(od, { recursive: true });
  let V = fs.existsSync(vs) ? fs.readFileSync(vs, 'utf8').split('\n') : vs.split(','); V = V.map(v => v.trim()).filter(Boolean);
  if (part) { const [pi, np] = part.split('/').map(Number); V = V.filter((v, i) => i % np === pi); }
  const t0 = Date.now(); let n = 0;
  for (const v of V) { const m = /^(\w) (\d+) ?(\w*)$/.exec(v); if (!m) continue; const name = m[1] + m[2] + (m[3] || 'UR'); if (fs.existsSync(od + '/meta-' + name + '.csv')) continue;
    const r = runVariant(st, m[1], +m[2], m[3] || 'UR', cam || '', rd === '1');
    fs.writeFileSync(od + '/states-' + name + '.txt', r.states.length ? r.states.join('\n') + '\n' : ''); fs.writeFileSync(od + '/meta-' + name + '.csv', 'idx,R,x,y,z,vy,st,gt,rel_x,rel_y,rel_z,miny\n' + (r.meta.length ? r.meta.join('\n') + '\n' : '')); n++;
    if (process.env.CUP_VERBOSE) console.log(name, 'pause frame', r.PB, r.states.length, 'stops');
    if (process.env.CUP_INFO && r.info) fs.appendFileSync(od + '/info.txt', name + ' ' + JSON.stringify(r.info) + '\n'); }
  console.log(n, 'variants', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
