# cpufit3.py -- Claude 2026-11-21: refit the model-2 CPU estimate (coefcpu.json) and the room drawing corrections (bias2.json) on every
# matched console / emulator update of the console test queue (lq + lr runs), with the same pairing as qcmp.py.
#   python lag/cpufit3.py pairs PREFIX OUT.csv      one row per matched update (chunks can run side by side)
#   python lag/cpufit3.py fit OUT1.csv,OUT2.csv,... [--write]   fit, cross-check on held-out runs, replay the frame pacer before / after
# CPU model (lagserver.js): cpu = scale*min(b, base) + spike*max(0, b - base) + offset + room2[room] (+ the console's sound share), b = emulator
# busy ms, base = median of the last 13 b x spike_over.
import csv, json, os, sys, re, math, struct, statistics as st, collections, random
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); O = os.path.join(B, 'check', 'out')
f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]
BAD = {'77', '79', '35', '07', '6E', '27', '76', '02'}
CC = json.load(open(os.path.join(B, 'lag', 'coefcpu.json')))


def start(a):
    for i in range(1, len(a)):
        if abs(a[i]['x'] - a[0]['x']) + abs(a[i]['z'] - a[0]['z']) > 0.5 or a[i]['st'] != a[0]['st']: return max(0, i - 1)
    return 0


def console(tag):
    U = [u for u in csv.DictReader(open(os.path.join(L, tag + '_upd.csv'))) if u['timer'] != '']; F = {int(r['timer']): r for r in csv.DictReader(open(os.path.join(L, tag + '_frames.csv'))) if r['timer']}
    out = []
    for u in U:
        f = F.get(int(u['timer'])); dr = float(f['draw_ms']) if f and float(f['rdp_ms']) > 0 else None
        out.append(dict(x=float(u['x']), z=float(u['z']), st=u['state'].upper(), dt=int(u['dtvi']), draw=dr, cpu=float(f['cpu_ms']) if f else None, phi=float(f['phi_ms']) if f else None))
    return out


def emulator(name):
    J = {}
    for l in open(os.path.join(O, 'lag-' + name, 'frames.jsonl')):
        try: j = json.loads(l); J[j['n']] = j
        except Exception: pass
    hist = []; so = CC.get('spike_over', 1.15)
    for n in sorted(J):
        j = J[n]; b = (j.get('busy') or 0) / 46875.0; hist.append(b)
        if len(hist) > 13: hist.pop(0)
        j['bms'] = b; j['base'] = sorted(hist)[len(hist) >> 1] * so
    out = []; last = None
    for r in csv.DictReader(open(os.path.join(O, name + '.lag.csv'))):
        n = int(r['n'])
        if n == last: continue
        last = n; j = J.get(n, {})
        out.append(dict(x=f32(r['x']), z=f32(r['z']), st=('%X' % int(r['state'], 16)), dt=int(r['dtvi']), draw=float(r['draw_ms']) if r['draw_ms'] else None,
                        cpu=float(r['cpu_ms']) if r['cpu_ms'] else None, game=j.get('cpu_game'), bms=j.get('bms'), base=j.get('base'), busy=j.get('busy'), n=n))
    return out


def pairs(pre, outp):
    W = csv.writer(open(outp, 'w', newline=''))
    W.writerow(['run', 'room', 'style', 'i', 'dt_c', 'dt_m', 'draw_c', 'draw_m', 'cpu_c', 'cpu_m', 'cpu_game', 'bms', 'base', 'phi_c'])
    n = 0
    for f in sorted(os.listdir(L)):
        if not f.endswith('_info.json') or f.startswith('qtest') or not (re.match(pre[3:], f[:-10]) if pre.startswith('re:') else f.startswith(pre)): continue
        tag = f[:-10]; style, room = tag[1:].split('-', 1); name = 'e' + tag[1:]
        if not os.path.exists(os.path.join(O, name + '.lag.csv.done')): continue
        try: c = console(tag); e = emulator(name)
        except Exception as x: print(tag, x); continue
        s0 = start(e); e0 = []
        for i in range(s0, len(e) - 1):
            r = dict(e[i + 1]); r.update(x=e[i]['x'], z=e[i]['z'], st=e[i]['st'], dt=e[i]['dt']); e0.append(r)
        c0 = c[start(c):]; m = min(len(c0), len(e0)); k = m
        for i in range(m):
            if c0[i]['dt'] >= 6 or e0[i]['dt'] >= 6: k = i; break
        for i in range(k):
            a, b = c0[i], e0[i]
            W.writerow([tag, room, style, i, a['dt'], b['dt'], a['draw'], b['draw'], a['cpu'], b['cpu'], b['game'], b['bms'], b['base'], a['phi']])
        n += 1
    print(n, 'runs ->', outp, flush=True)


