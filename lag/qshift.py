# qshift.py -- Claude 2026-11-21: which emulator request pairs with a console frame (by timer)? correlation of the two CPU times at shifts -2..2
import csv, json, os, struct, sys, statistics
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); O = os.path.join(B, 'check', 'out'); f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]
def corr(a, b):
    ma, mb = statistics.mean(a), statistics.mean(b); s = sum((x - ma) * (y - mb) for x, y in zip(a, b)); return s / ((sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** 0.5 + 1e-9)
def start(a):
    for i in range(1, len(a)):
        if abs(a[i][0] - a[0][0]) + abs(a[i][1] - a[0][1]) > 0.5 or a[i][2] != a[0][2]: return max(0, i - 1)
    return 0
acc = {s: [] for s in range(-2, 3)}
for tag in sys.argv[1:]:
    name = 'e' + tag[1:]
    U = [u for u in csv.DictReader(open(os.path.join(L, tag + '_upd.csv'))) if u['timer'] != '']; FR = {int(r['timer']): float(r['cpu_ms']) for r in csv.DictReader(open(os.path.join(L, tag + '_frames.csv'))) if r['timer']}
    J = {j['n']: j for j in map(json.loads, open(os.path.join(O, 'lag-' + name, 'frames.jsonl')))}; E = []; last = None
    for r in csv.DictReader(open(os.path.join(O, name + '.lag.csv'))):
        n = int(r['n'])
        if n != last: E.append((f32(r['x']), f32(r['z']), '%X' % int(r['state'], 16), int(r['gt']), n)); last = n
    cu = [(float(u['x']), float(u['z']), u['state'].upper(), int(u['timer'])) for u in U]; i0, j0 = start(cu), start(E); off = cu[i0][3] - E[j0][3]; pos = {e[3]: e for e in E}
    for s in acc:
        a, b = [], []
        for t, c in FR.items():
            ne = t - off + s
            if ne in pos and pos[ne][4] in J and 'cpu' in J[pos[ne][4]] and c < 80: a.append(c); b.append(J[pos[ne][4]]['cpu'])
        if len(a) > 20: acc[s].append(corr(a, b))
    print(tag, ' '.join('s%+d %.2f' % (s, acc[s][-1]) for s in acc if acc[s]), flush=True)
print('mean', ' '.join('s%+d %.3f' % (s, statistics.mean(v)) for s, v in acc.items() if v))
