// pacer.js -- Claude 2026-11-20: when does the PAL game take a longer frame? The game's own frame pacer (core1/vimgr.c viMgr_func_8024BFD8 +
// core1/code_8C50.c), reduced to its timing. One VI = 20 ms. T = the room's frame length in VI (2 = 25 fps; a few rooms ask for 3).
//   exit(n) = max( exit(n-1) + cpu(n),  U + draw(n-1),  U + 20 (T - 1) )      U = the first VI after exit(n-1)
//   frame length of update n+1 (its dt, in VI) = number of VI in (exit(n-1), exit(n)]
// cpu(n): game code + display list of update n. draw(n-1): RSP + RDP time of the frame built by update n-1; the RDP stays frozen until the VI
// that shows the frame before it, which is why it starts at U and why 40 ms of drawing (T = 2) is the lag line.
// Checked against the console's frame log: 99-100 % of frame lengths right when fed the measured cpu and draw times (sw93a: 217 of 217, 43 lag frames).
'use strict';
const VI = 20, LATE = 0.12;   // a VI is counted about 0.1 ms after its interrupt: finishing that close after a VI still counts as before it
class Pacer { constructor() { this.phi = VI; }
  // -> { dt, phi (ms from this exit to the next VI), edge (ms between the deciding event and the VI it has to beat; small = could go either way on a console) }
  step(cpu, draw, T) { T = T || 2; const phi = this.phi; const span = Math.max(cpu, phi + draw, phi + VI * (T - 1)); const over = span - phi - LATE;   /* time past U */
    const k = Math.max(T - 1, Math.floor(Math.max(over, 0) / VI + 1e-9)); const dt = k + 1; const work = Math.max(cpu, phi + draw) - phi;
    const edge = Math.min(...[1, 2, 3, 4, 5].filter(j => j >= T - 1).map(j => Math.abs(work - LATE - VI * j)));
    const exitAfterU = Math.max(span - phi, VI * (dt - 1)); let nphi = VI - (exitAfterU - VI * (dt - 1)); if (!(nphi > 1e-6)) nphi = VI; if (nphi > VI) nphi = VI; this.phi = nphi; return { dt, phi: nphi, edge, span }; } }
module.exports = { Pacer, VI };
if (require.main === module) {   // node lag/pacer.js <frames.csv>: replay a console frame log (cpu_ms, rdp_ms, phi_ms, dt) through the rule
  const fs = require('fs'); const Ls = fs.readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/), H = Ls[0].split(','); const T = +(process.argv[3] || 2); let n = 0, ok = 0, lm = 0, lp = 0;
  for (const l of Ls.slice(1)) { const c = l.split(','), r = {}; H.forEach((h, i) => r[h] = c[i]); const dt = +r.dt; if (!(dt >= 2 && dt <= 5)) continue; const P = new Pacer(); P.phi = +r.phi_ms; const rdp = +r.rdp_ms;
    const o = P.step(+r.cpu_ms, rdp > 0 ? rdp - (+r.phi_ms) : 0, T); n++; ok += o.dt === dt; lm += dt > T; lp += o.dt > T; }
  console.log(n + ' frames: frame length right on ' + ok + ' (' + (100 * ok / n).toFixed(1) + ' %) | longer frames measured ' + lm + ', by the rule ' + lp); }
