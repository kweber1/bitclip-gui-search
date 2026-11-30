# qpack.py -- Claude 2026-11-21 (qpack2: camera yaw must match too): training frames for the drawing model from the console test queue: for each console run (v15 taps: _ring.csv, _events.csv)
# and its emulator run with kept command lists (check\out\lag-<name>\ev-N.json.gz), up to K frames where both sides are at the same place:
#   the frame's commands (from the emulator) + the console's head start, CPU time, sound VI and length, RSP-done and RDP-done times.
#   python lag/qpack.py [K] [PREFIX]  -> sc64-pal-lagmap\qpack\<console run>.json.gz
import csv, json, gzip, os, sys, struct
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); O = os.path.join(B, 'check', 'out'); Q = os.path.join(L, os.environ.get('QPACK_DIR', 'qpack3')); os.makedirs(Q, exist_ok=True)   # QPACK_DIR: another output folder (Claude 2026-11-21)
K = int(sys.argv[1]) if len(sys.argv) > 1 else 16; PRE = sys.argv[2] if len(sys.argv) > 2 else 'q'; f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]
ms = lambda a, b: ((((a - b) & 0xFFFFFFFF) ^ 0x80000000) - 0x80000000) / 46875.0
def start(a):
    for i in range(1, len(a)):
        if abs(a[i][0] - a[0][0]) + abs(a[i][1] - a[0][1]) > 0.5 or a[i][2] != a[0][2]: return max(0, i - 1)
    return 0
tot = 0
for f in sorted(os.listdir(L)):
    if not (f.startswith(PRE) and f.endswith('_info.json')) or f.startswith('qtest'): continue
    tag = f[:-10]; name = os.environ.get('QPACK_EPREFIX', 'e') + tag[1:]; X = os.path.join(O, 'lag-' + name); outf = os.path.join(Q, tag + '.json.gz')
    if os.path.exists(outf) or not os.path.exists(os.path.join(O, name + '.lag.csv.done')) or not os.path.exists(os.path.join(L, tag + '_events.csv')): continue
    try:
        ring = {int(r['k']): [int(r['w%d' % i]) for i in range(10)] for r in csv.DictReader(open(os.path.join(L, tag + '_ring.csv')))}
        ev = [(int(r['count']), r['kind'], int(r['aux'])) for r in csv.DictReader(open(os.path.join(L, tag + '_events.csv')))]
        FR = {int(r['k']): r for r in csv.DictReader(open(os.path.join(L, tag + '_frames.csv')))}
        U = [u for u in csv.DictReader(open(os.path.join(L, tag + '_upd.csv'))) if u['timer'] != '']
        E = []; last = None
        for r in csv.DictReader(open(os.path.join(O, name + '.lag.csv'))):
            n = int(r['n'])
            if n != last: E.append((f32(r['x']), f32(r['z']), '%X' % int(r['state'], 16), int(r['gt']), n)); last = n
        cu = [(float(u['x']), float(u['z']), u['state'].upper(), int(u['timer'])) for u in U]
        cyaw = {int(u['timer']): float(u['watch_a_float']) for u in U if u['watch_a_float'] not in ('', None)}
        J = {j['n']: j for j in map(json.loads, open(os.path.join(X, 'frames.jsonl')))}
        i0, j0 = start(cu), start(E); off = cu[i0][3] - E[j0][3]
        pos = {e[3]: e for e in E}; cpos = {c[3]: c for c in cu}
        c0 = ring[min(ring)][0]; T = lambda c: ms(c, c0)
        evt = [(T(c), kd, ax) for c, kd, ax in ev]; evt.sort()
        gd = [t for t, kd, ax in evt if kd == '50' and (ax & 8)]; dp = [t for t, kd, ax in evt if kd == 'D0']; a5 = [(t, ax) for t, kd, ax in evt if kd == 'A5']
        aud = []
        for i, (t, kd, ax) in enumerate(evt):
            if kd == '50' and ax == 0x20:
                nx = next(((t2, ax2) for t2, kd2, ax2 in evt[i + 1:] if kd2 == '50'), None)
                if nx and nx[1] == 4: aud.append((t, nx[0]))
        cand = []
        for k in sorted(ring):
            if k - 1 not in ring or k not in FR or FR[k]['timer'] == '': continue
            t = int(FR[k]['timer']); x0, x1 = T(ring[k - 1][5]), T(ring[k][5]); g = [v for v in gd if x0 < v <= x1 + 0.01]; d = [v for v in dp if x0 < v <= x1 + 0.01]
            if len(g) != 1 or len(d) != 1: continue
            ne = t - off + 1   # the emulator's row for an update shows Banjo after the next update has started: its first moving row is one update early, so its rows pair with the console's one later (checked 2026-11-21: CPU times correlate 0.76 at +1, 0.52 at 0)
            if ne not in pos or t not in cpos: continue
            if abs(pos[ne][0] - cpos[t][0]) + abs(pos[ne][1] - cpos[t][1]) > 1.0: continue
            jy = J.get(pos[ne][4], {}).get('cam'); 
            if not jy or t not in cyaw or abs(((jy[4] - cyaw[t]) + 180) % 360 - 180) > 2.0: continue      # the camera must face the same way too
            evf = os.path.join(X, 'ev-%d.json.gz' % pos[ne][4])
            if not os.path.exists(evf): continue
            head = float(FR[k]['phi_ms']); av = head + (0 if ((ring[k - 1][9] + 1) & 1) else 20); al = [ax for tt, ax in a5 if x0 - 25 < tt <= x1 + 0.01]
            cand.append(dict(k=k, head=head, cpu=T(ring[k][0]) - x0, av=av, audms=max(0.5, -0.95 + 0.92 * al[-1] / 1000) if al else None, aud=[[a - x0, b - x0] for a, b in aud if b > x0 and a < x1], rsp=g[0] - x0, dp=d[0] - x0, exit=x1 - x0, dt=int(FR[k]['dt']), evf=evf))
        if not cand: print(tag, 'no matched frames', flush=True); continue
        pick = [cand[int(i * (len(cand) - 1) / max(1, K - 1))] for i in range(min(K, len(cand)))] if len(cand) > K else cand
        out = []
        for c in pick:
            j = json.loads(gzip.open(c['evf'], 'rt').read()); c = dict(c); c.pop('evf'); c['classes'] = j['classes']; c['E'] = j['E']; c['emu_head'] = j.get('head'); c['emu_cpu'] = j.get('cpu'); c['emu_audms'] = j.get('audms'); out.append(c)
        info = json.load(open(os.path.join(L, f)))
        with gzip.open(outf, 'wt') as fo: json.dump({'tag': tag, 'map': '%02X' % info['map'], 'style': tag[1:].split('-')[0], 'matched': len(cand), 'frames': out}, fo)
        tot += len(out); print(tag, len(cand), 'matched,', len(out), 'packed', flush=True)
    except Exception as x: print(tag, 'failed:', repr(x), flush=True)
print('QPACK DONE', tot, 'frames', flush=True)
