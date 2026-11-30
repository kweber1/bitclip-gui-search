# cpudump.py -- Claude 2026-11-21: matched updates (console sweep TAG against emulator run NAME) for CPU-model fitting -> lag\cpu_rows.csv (appends)
#   python lag/cpudump.py TAG NAME ROOM [TAG NAME ROOM ...]
import csv, json, struct, sys, os
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]
out = os.path.join(B, 'lag', 'cpu_rows.csv'); new = not os.path.exists(out); fo = open(out, 'a', newline=''); w = csv.writer(fo)
if new: w.writerow(['tag', 'name', 'room', 'i', 'con_cpu', 'con_phi', 'con_rdp', 'con_dt', 'con_vi_prev', 'emu_busy_ms', 'emu_tidy_ms', 'emu_passes', 'emu_cpu_game', 'emu_head', 'emu_draw', 'emu_want', 'emu_sound_ms', 'emu_tris', 'emu_sent', 'dxz'])
def moving(a, key):
    for i in range(1, len(a)):
        if abs(key(a[i])[0] - key(a[0])[0]) + abs(key(a[i])[1] - key(a[0])[1]) > 0.5 or key(a[i])[2] != key(a[0])[2]: return i - 1
    return 0
args = sys.argv[1:]
for tag, name, room in zip(args[0::3], args[1::3], args[2::3]):
    try:
        U = [u for u in csv.DictReader(open(os.path.join(L, tag + '_upd.csv'))) if u['timer'] != '']; FR = list(csv.DictReader(open(os.path.join(L, tag + '_frames.csv')))); F = {int(r['timer']): (i, r) for i, r in enumerate(FR) if r['timer']}
        J = {j['n']: j for j in map(json.loads, open(os.path.join(B, 'check', 'out', 'lag-' + name, 'frames.jsonl')))}; E = []; last = None
        for r in csv.DictReader(open(os.path.join(B, 'check', 'out', name + '.lag.csv'))):
            n = int(r['n'])
            if n != last: E.append((f32(r['x']), f32(r['z']), r['state'], J.get(n))); last = n
        i0 = moving(U, lambda u: (float(u['x']), float(u['z']), u['state'])); j0 = moving(E, lambda e: (e[0], e[1], e[2])) + 1; k = 0   # the emulator's row for an update shows Banjo after the next update has started: its first moving row is one update early, so its rows pair with the console's one later (checked 2026-11-21: CPU times correlate 0.76 at +1, 0.52 at 0)
        for u, e in zip(U[i0:], E[j0:]):
            t = int(u['timer']); j = e[3]
            if t not in F or F[t][0] == 0 or not j or 'busy' not in j: continue
            if j.get('want', 2) >= 6 or int(u['dtvi']) >= 6: break
            i, r = F[t]; pv = FR[i - 1]
            w.writerow([tag, name, room, k, r['cpu_ms'], r['phi_ms'], r['rdp_ms'], r['dt'], pv['vi'], '%.3f' % (j['busy'] / 46875), j.get('tidy_ms', 0), j.get('passes', 0), j.get('cpu_game', ''), j.get('head', ''), j.get('draw', ''), j.get('want', ''), j.get('sound_ms', ''), j.get('tris', ''), j.get('sent', ''), '%.2f' % (abs(float(u['x']) - e[0]) + abs(float(u['z']) - e[1]))]); k += 1
        print(room, tag, name, k, 'rows', flush=True)
    except Exception as x: print(room, tag, name, 'failed:', x, flush=True)
