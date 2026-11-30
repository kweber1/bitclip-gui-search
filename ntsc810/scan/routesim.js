// routesim.js -- Claude 2026-11-25: a whole state-18 route on the exact engine WITH the exact camera (bkcam.js), so crouch turns use the
// camera the game will really have. Waits mirror the BizHawk check (about 5 s after every move, so the camera has settled).
//   node routesim.js "pre tokens" "route tokens" [log to compare]      tokens: tw+N / tw-N, crU.. , xN (lag punch cancels)
'use strict';
const C = require('./camsim.js'); const path = require('path'); const fs = require('fs'); const F = Math.fround; const { bf, fb } = C;
const nrm = a => { if (a >= 360) a = F(a - 360); if (a < 0) a = F(a + 360); return a; }; const TWS = F(90 * F(0.0333333351));
const TWL = F(90 * F(0.05));   /* a first-person twirl update in lag turns 90 x dt = 4.5 degrees (dronelook.c) */
const MV = require('./moves810.js');
const twirl = (y, t, s = TWS) => { let e = nrm(F(y + 180)); const d = t > 0 ? s : -s; for (let i = 0; i < Math.abs(t); i++) e = nrm(F(e + d)); return nrm(F(e + 180)); };
const ANGD = { U: 90, UR: 45, R: 0.009, DR: 315, D: 270, DL: 225, L: 179.991, UL: 135 };
const CFR = process.env.LAGC === '0' ? 2 : 3;   /* frames per update during the approach punch cancels: 3 = in lag (default), 2 = no lag (env LAGC=0, as in route810d) */
function sim(pre, route, o = {}) { const A = C.load(o.state || process.env.C810_STATE || path.join(__dirname, 'c810-start.State'))   /* any NTSC 1.0 savestate standing in the 810 note door room: env C810_STATE */; const { p, cam } = A; const rows = [];
  const TR = o.trace || null; const st = (u, fr) => { const r = p.step(u, fr); p.cam = cam.update(p.camView(u), fr); if (TR) TR.push([+p.pos[0].toFixed(3), +p.pos[1].toFixed(3), +p.pos[2].toFixed(3), +p.yaw.toFixed(2), r && r.stateName || '', +(p.vel ? p.vel[1] : 0).toFixed(1), fr, rows.length]); return r; };   /* o.trace: every update recorded for the page's 3D viewer (2026-11-30) */
  const wait = (n, fr = 2) => { if (o.allLag && LAGON) fr = 3; for (let i = 0; i < n; i++) st({}, fr); }; let LAGON = o.allLag === 'start';
  const rec = (label) => rows.push({ label, x: p.pos[0], y: p.pos[1], z: p.pos[2], yaw: p.yaw, cam: p.cam, xb: bf(p.pos[0]), zb: bf(p.pos[2]), yb: bf(p.yaw), cb: bf(p.cam) });
  wait(30); if (process.env.C810_START) { const a = process.env.C810_START.split(/\s+/).map(Number); p.pos[0] = F(a[0]); p.pos[2] = F(a[1]); if (a.length > 3) p.pos[1] = F(a[3]); st({ face: F(a[2]) }, 2); wait(300); if (process.env.C810_CAMSET) { cam.rot[1] = F(+process.env.C810_CAMSET); p.cam = cam.rot[1]; wait(5); } }   // C810_CAMSET: camera yaw read from the console at the start   // another start: move Banjo there, camera settles (checked against the console screenshot for 81.467071 620.984802)
  rec('start');
  const doTok = (tok) => { let m;
    if ((m = tok.match(/^tw([+-]\d+)$/))) { st({ face: twirl(p.yaw, +m[1]) }, 2); wait(o.w || 200); rec('twirl ' + m[1]); }
    else if ((m = tok.match(/^cr([A-Z]+)/))) { wait(70); st({ face: nrm(F(F(p.cam + F(ANGD[m[1]])) + 90.0)) }, 2); wait(o.w || 150); rec('crouch turn ' + m[1]); }
    else if ((m = tok.match(/^tl([+-]\d+)$/))) { st({ face: twirl(p.yaw, +m[1], TWL) }, 3); wait(o.w || 200); rec('twirl in lag ' + m[1]); }   // 2026-11-30
    else if ((m = tok.match(/^(pz|br|bh)(n?)$/))) { const fr = m[2] ? 2 : 3; const M = MV.MOVES[MV.BYTOK[m[1]]]; wait(10, fr); for (const u of M.seq(fr)) st(u, fr); wait(200, fr); wait(150); rec(M.label + ' (' + (m[2] ? 'no lag' : 'all lag') + ')'); }   // 2026-11-30: moves810.js
    else if ((m = tok.match(/^fp(n?)$/))) { const fr = m[1] ? 2 : 3; wait(10, fr); st({ B: true }, fr); wait(130, fr); wait(150); rec('full punch (' + (m[1] ? 'no lag' : 'all lag') + ')'); }   // 2026-11-27 first-move tokens
    else if ((m = tok.match(/^bg(n?)$/))) { const fr = m[1] ? 2 : 3; wait(10, fr); st({ Z: true }, fr); st({ Z: true }, fr); st({ Z: true, B: true }, fr); wait(200, fr); wait(150); rec('short beak barge (' + (m[1] ? 'no lag' : 'all lag') + ')'); }
    else if ((m = tok.match(/^q(\d+)$/))) { for (let c = 0; c < +m[1]; c++) { wait(10, 3); st({ B: true }, 3); st({ A: true }, 3); wait(52, 3); wait(o.w || 100); rec('punch cancel, A tapped (lag)'); } }
    else if ((m = tok.match(/^h(\d+)$/))) { for (let c = 0; c < +m[1]; c++) { wait(10, 3); st({ B: true }, 3); for (let i = 0; i < 20; i++) st({ A: true }, 3); wait(40, 3); wait(o.w || 100); rec('punch cancel, A held (lag)'); } }   // 2026-11-27 ledge cancels
    else if ((m = tok.match(/^(lb|bg)f(\d?)$/))) { const long = m[1] === 'lb'; const NTH = +(m[2] || 1); let seen = 0; wait(10, 3); st({ Z: true }, 3); st({ Z: true }, 3); let rr = st({ Z: true, B: true }, 3); let n = 0;   // 2026-11-27: barge, then C-Up mashed: first person on the first LANDING update freezes him there
      while (n < 300) { rr = st(long ? { B: true } : {}, 3); n++; if ((rr.stateName || '') === 'LANDING' && ++seen >= NTH) break; }
      const fx = p.pos[0], fy = p.pos[1], fz = p.pos[2]; for (let i = 0; i < 60; i++) { st({}, 3); p.pos[0] = fx; p.pos[1] = fy; p.pos[2] = fz; } for (let i = 0; i < 150; i++) { st({}, 2); p.pos[0] = fx; p.pos[1] = fy; p.pos[2] = fz; }
      st({}, 2); rec((long ? 'long' : 'short') + ' beak barge, first person on landing frame ' + NTH); }
    else if ((m = tok.match(/^lb$/))) { wait(10, 3); st({ Z: true }, 3); st({ Z: true }, 3); st({ Z: true, B: true }, 3); for (let i = 0; i < 70; i++) st({ B: true }, 3); wait(200, 3); wait(150); rec('long beak barge, Z let go (all lag)'); }   // 2026-11-27
    else if (tok === 'j') { st({ A: true }, 2); for (let i = 0; i < 4; i++) st({ A: true }, 2); wait(o.w || 150); rec('jump in place'); }
    else if ((m = tok.match(/^w(\d+)$/))) { wait(+m[1]); }
    else if ((m = tok.match(/^L(\d+)$/))) { wait(+m[1], 3); rec('eggs out: ' + m[1] + ' lag updates'); }
    else if ((m = tok.match(/^lcr([A-Z]+)/))) { wait(40, 3); st({ face: nrm(F(F(p.cam + F(ANGD[m[1]])) + 90.0)) }, 3); wait(20, 3); rec('crouch turn ' + m[1] + ' (in lag)'); }
    else if ((m = tok.match(/^x(\d+)$/))) { for (let c = 0; c < +m[1]; c++) { wait(10, CFR); st({ B: true }, CFR); for (let i = 0; i < 3; i++) st({ A: true }, CFR); wait(50, CFR); wait(o.wc != null ? o.wc : (o.w || 100)); rec(CFR === 3 ? 'punch cancel (lag)' : 'punch cancel (no lag)'); } } };
  pre.split(/\s+/).filter(Boolean).forEach(doTok);
  if (!process.env.C810_NOFP) { wait(10, 3); st({ B: true }, 3); wait(130, 3); if (o.allLag) LAGON = true; wait(150); rec('full punch (all lag)'); }   // C810_NOFP: start is already at the clip stretch, no full punch (2026-11-27)
  route.split(/\s+/).filter(Boolean).forEach(doTok); return { rows, p, cam, st, wait }; }