VI, LATE = 20.0, 0.12


def pacer(seq):
    phi = VI; out = []
    for cpu, draw in seq:
        span = max(cpu, phi + draw, phi + VI); over = span - phi - LATE
        k = max(1, math.floor(max(over, 0) / VI + 1e-9)); dt = k + 1
        ex = max(span - phi, VI * (dt - 1)); nphi = VI - (ex - VI * (dt - 1)); phi = nphi if 1e-6 < nphi <= VI else VI
        out.append(dt)
    return out


def num(x):
    try: return float(x)
    except Exception: return None


def fit(files, write):
    R = []
    for fn in files:
        for r in csv.DictReader(open(fn)):
            if r['room'] in BAD or r['room'].startswith('93door'): continue
            for k in ('draw_c', 'draw_m', 'cpu_c', 'cpu_m', 'cpu_game', 'bms', 'base', 'phi_c'): r[k] = num(r[k])
            r['dt_c'] = int(r['dt_c']); r['dt_m'] = int(r['dt_m']); R.append(r)
    seen = {}; R2 = []
    for r in R:
        k = (r['run'], r['i'])
        if k not in seen: seen[k] = 1; R2.append(r)
    R = R2
    runs = sorted({r['run'] for r in R}); random.seed(7); test = set(random.sample(runs, len(runs) // 3))
    print('%d matched updates in %d runs (%d rooms); held out for the check: %d runs' % (len(R), len(runs), len({r['room'] for r in R}), len(test)))
    # ---- CPU: y = console cpu - the console sound share the model added (cpu_m - cpu_game) ; x = (min(b, base), max(0, b - base), 1, room...)
    rooms = sorted({r['room'] for r in R})
    def feats(r): b, bs = r['bms'], r['base']; return (min(b, bs), max(0.0, b - bs))
    use = [r for r in R if None not in (r['cpu_c'], r['cpu_m'], r['cpu_game'], r['bms'], r['base']) and r['bms'] > 0]
    FIXG = os.environ.get('FIXG') == '1'
    def solve(rows, w=None):
        # IRLS least absolute deviation: params scale, spike, offset, room offsets (room 71 fixed at the current value as reference is NOT needed: offset global, rooms relative, ridge 0.05)
        P = len(rooms) + 3; idx = {rm: 3 + i for i, rm in enumerate(rooms)}
        wts = [1.0] * len(rows)
        th = [CC['scale'], CC['spike_scale'], CC['offset']] + [CC.get('room2', {}).get(rm, 0.0) for rm in rooms]
        for it in range(12):
            A = [[0.0] * P for _ in range(P)]; bvec = [0.0] * P
            for r, wt in zip(rows, wts):
                m, s = feats(r); y = r['cpu_c'] - (r['cpu_m'] - r['cpu_game'])
                x = [0.0] * P; x[0] = m; x[1] = s; x[2] = 1.0; x[idx[r['room']]] = 1.0
                for i in range(P):
                    if x[i] == 0: continue
                    bvec[i] += wt * x[i] * y
                    for j in range(P):
                        if x[j]: A[i][j] += wt * x[i] * x[j]
            for i in range(3, P): A[i][i] += 50.0                     # ridge: room offsets pulled to 0 (50 updates' worth)
            # gaussian elimination
            M = [row[:] + [bvec[i]] for i, row in enumerate(A)]
            for c in range(P):
                p = max(range(c, P), key=lambda r_: abs(M[r_][c])); M[c], M[p] = M[p], M[c]
                if abs(M[c][c]) < 1e-12: continue
                for r_ in range(P):
                    if r_ != c and M[r_][c]:
                        f = M[r_][c] / M[c][c]
                        for k in range(c, P + 1): M[r_][k] -= f * M[c][k]
            th = [M[i][P] / M[i][i] if abs(M[i][i]) > 1e-12 else th[i] for i in range(P)]
            if FIXG:   # only the room offsets: the global part stays as it is
                th[0], th[1], th[2] = CC['scale'], CC['spike_scale'], CC['offset']
                for rm, i in idx.items():
                    rr = [r_ for r_ in rows if r_['room'] == rm]
                    if rr: th[i] = st.median([r_['cpu_c'] - (r_['cpu_m'] - r_['cpu_game']) - (th[0] * feats(r_)[0] + th[1] * feats(r_)[1] + th[2]) for r_ in rr])
            res = []
            for r in rows:
                m, s = feats(r); res.append(r['cpu_c'] - (r['cpu_m'] - r['cpu_game']) - (th[0] * m + th[1] * s + th[2] + th[idx[r['room']]]))
            wts = [1.0 / max(abs(e), 0.5) for e in res]
        return th, idx
    th, idx = solve([r for r in use if r['run'] not in test])
    def cpu_new(r, th):
        m, s = feats(r); return th[0] * m + th[1] * s + th[2] + th[idx[r['room']]] + (r['cpu_m'] - r['cpu_game'])
    print('CPU fit on %d training updates: scale %.4f (was %.4f), spike %.3f (was %.3f), offset %.2f (was %.2f)' % (sum(1 for r in use if r['run'] not in test), th[0], CC['scale'], th[1], CC['spike_scale'], th[2], CC['offset']))
    # ---- drawing: per room and view kind, median console - model (third person / first person styles)
    dres = collections.defaultdict(list)
    for r in R:
        if r['run'] in test or r['draw_c'] is None or r['draw_m'] is None or r['dt_c'] != r['dt_m']: continue
        kind = 'fp' if 'fpturn' in r['style'] else 'tp'; dres[(r['room'], kind)].append(r['draw_c'] - r['draw_m'])
    dfix = {k: 0.7 * st.median(v) for k, v in dres.items() if len(v) >= 150}
    # ---- check on held-out runs: CPU error, drawing error, frame lengths from the pacer (model cpu + model drawing, before / after)
    def report(label, rows, cfun, dfun):
        ec = [abs(r['cpu_c'] - cfun(r)) for r in rows if r['cpu_c'] is not None and r['cpu_m'] is not None and r['bms'] is not None]
        ed = [abs(r['draw_c'] - dfun(r)) for r in rows if r['draw_c'] is not None and r['draw_m'] is not None and r['dt_c'] == r['dt_m']]
        by = collections.defaultdict(list)
        for r in rows: by[r['run']].append(r)
        same = tot = lc = lm = 0; perroom = collections.defaultdict(lambda: [0, 0, 0, 0])
        for run, rs in by.items():
            rs.sort(key=lambda r: int(r['i']))
            seq = [((cfun(r) if r['bms'] is not None and r['cpu_m'] is not None else (r['cpu_m'] or 20.0)), (dfun(r) if r['draw_m'] is not None else 14.0)) for r in rs]
            dts = pacer(seq)
            # the trace shows a frame length two updates after the CPU / drawing that caused it
            for k in range(len(rs) - 2):
                ok = dts[k] == rs[k + 2]['dt_c']; same += ok; tot += 1; lc += rs[k + 2]['dt_c'] >= 3; lm += dts[k] >= 3
                perroom[rs[0]['room']][0] += ok; perroom[rs[0]['room']][1] += 1; perroom[rs[0]['room']][2] += rs[k + 2]['dt_c'] >= 3; perroom[rs[0]['room']][3] += dts[k] >= 3
        print('  %-28s cpu |err| median %.2f ms, drawing |err| median %.2f ms, pacer frame lengths right %.2f%% (%d updates), lag steps console %d / model %d' % (
            label, st.median(ec) if ec else -1, st.median(ed) if ed else -1, 100.0 * same / max(tot, 1), tot, lc, lm))
        return perroom
    old_c = lambda r: r['cpu_m']; new_c = lambda r: cpu_new(r, th)
    old_d = lambda r: r['draw_m']; new_d = lambda r: r['draw_m'] + dfix.get((r['room'], 'fp' if 'fpturn' in r['style'] else 'tp'), 0.0)
    H = [r for r in R if r['run'] in test]
    print('held-out runs (%d updates):' % len(H))
    pa = report('model now', H, old_c, old_d); report('new CPU only', H, new_c, old_d); report('new drawing only', H, old_c, new_d); pb = report('new CPU + new drawing', H, new_c, new_d)
    print('  per room, frame lengths right (now -> new):', ', '.join('%s %.1f->%.1f' % (rm, 100 * pa[rm][0] / max(pa[rm][1], 1), 100 * pb[rm][0] / max(pb[rm][1], 1)) for rm in sorted(pa)))
    print('  per room, lag steps console / model now / model new:', ', '.join('%s %d/%d/%d' % (rm, pa[rm][2], pa[rm][3], pb[rm][3]) for rm in sorted(pa) if pa[rm][2] or pa[rm][3] or pb[rm][3]))
    print('all runs:'); report('model now', R, old_c, old_d); report('new CPU + new drawing', R, new_c, new_d)
    print('room CPU offsets (console - estimate, ms):', {rm: round(th[i], 2) for rm, i in idx.items()})
    print('drawing corrections added (ms, 0.7 x median):', {'%s %s' % k: round(v, 2) for k, v in sorted(dfix.items())})
    if write:
        import shutil, time
        for fn in ('coefcpu.json', 'bias2.json'): shutil.copy(os.path.join(B, 'lag', fn), os.path.join(B, 'lag', fn + '.bak-20261121e'))
        th2, idx2 = solve(use)                                   # final fit on every run
        CC['scale'], CC['spike_scale'], CC['offset'] = round(th2[0], 4), round(th2[1], 3), round(th2[2], 3)
        CC['room2'] = {rm: round(th2[i], 2) for rm, i in idx2.items()}
        CC['note_20261121e'] = 'cpufit3.py: scale, spike_scale, offset and room2 refitted on %d matched console updates of the lq + lr queues (rooms with the console game file)' % len(use)
        json.dump(CC, open(os.path.join(B, 'lag', 'coefcpu.json'), 'w'), indent=1)
        BI = json.load(open(os.path.join(B, 'lag', 'bias2.json')))
        dall = collections.defaultdict(list)
        for r in R:
            if r['draw_c'] is None or r['draw_m'] is None or r['dt_c'] != r['dt_m']: continue
            dall[(r['room'], 'fp' if 'fpturn' in r['style'] else 'tp')].append(r['draw_c'] - r['draw_m'])
        for (rm, kind), v in dall.items():
            if len(v) < 150: continue
            e = BI.setdefault(rm, {}).setdefault(kind, {'bias': 0.0, 'views': 0}); e['bias'] = round(e.get('bias', 0.0) - 0.7 * st.median(v), 2)   # lagserver: drawing = model - bias; e['moving_updates_20261121'] = len(v)
        json.dump(BI, open(os.path.join(B, 'lag', 'bias2.json'), 'w'), indent=1)
        print('written: coefcpu.json, bias2.json (old copies *.bak-20261121e)')


if __name__ == '__main__':
    if sys.argv[1] == 'pairs': pairs(sys.argv[2], sys.argv[3])
    else: fit(sys.argv[2].split(','), '--write' in sys.argv)
