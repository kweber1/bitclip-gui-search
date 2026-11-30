// build2.js TAG... -> frames2.json : every still console frame with its own timeline (from the v15 taps)
'use strict'; const fs = require('fs'), path = require('path'); const F = require('./framedl.js');
const D = process.env.BK_LAGMAP || path.join(__dirname, '..', '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap');
const csv = (f) => { const L = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/), H = L[0].split(','); return L.slice(1).map(l => { const c = l.split(','), r = {}; H.forEach((h, i) => r[h] = c[i]); return r; }); };
const ms = (a, b) => (((a - b) >>> 0) << 0) / 46875;      // signed difference of two Count values
const out = [];
for (const tag of process.argv.slice(2)) {
  const views = csv(path.join(D, tag + '.csv')), ring = csv(path.join(D, tag + '_ring.csv')), evs = csv(path.join(D, tag + '_events.csv')), frs = csv(path.join(D, tag + '_frames.csv'));
  const blocks = (rows, kf) => { const b = []; let key = null, lk = -1e9; for (const r of rows) { const k = r.map + '|' + r.exit + '|' + r.view, kk = +r[kf]; if (k !== key || Math.abs(kk - lk) > 400) { b.push({ key: k, rows: [] }); key = k; } lk = kk; b[b.length - 1].rows.push(r); } return b; };
  const RB = blocks(ring, 'k'), EB = blocks(evs, 'frame'), FB = blocks(frs, 'k'); let bi = 0;
  for (const v of views) { const key = v.map + '|' + v.exit + '|' + v.view; let bj = bi; while (bj < RB.length && RB[bj].key !== key) bj++; if (bj >= RB.length) continue; bi = bj; const rb = RB[bi++];   /* 2026-11-21: a view with no ring block is skipped (it used to end the whole tag) */
    const k0 = +rb.rows[0].k, eb = EB.find(b => b.key === key && Math.abs(+b.rows[0].frame - k0) < 50), fb = FB.find(b => b.key === key && Math.abs(+b.rows[0].k - k0) < 50); if (!eb || !fb) continue;
    const fn = path.join(D, tag, v.frame_file); if (!fs.existsSync(fn)) continue; let fr; try { fr = F.run(F.load(fn), undefined, undefined, { events: 1 }); } catch (e) { continue; } if (!fr) continue;
    const R = {}; for (const r of rb.rows) R[+r.k] = { still: +r.still, w: Array.from({ length: 10 }, (_, i) => +r['w' + i]) };
    const phi = {}; for (const r of fb.rows) phi[+r.k] = { phi: +r.phi_ms, dt: +r.dt, rdp: +r.rdp_ms, cpu: +r.cpu_ms };
    const ev = eb.rows.map(r => ({ c: +r.count, kind: r.kind, aux: +r.aux, f: +r.frame })); const c0 = ev.length ? ev[0].c : 0; for (const e of ev) e.t = ms(e.c, c0); ev.sort((a, b) => a.t - b.t);
    const T = (c) => ms(c, c0); const ks = Object.keys(R).map(Number).sort((a, b) => a - b);
    const gdone = ev.filter(e => e.kind === '50' && (e.aux & 8)).map(e => e.t);
    const aud = []; for (let i = 0; i < ev.length; i++) { const e = ev[i]; if (e.kind === '50' && e.aux === 0x20) { const n = ev.slice(i + 1).find(x => x.kind === '50'); if (n && n.aux === 4) aud.push([e.t, n.t, 1]); } else if (e.kind === '50' && e.aux === 4 && !(i && ev[i - 1].kind === '50' && ev[i - 1].aux === 0x20 || aud.length && aud[aud.length - 1][1] === e.t)) aud.push([e.t - 2, e.t, 0]); }
    const dp = ev.filter(e => e.kind === 'D0').map(e => e.t); const tidy = ev.filter(e => e.kind === 'DF').map(e => [e.t - e.aux * 16 / 46875, e.t]);
    const frames = []; let bad = 0;
    for (const k of ks) { if (!R[k].still || !R[k - 1] || !phi[k]) continue; const x0 = T(R[k - 1].w[5]), x1 = T(R[k].w[5]);
      const d = dp.filter(t => t > x0 && t <= x1 + 0.01), g = gdone.filter(t => t > x0 && t <= x1 + 0.01); if (d.length !== 1 || g.length !== 1) { bad++; continue; }
      frames.push({ k, head: phi[k].phi, cpu: T(R[k].w[0]) - x0, rsp: g[0] - x0, dp: d[0] - x0, exit: x1 - x0, dt: phi[k].dt, viw: R[k].w[1] >>> 24, vi0: R[k - 1].w[9],
        aud: aud.filter(a => a[1] > x0 && a[0] < x1).map(a => [a[0] - x0, a[1] - x0, a[2]]), tidy: tidy.filter(a => a[1] > x0 && a[0] < x1).map(a => [a[0] - x0, a[1] - x0]) }); }
    out.push({ tag, map: v.map, view: v.view + (/-\d+-\w+-(\w+)\.ramz$/.test(v.frame_file) ? ':' + RegExp.$1 : ''), classes: fr.classes, E: fr.events, frames, draw_med: +v.draw_med, lag: +v.lag });
    const md = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN; const f = frames;
    console.log(v.map, (out[out.length - 1].view + '        ').slice(0, 10), 'n', f.length, 'bad', bad, 'head', md(f.map(q => q.head)).toFixed(1), 'cpu', md(f.map(q => q.cpu)).toFixed(1), 'rspEnd', md(f.map(q => q.rsp)).toFixed(1), 'dp', md(f.map(q => q.dp)).toFixed(1), 'cmds', fr.events.length / 10, 'bytes', (() => { let s = 0; for (let i = 5; i < fr.events.length; i += 10) s += fr.events[i]; return s; })());
  } }
fs.writeFileSync(path.join(D, 'frames2.json'), JSON.stringify(out)); console.log(out.length, 'views', out.reduce((a, r) => a + r.frames.length, 0), 'frames');
