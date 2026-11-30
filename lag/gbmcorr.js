// gbmcorr.js -- Claude 2026-11-21: learned correction to model 2's RDP-done time (gbm_draw.json, fitted on matched console / emulator moving frames).
//   const G = require('./gbmcorr.js'); G.corr(E, classes, flags, { mdp, mrsp, cpu, head, bms, base, sndShare, tidyRaw, tris, sent, passes, soundMs }) -> ms to add to the RDP-done time
//   Features: the frame's command list (pixels / rows by render mode, triangles, texture loads, ...) + model 2's own times + the emulator's CPU counts. LAG_GBM=0 turns it off.
'use strict'; const fs = require('fs'), path = require('path'); const SCR = 292 * 216;
let G = null; try { if (process.env.LAG_GBM !== '0') G = JSON.parse(fs.readFileSync(path.join(__dirname, process.env.LAG_GBM_FILE || 'gbm_draw.json'), 'utf8')); } catch (e) { G = null; }
function feats(E, classes, fl) { const F = {}; const add = (k, v) => F[k] = (F[k] || 0) + v;
  for (let i = 0; i < E.length; i += 10) { const k = E[i + 4]; add('bytes_k', E[i + 5] / 1000); const lit = Math.floor(E[i] / 4096); add('vtx_k', (E[i] - lit * 4096) / 1000); add('litvtx_k', lit / 1000);
    if (k === 0 || k === 8) { const g = fl[E[i + 6]]; const cn = classes[E[i + 6]]; const ras = E[i + 8] / SCR, w = E[i + 9] / SCR, rows = E[i + 7]; const tex = !cn.includes('notex'); add('tris', 1 / 100); if (k === 8) add('clip', 1 / 10);
      const grp = (g.noz ? 'noz' : 'z') + (g.rd ? '_rd' : '') + (g.keep ? '_keep' : ''); add('rows_' + grp, rows / 1000); add('ras_' + grp, ras); add('wr_' + grp, w); add('rows', rows / 1000); if (tex) { add('ras_tex', ras); add('rows_tex', rows / 1000); } if (g.aa) { add('ras_aa', ras); add('rows_aa', rows / 1000); } if (g.one) add('ras_1cyc', ras);
      if (rows > 0) { const pxr = E[i + 8] / rows; if (pxr < 8) add('rows_short', rows / 1000); else if (pxr < 32) add('rows_mid', rows / 1000); else add('rows_long', rows / 1000); add('ovr', (E[i + 8] - E[i + 9]) / SCR); } if (E[i + 8] > 0 && E[i + 8] < 64) add('tiny_tris', 1 / 100); }
    else if (k === 1 || k === 6) { add('texloads', 1 / 100); add('texels_k', E[i + 8] / 1000); } else if (k === 5) add('rect', E[i + 8] / SCR); else if (k === 3) add('syncs', 1 / 100); else add('other', 1 / 100); } return F; }
function vector(E, classes, fl, o) { const F = feats(E, classes, fl); const ex = { m_dp: o.mdp - o.head, m_rsp: o.mrsp - o.head, m_gap: o.mdp - o.mrsp, cpu_head: o.cpu - o.head, e_bms: o.bms, e_base: o.base, e_sound_share: o.sndShare, e_tidy_raw: o.tidyRaw, e_tris: o.tris, e_sent: o.sent, e_passes: o.passes, e_sound_ms: o.soundMs };
  return G.features.map(n => (n in ex ? (Number.isFinite(ex[n]) ? ex[n] : 0) : (F[n] || 0))); }
function predictX(x) { let s = G.init; for (const t of G.trees) { let i = 0; while (t.l[i] !== -1) i = x[t.f[i]] <= t.t[i] ? t.l[i] : t.r[i]; s += G.lr * t.v[i]; } return Math.max(-G.clip, Math.min(G.clip, s)); }
function corr(E, classes, fl, o) { if (!G) return 0; return predictX(vector(E, classes, fl, o)); }
module.exports = { corr, feats, vector, predictX, on: () => !!G };
