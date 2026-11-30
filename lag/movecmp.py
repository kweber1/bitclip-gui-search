# movecmp.py -- Claude 2026-11-20: a console sweep (sc64_pal_lagsweep.py TAG) against the same inputs in BizHawk with the lag model (check\run_lag.py NAME).
#   python lag/movecmp.py TAG NAME [TAG NAME ...]     frame lengths per update from the update Banjo first moves, lag steps, total VI, drawing time
import csv, os, struct, sys
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap')
f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]
def console(tag):
    U = list(csv.DictReader(open(os.path.join(D, tag + '_upd.csv')))); F = {int(r['timer']): r for r in csv.DictReader(open(os.path.join(D, tag + '_frames.csv'))) if r['timer']}; out = []
    for u in U:
        if u['timer'] == '': continue
        f = F.get(int(u['timer'])); out.append((float(u['x']), float(u['z']), int(u['dtvi']), float(f['draw_ms']) if f and float(f['rdp_ms']) > 0 else None, float(f['cpu_ms']) if f else None))
    return out
def emulator(name):
    out = []; last = None
    for r in csv.DictReader(open(os.path.join(B, 'check', 'out', name + '.lag.csv'))):
        n = int(r['n'])
        if n != last: out.append((f32(r['x']), f32(r['z']), int(r['dtvi']), float(r['draw_ms']) if r['draw_ms'] else None, float(r['cpu_ms']) if r['cpu_ms'] else None)); last = n
    return out
def moving(a):
    for i in range(1, len(a)):
        if abs(a[i][0] - a[0][0]) + abs(a[i][1] - a[0][1]) > 0.5: return a[i - 1:]
    return a
for tag, name in zip(sys.argv[1::2], sys.argv[2::2]):
    try: c = moving(console(tag)); e = moving(emulator(name)); e = [(a[0], a[1], a[2], b[3], b[4]) for a, b in zip(e, e[1:])]   # position and frame length from the row, drawing and CPU from the next row (see qcmp.py)   # the emulator's row for an update shows Banjo after the next update has started: its first moving row is one update early, so its rows pair with the console's one later (checked 2026-11-21: CPU times correlate 0.76 at +1, 0.52 at 0)
    except Exception as x: print(tag, name, 'missing:', x); continue
    for k in range(min(len(c), len(e))):          # a room change (a very long frame on either side) ends the comparison: after it the two are in another room
        if c[k][2] >= 6 or e[k][2] >= 6: c = c[:k]; e = e[:k]; break
    n = min(len(c), len(e)); sc = ''.join(str(min(x[2], 9)) for x in c[:n]); se = ''.join(str(min(x[2], 9)) for x in e[:n])
    dd = [(a[3] - b[3]) for a, b in zip(c[:n], e[:n]) if a[3] is not None and b[3] is not None and a[2] == b[2]]; cc = [(a[4] - b[4]) for a, b in zip(c[:n], e[:n]) if a[4] is not None and b[4] is not None]
    pos = max(abs(a[0] - b[0]) + abs(a[1] - b[1]) for a, b in zip(c[:n], e[:n]))
    print('%s / %s: %d updates' % (tag, name, n)); print('  console  ' + sc); print('  emulator ' + se)
    print('  same frame length on %d of %d | lag steps console %d emulator %d | total VI console %d emulator %d | furthest apart %.1f units' % (sum(a == b for a, b in zip(sc, se)), n, sum(ch >= '3' for ch in sc), sum(ch >= '3' for ch in se), sum(map(int, sc)), sum(map(int, se)), pos))
    if dd: print('  drawing time console - model: median %+.2f ms, median abs %.2f | console draw median %.1f | cpu console - emulator median %+.1f' % (sorted(dd)[len(dd) // 2], sorted(map(abs, dd))[len(dd) // 2], sorted(a[3] for a in c[:n] if a[3] is not None)[n // 3], sorted(cc)[len(cc) // 2] if cc else 0))
