# fit2.py -- Claude 2026-11-20: cost of each kind of RDP work on a real PAL N64, fitted on console frames whose pixels are known exactly
# (lag/framefeat.js output).   python lag/fit2.py <TAG_feat.json> [more] [--set NAME] [--write coef2.json] [--rows]
import json, sys, numpy as np
av = sys.argv[1:]; args = [a for i, a in enumerate(av) if not a.startswith('--') and not (i and av[i - 1] in ('--set', '--write', '--target', '--cols', '--skip'))]; opt = lambda k, d=None: (sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d)
rows = []
for f in args: rows += json.load(open(f))
def cols(r): return r['c']
SETS = {
    'all': None,
    'phys': ['pixels 2-cycle', 'pixels 1-cycle', 'pixels with colour read-back', 'triangles drawn /1000', 'vertices sent /1000', 'texels loaded /100k'],
    'small': ['pixels 2-cycle', 'pixels 1-cycle', 'pixels with colour read-back', 'triangles drawn /1000', 'texels loaded /100k'],
    'split': ['pixels 2-cycle plain', 'pixels 2-cycle read-back', 'pixels 1-cycle', 'triangles drawn /1000', 'vertices sent /1000', 'texels loaded /100k', 'texture loads /100'],
    'rows': ['pixels 2-cycle plain', 'pixels 2-cycle read-back', 'pixels 1-cycle', 'rows /10000', 'triangles drawn /1000', 'vertices sent /1000', 'texels loaded /100k', 'texture loads /100'],
    'rows2': ['pixels 2-cycle plain', 'pixels 2-cycle read-back', 'pixels 1-cycle', 'hidden pixels', 'rows plain /10000', 'rows read-back /10000', 'triangles drawn /1000', 'triangles sent /1000', 'vertices sent /1000', 'texels loaded /100k', 'texture loads /100', 'matrices /100'],
    'wr': ['pixels 2-cycle plain', 'pixels 2-cycle read-back', 'pixels 1-cycle', 'written 2-cycle plain', 'written read-back', 'triangles drawn /1000', 'vertices sent /1000', 'spans /10000', 'texels loaded /100k', 'texture loads /100'],
}
name = opt('--set', 'phys'); C = [cols(r) for r in rows]; keys = (opt('--cols').split(';') if opt('--cols') else None) or SETS[name] or sorted(C[0])
use = [i for i, r in enumerate(rows) if r['draw'] > 0 and r['rdp0'] <= 0.3 * r['frames'] and r['map'] not in (opt('--skip', '') or '').split(',')]
def nnls(X, y, nonneg):
    act = list(range(X.shape[1]))
    while True:
        c, *_ = np.linalg.lstsq(X[:, act], y, rcond=None); neg = [a for a, v in zip(act, c) if v < 0 and nonneg[a]]
        if not neg: out = np.zeros(X.shape[1]); out[act] = c; return out
        worst = min(neg, key=lambda a: c[act.index(a)]); act.remove(worst)
TGT = opt('--target', 'draw')
def design(idx): return np.array([[1.0] + [C[i][k] for k in keys] for i in idx]), np.array([rows[i][TGT] for i in idx])
X, y = design(use); nonneg = [False] + [True] * len(keys); c = nnls(X, y, nonneg); e = X @ c - y
print('%d frames (%d used: drawing measured on most frames) | set %s' % (len(rows), len(use), name))
print('  fixed %.2f ms' % c[0])
for k, v in zip(keys, c[1:]): print('  %-32s %7.2f ms   (mean %.2f, max %.2f per frame)' % (k, v, X[:, 1 + keys.index(k)].mean(), X[:, 1 + keys.index(k)].max()))
print('error: rms %.2f ms, median abs %.2f, worst %.2f' % (np.sqrt((e ** 2).mean()), np.median(abs(e)), abs(e).max()))
# leave one room out
maps = sorted({rows[i]['map'] for i in use}); cv = []
for m in maps:
    tr = [i for i in use if rows[i]['map'] != m]; te = [i for i in use if rows[i]['map'] == m]
    if len(tr) < len(keys) + 5 or not te: continue
    Xt, yt = design(tr); ct = nnls(Xt, yt, nonneg); Xe, ye = design(te); cv += list(Xe @ ct - ye)
if cv: cv = np.array(cv); print('leaving each room out in turn: rms %.2f ms, median abs %.2f, worst %.2f' % (np.sqrt((cv ** 2).mean()), np.median(abs(cv)), abs(cv).max()))
Xa, ya = design(range(len(rows))); pa = Xa @ c
print('per room: map  frames  mean error (predicted - measured)  rms')
for m in sorted({r['map'] for r in rows}):
    ii = [k for k, i in enumerate(use) if rows[i]['map'] == m]
    if ii: print('   %s  %3d   %+6.2f  %5.2f' % (m, len(ii), e[ii].mean(), np.sqrt((e[ii] ** 2).mean())))
lagrows = [i for i in range(len(rows)) if rows[i]['lag'] > 0 or rows[i]['draw'] >= 36 or pa[i] >= 36]
if lagrows:
    print('frames at or near the lag line: measured -> predicted')
    for i in lagrows: print('   %s %-10s measured %.1f (lag frames %d of %d) predicted %.1f' % (rows[i]['map'], rows[i]['view'], rows[i]['draw'], rows[i]['lag'], rows[i]['frames'], pa[i]))
if '--rows' in sys.argv:
    for i in np.argsort(-abs(pa - ya))[:25]: print('   %s %-10s measured %5.1f predicted %5.1f%s' % (rows[i]['map'], rows[i]['view'], ya[i], pa[i], '' if i in use else '  (not in the fit)'))
w = opt('--write')
if w: json.dump({'fixed': round(float(c[0]), 3), 'costs': {k: round(float(v), 3) for k, v in zip(keys, c[1:])}, 'frames': len(use), 'rms': round(float(np.sqrt((e ** 2).mean())), 2)}, open(w, 'w'), indent=1); print('wrote', w)
