# cpucal2.py -- Claude 2026-11-20: room CPU offsets for model 2 from matched runs (console sweep TAG against check\out\NAME, as movecmp.py).
#   python lag/cpucal2.py TAG NAME ROOM [TAG NAME ROOM ...] [--write]   console cpu (sound thread taken out when its timer fell inside the update) - emulator cpu_game
import csv, json, struct, sys, os, statistics as st
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]
def moving(a, key):
    for i in range(1, len(a)):
        if abs(key(a[i])[0] - key(a[0])[0]) + abs(key(a[i])[1] - key(a[0])[1]) > 0.5: return i - 1
    return 0
args = [a for a in sys.argv[1:] if a != '--write']; CC = json.load(open(os.path.join(B, 'lag', 'coefcpu.json'))); R2 = CC.setdefault('room2', {}); LA = 2.3; res = {}
for tag, name, room in zip(args[0::3], args[1::3], args[2::3]):
    try:
        U = [u for u in csv.DictReader(open(os.path.join(L, tag + '_upd.csv'))) if u['timer'] != '']; FR = list(csv.DictReader(open(os.path.join(L, tag + '_frames.csv')))); F = {int(r['timer']): (i, r) for i, r in enumerate(FR) if r['timer']}
        cons = []
        for u in U:
            t = int(u['timer'])
            if t not in F or F[t][0] == 0: cons.append(None); continue
            i, r = F[t]; phi = float(r['phi_ms']); cpu = float(r['cpu_ms']); av = phi + (0 if ((int(FR[i - 1]['vi']) + 1) & 1) else 20)
            nin = sum(1 for ta in (av + 5.97, av + 45.97, av + 85.97) if 0 < ta < cpu); cons.append(cpu - LA * nin)
        i0 = moving(U, lambda u: (float(u['x']), float(u['z']))); E = []; last = None
        J = {j['n']: j for j in map(json.loads, open(os.path.join(B, 'check', 'out', 'lag-' + name, 'frames.jsonl')))}
        for r in csv.DictReader(open(os.path.join(B, 'check', 'out', name + '.lag.csv'))):
            n = int(r['n'])
            if n != last: E.append((f32(r['x']), f32(r['z']), J.get(n))); last = n
        j0 = moving(E, lambda e: (e[0], e[1])) + 1; d = []   # the emulator's row for an update shows Banjo after the next update has started: its first moving row is one update early, so its rows pair with the console's one later (checked 2026-11-21: CPU times correlate 0.76 at +1, 0.52 at 0)
        for c, e in zip(cons[i0:], E[j0:]):
            if e[2] and e[2].get('want', 2) >= 6: break          # room change: stop
            if c is not None and c > 70: break
            if c is not None and e[2] and 'cpu_game' in e[2]: d.append(c - e[2]['cpu_game'])
        if len(d) < 10: print(room, tag, 'too few matched updates'); continue
        d.sort(); med = st.median(d); res.setdefault(room, []).append(med); print('%s %s/%s: n %d console - emulator game cpu: median %+.2f (10%% %+.2f, 90%% %+.2f) | current offset %s' % (room, tag, name, len(d), med, d[len(d) // 10], d[9 * len(d) // 10], R2.get(room, 0)))
    except Exception as x: print(room, tag, name, 'failed:', x)
if '--write' in sys.argv:
    for room, v in res.items(): R2[room] = round(R2.get(room, 0) + st.mean(v), 2)
    json.dump(CC, open(os.path.join(B, 'lag', 'coefcpu.json'), 'w'), indent=1); print('written room2:', json.dumps(R2))
