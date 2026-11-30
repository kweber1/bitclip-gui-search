# Claude 2026-11-20: fit drawing time (ms) = base + sum(cost per screen of each render class x screens covered) on the console views.
import json, sys, numpy as np, collections
rows = json.load(open(sys.argv[1])); mode = sys.argv[2] if len(sys.argv) > 2 else 'rm'
def feats(r):
    f = collections.Counter()
    for k, vals in r['cls'].items():
        pos, neg, n = vals[:3]; ras, wr = (vals[3], vals[4]) if len(vals) > 4 else (None, None)
        src, rm, cyc, cull, tex, gt = (k.split(':') + ['g0'])[:6]; c = cull[1]
        area = pos + (neg if c == '0' else 0) if c in '02' else (neg if c == '1' else 0)
        grp = ('map' if src in ('opa', 'xlu') else 'sky' if src == 'sky' else 'banjo' if src == 'banjo' else 'obj')
        if mode == 'rm': key = ('sky' if src == 'sky' else rm + ('' if cyc == 'c1' else cyc))
        elif mode == 'solid': key = 'sky' if src == 'sky' else ('solid' if rm in ('rm0', 'rm2') else 'seethrough')
        elif mode == 'mip': key = 'sky' if src == 'sky' else ('solid' if rm in ('rm0', 'rm2') else 'seethrough') + ('-mip' if gt in ('g2', 'g6') else '') + ('-notex' if tex == 't0' else '')
        elif mode == 'mip2': key = 'sky' if src == 'sky' else ('solid' if rm in ('rm0', 'rm2') else 'seethrough') + ('-mip' if gt in ('g2', 'g6') else '')
        elif mode == 'rmsrc': key = grp + '-' + rm
        else: key = 'all'
        if mode == 'final' and ras is not None:
            if src == 'sky': f['sky'] += ras
            elif rm in ('rm0', 'rm2'): f['solid'] += ras
            else: f['seethrough'] += wr
            f['tris_per_1000'] += n / 1000.0; continue
        if mode.startswith('z') and ras is not None:
            g = 'sky' if src == 'sky' else ('solid' if rm in ('rm0', 'rm2') else 'seethrough')
            f[g + ' drawn over'] += ras; f[g + ' written'] += wr; f['tris'] += n / 1000.0; continue
        f[key] += area; f['tris'] += n / 1000.0
    f['third_person'] = 0 if r['fp'] else 1
    if mode == 'final': f['texels_per_100k'] = r['stat'].get('texels', 0) / 1e5
    if (mode.endswith('s') or mode.endswith('b')) and r.get('stat'): f['all triangles sent (per 1000)'] = r['stat']['tris'] / 1000.0; f['texture loads (per 100)'] = r['stat'].get('loads', 0) / 100.0; f['texels loaded (per 100k)'] = r['stat'].get('texels', 0) / 1e5
    return f
F = [feats(r) for r in rows]; keys = sorted({k for f in F for k in f})
tot = {k: sum(f[k] for f in F) for k in keys}; keys = [k for k in keys if tot[k] > 0.3 or k in ('third_person',) or mode == 'final']
if mode.endswith('s'): keys = [k for k in keys if k != 'tris']
X = np.array([[1.0] + [f[k] for k in keys] for f in F]); y = np.array([r['draw'] for r in rows])
ok = ~np.isnan(y); X, y = X[ok], y[ok]; R = [r for r, o in zip(rows, ok) if o]
from numpy.linalg import lstsq
# non-negative least squares by simple active set (costs cannot be negative)
act = list(range(X.shape[1])); 
for _ in range(20):
    c, *_ = lstsq(X[:, act], y, rcond=None); neg = [a for a, v in zip(act, c) if v < 0 and a != 0]
    if not neg: break
    act = [a for a in act if a not in neg]
coef = np.zeros(X.shape[1]); coef[act] = c; pred = X @ coef; res = y - pred
print('views %d | base %.2f ms' % (len(y), coef[0]))
for k, v in zip(keys, coef[1:]): print('  %-14s %7.2f ms per screen   (total %.1f screens over all views)' % (k, v, tot[k]))
print('error: rms %.2f ms, median abs %.2f, worst %.2f | R2 %.3f' % (np.sqrt((res ** 2).mean()), np.median(np.abs(res)), np.abs(res).max(), 1 - (res ** 2).sum() / ((y - y.mean()) ** 2).sum()))
for i in np.argsort(-np.abs(res))[:12]: print('   %s %-6s measured %5.2f predicted %5.2f' % (R[i]['map'], R[i]['view'], y[i], pred[i]))
print('per room: map  views  mean error (measured - predicted)  rms')
by = collections.defaultdict(list)
for r, e in zip(R, res): by[r['map']].append(e)
for m in sorted(by, key=lambda m: -np.sqrt(np.mean(np.square(by[m])))): print('   %s %3d  %+6.2f  %5.2f' % (m, len(by[m]), np.mean(by[m]), np.sqrt(np.mean(np.square(by[m])))))

if mode == 'final' and len(sys.argv) > 3:
    d = {'note': 'ms of drawing on a real PAL N64, fitted to %d still views (console scenes). solid / sky = per screen of pixels gone over (292 x 216), seethrough = per screen of pixels passing the depth test. Lag when the total reaches 40 ms. rms error %.2f ms, median %.2f ms.' % (len(y), np.sqrt((res ** 2).mean()), np.median(np.abs(res))), 'base': round(float(coef[0]), 3)}
    for k, v in zip(keys, coef[1:]): d[k] = round(float(v), 3)
    json.dump(d, open(sys.argv[3], 'w'), indent=1); print('wrote', sys.argv[3])
