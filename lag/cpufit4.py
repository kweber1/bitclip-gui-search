# cpufit4.py -- Claude 2026-11-21: CPU estimate with two spike slopes (a short burst above the usual frame vs a big one-off load), checked on
# held-out console runs with the frame pacer. Reads the pair files of cpufit3.py.  python lag/cpufit4.py PAIRDIR [--write K]
import csv, glob, os, sys, math, random, json, statistics as st, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cpufit3 as C3
B = C3.B; BAD = C3.BAD; CC = C3.CC
R = []
for fn in glob.glob(os.path.join(sys.argv[1], 'p_*.csv')):
    for r in csv.DictReader(open(fn)):
        if r['room'] in BAD or r['room'].startswith('93door'): continue
        for k in ('draw_c', 'draw_m', 'cpu_c', 'cpu_m', 'cpu_game', 'bms', 'base', 'phi_c'): r[k] = C3.num(r[k])
        r['dt_c'] = int(r['dt_c']); r['dt_m'] = int(r['dt_m']); R.append(r)
seen = set(); R = [r for r in R if not ((r['run'], r['i']) in seen or seen.add((r['run'], r['i'])))]
runs = sorted({r['run'] for r in R}); random.seed(7); test = set(random.sample(runs, len(runs) // 3))
rooms = sorted({r['room'] for r in R})
ok = lambda r: None not in (r['cpu_c'], r['cpu_m'], r['cpu_game'], r['bms'], r['base']) and r['bms'] > 0


def feats(r, K):
    b, bs = r['bms'], r['base']; ex = max(0.0, b - bs)
    return [min(b, bs), min(ex, K), max(0.0, ex - K)] if K else [min(b, bs), ex]


def solve(rows, K, ridge=50.0):
    nf = 3 if K else 2; P = nf + 1 + len(rooms); idx = {rm: nf + 1 + i for i, rm in enumerate(rooms)}
    wts = [1.0] * len(rows); th = [0.0] * P
    for it in range(10):
        A = [[0.0] * P for _ in range(P)]; bv = [0.0] * P
        for r, w in zip(rows, wts):
            x = [0.0] * P; f = feats(r, K)
            for i in range(nf): x[i] = f[i]
            x[nf] = 1.0; x[idx[r['room']]] = 1.0; y = r['cpu_c'] - (r['cpu_m'] - r['cpu_game'])
            nz = [i for i in range(P) if x[i]]
            for i in nz:
                bv[i] += w * x[i] * y
                for j in nz: A[i][j] += w * x[i] * x[j]
        for i in range(nf + 1, P): A[i][i] += ridge
        M = [A[i][:] + [bv[i]] for i in range(P)]
        for c in range(P):
            p = max(range(c, P), key=lambda q: abs(M[q][c])); M[c], M[p] = M[p], M[c]
            for q in range(P):
                if q != c and M[q][c] and abs(M[c][c]) > 1e-12:
                    fct = M[q][c] / M[c][c]
                    for k in range(c, P + 1): M[q][k] -= fct * M[c][k]
        th = [M[i][P] / M[i][i] if abs(M[i][i]) > 1e-12 else 0.0 for i in range(P)]
        wts = [1.0 / max(abs(r['cpu_c'] - (r['cpu_m'] - r['cpu_game']) - pred(r, th, K, idx, nf, raw=True)), 0.5) for r in rows]
    return th, idx, nf


def pred(r, th, K, idx, nf, raw=False):
    f = feats(r, K); v = sum(th[i] * f[i] for i in range(nf)) + th[nf] + th[idx[r['room']]]
    return v if raw else v + (r['cpu_m'] - r['cpu_game'])


def evaluate(rows, cfun):
    by = collections.defaultdict(list)
    for r in rows: by[r['run']].append(r)
    same = tot = lc = lm = 0; pr = collections.defaultdict(lambda: [0, 0])
    for run, rs in by.items():
        rs.sort(key=lambda r: int(r['i']))
        seq = [((cfun(r) if ok(r) else (r['cpu_m'] or 20.0)), (r['draw_m'] if r['draw_m'] is not None else 14.0)) for r in rs]
        d = C3.pacer(seq)
        for k in range(len(rs) - 2):
            same += d[k] == rs[k + 2]['dt_c']; tot += 1; c3 = rs[k + 2]['dt_c'] >= 3; m3 = d[k] >= 3; lc += c3; lm += m3
            pr[rs[0]['room']][0] += c3; pr[rs[0]['room']][1] += m3
    ec = [abs(r['cpu_c'] - cfun(r)) for r in rows if ok(r)]
    return 100.0 * same / tot, lc, lm, st.median(ec), pr


H = [r for r in R if r['run'] in test]; T = [r for r in R if r['run'] not in test and ok(r)]
res = {}
base = evaluate(H, lambda r: r['cpu_m']); res['model now'] = base
for K in (0, 4, 8, 12, 16):
    th, idx, nf = solve(T, K)
    res['K%d' % K] = evaluate(H, lambda r, th=th, idx=idx, nf=nf, K=K: pred(r, th, K, idx, nf))
    print('K %2d: slopes %s offset %.2f' % (K, ', '.join('%.3f' % v for v in th[:nf]), th[nf]), flush=True)
print('held-out runs: %d updates' % len(H))
for k, (fl, lc, lm, ec, pr) in res.items():
    print('  %-10s frame lengths right %.2f%%  lag steps console %d / model %d  cpu |err| median %.2f ms | rooms with lag (console/model): %s' % (
        k, fl, lc, lm, ec, ', '.join('%s %d/%d' % (rm, a, b) for rm, (a, b) in sorted(pr.items()) if a or b)))
if '--write' in sys.argv:
    K = int(sys.argv[sys.argv.index('--write') + 1]); th, idx, nf = solve([r for r in R if ok(r)], K)
    import shutil; shutil.copy(os.path.join(B, 'lag', 'coefcpu.json'), os.path.join(B, 'lag', 'coefcpu.json.bak-20261121f'))
    CC['scale'] = round(th[0], 4); CC['spike_scale'] = round(th[1], 4); CC['offset'] = round(th[nf], 3)
    if K: CC['spike_knot_ms'] = K; CC['spike_scale2'] = round(th[2], 4)
    CC['room2'] = {rm: round(th[i], 2) for rm, i in idx.items()}
    CC['note_20261121f'] = 'cpufit4.py: scale, spike slopes (knot %s ms above the usual frame), offset and room2 refitted on %d matched console updates (lq + lr queues)' % (K, sum(1 for r in R if ok(r)))
    json.dump(CC, open(os.path.join(B, 'lag', 'coefcpu.json'), 'w'), indent=1); print('written coefcpu.json (old: coefcpu.json.bak-20261121f)')