module.exports = { sim, twirl, nrm, ANGD };
if (require.main === module && process.env.C810_TRACE) { const T = []; const r = sim(process.argv[2], process.argv[3], { trace: T }); const names = {}; const tr = T.map(f => { if (!(f[4] in names)) names[f[4]] = Object.keys(names).length; return [f[0], f[1], f[2], f[3], names[f[4]], f[5], f[6], f[7]]; });
  fs.writeFileSync(process.env.C810_TRACE, JSON.stringify({ trace: tr, stateNames: Object.fromEntries(Object.entries(names).map(([k, v]) => [v, k])), phases: ['Settle at the start'].concat(r.rows.slice(1).map(w => w.label)), rows: r.rows.map(w => ({ label: w.label, x: w.x, y: w.y, z: w.z, facing: w.yaw, cam: w.cam })) })); console.log('trace', tr.length, 'updates'); }
else if (require.main === module) { const r = sim(process.argv[2], process.argv[3]); let L = null; if (process.argv[4]) L = fs.readFileSync(process.argv[4], 'utf8').split('\n').filter(l => l.startsWith('STATE|')).map(l => l.split('|'));
  r.rows.forEach((w, i) => { const g = L && L[i]; console.log(w.label.padEnd(22), w.x.toFixed(6), w.z.toFixed(6), 'facing', w.yaw.toFixed(6), 'cam', w.cam.toFixed(6), w.cb, g ? `| BizHawk pos ${+g[6] === w.xb && +g[7] === w.zb ? 'same' : 'DIFF'} facing ${+g[8] === w.yb ? 'same' : 'DIFF ' + (+g[8] - w.yb)} cam ${+g[10] === w.cb ? 'same' : 'DIFF ' + (+g[10] - w.cb)}` : ''); }); }
