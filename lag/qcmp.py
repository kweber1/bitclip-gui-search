# qcmp.py -- Claude 2026-11-21: the console test queue against the emulator + model, all at once.
#   python lag/qcmp.py [PREFIX]   -> lag\qcmp_summary.csv (one row per console run and sound phase), lag\qcmp_rows.csv (one row per matched update)
# Alignment: the first update where Banjo's x, z or move state changes, on both sides. A room change (a 6+ VI frame) ends the comparison.
import csv, json, struct, os, sys, re, statistics as st
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); O = os.path.join(B, 'check', 'out')
f32 = lambda h: struct.unpack('>f', bytes.fromhex(h))[0]; PRE = sys.argv[1] if len(sys.argv) > 1 else 'q'; SUF = sys.argv[2] if len(sys.argv) > 2 else ''   # SUF: compare reruns named e<...><SUF> (emulator sound phase only)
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
    J = {j['n']: j for j in map(json.loads, open(os.path.join(O, 'lag-' + name, 'frames.jsonl')))}; out = []; last = None
    for r in csv.DictReader(open(os.path.join(O, name + '.lag.csv'))):
        n = int(r['n'])
        if n == last: continue
        last = n; j = J.get(n, {})
        out.append(dict(x=f32(r['x']), z=f32(r['z']), st=('%X' % int(r['state'], 16)), dt=int(r['dtvi']), draw=float(r['draw_ms']) if r['draw_ms'] else None, cpu=float(r['cpu_ms']) if r['cpu_ms'] else None, edge=j.get('edge'), sound=j.get('sound_ms'), alt=j.get('draw_other_sound_vi'), n=n))
    return out
OUTS = os.environ.get('QCMP_OUT', SUF)   # Claude 2026-11-21: output name suffix on its own (runs can be compared in chunks)
S = open(os.path.join(B, 'lag', 'qcmp_summary%s.csv' % OUTS), 'w', newline=''); WS = csv.writer(S)
WS.writerow(['console run', 'style', 'room', 'emulator run', 'sound phase', 'updates compared', 'same frame length', 'lag steps console', 'lag steps model', 'VI console', 'VI model', 'furthest apart', 'drawing console - model median', 'drawing abs median', 'drawing console median', 'cpu console - model median', 'close calls (edge < 1 ms)'])
RW = csv.writer(open(os.path.join(B, 'lag', 'qcmp_rows%s.csv' % OUTS), 'w', newline='')); RW.writerow(['console run', 'emulator run', 'i', 'dt console', 'dt model', 'draw console', 'draw model', 'cpu console', 'cpu model', 'phi console', 'edge', 'sound_ms', 'dxz', 'state console', 'state emulator'])
n = 0
for f in sorted(os.listdir(L)):
    if not f.endswith('_info.json') or f.startswith('qtest') or not (re.match(PRE[3:], f[:-10]) if PRE.startswith('re:') else f.startswith(PRE)): continue
    tag = f[:-10]; style, room = tag[1:].split('-', 1)
    try: c = console(tag)
    except Exception as x: print(tag, 'console data missing:', x); continue
    for ph in (('',) if SUF else ('', 'f')):
        name = 'e' + tag[1:] + ph + SUF
        if not os.path.exists(os.path.join(O, name + '.lag.csv.done')): continue
        try: e = emulator(name)
        except Exception as x: print(name, 'failed:', x); continue
        s0 = start(e); e0 = []
        for i in range(s0, len(e) - 1):      # position, move state and frame length are read after the next update has begun (one update ahead); CPU, drawing and the rest belong to the row's own update
            r = dict(e[i + 1]); r.update(x=e[i]['x'], z=e[i]['z'], st=e[i]['st'], dt=e[i]['dt']); e0.append(r)
        c0 = c[start(c):];
        # the emulator's row for an update shows Banjo after the next update has started: its first moving row is one update early, so its rows pair with the console's one later (checked 2026-11-21: CPU times correlate 0.76 at +1, 0.52 at 0)
        m = min(len(c0), len(e0)); k = m
        for i in range(m):
            if c0[i]['dt'] >= 6 or e0[i]['dt'] >= 6: k = i; break
        c0, e0 = c0[:k], e0[:k]
        if k < 5: WS.writerow([tag, style, room, name, 'flipped' if ph else 'as emulator', k] + [''] * 11); continue
        dd = [a['draw'] - b['draw'] for a, b in zip(c0, e0) if a['draw'] is not None and b['draw'] is not None and a['dt'] == b['dt']]
        cc = [a['cpu'] - b['cpu'] for a, b in zip(c0, e0) if a['cpu'] is not None and b['cpu'] is not None]
        far = max(abs(a['x'] - b['x']) + abs(a['z'] - b['z']) for a, b in zip(c0, e0))
        md = lambda v: '%+.2f' % st.median(v) if v else ''
        WS.writerow([tag, style, room, name, 'flipped' if ph else 'as emulator', k, sum(a['dt'] == b['dt'] for a, b in zip(c0, e0)), sum(a['dt'] >= 3 for a in c0), sum(b['dt'] >= 3 for b in e0), sum(a['dt'] for a in c0), sum(b['dt'] for b in e0), '%.1f' % far,
                     md(dd), '%.2f' % st.median(map(abs, dd)) if dd else '', '%.1f' % st.median([a['draw'] for a in c0 if a['draw'] is not None]) if any(a['draw'] is not None for a in c0) else '', md(cc), sum(1 for b in e0 if b['edge'] is not None and b['edge'] < 1)])
        if not ph:
            for i, (a, b) in enumerate(zip(c0, e0)): RW.writerow([tag, name, i, a['dt'], b['dt'], a['draw'], b['draw'], a['cpu'], b['cpu'], a['phi'], b['edge'], b['sound'], '%.2f' % (abs(a['x'] - b['x']) + abs(a['z'] - b['z'])), a['st'], b['st']])
        n += 1
S.close(); print(n, 'comparisons -> lag\\qcmp_summary.csv, lag\\qcmp_rows.csv', flush=True)
