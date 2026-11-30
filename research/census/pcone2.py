#!/usr/bin/env python3
# Claude 2026-11-24: the 810-style setup at another door: steady 3-VI lag with one or two 2-VI updates (the unpause), punch cancel.
# Families: none = all 2 | one = one 1-VI update at u (0..45) | alt = two 1-VI updates at u < v (any) | slip = two in a row.
#   python pc1vi2.py ROOM ntsc|pal DOORX DOORZ R   -> out\pc1vi2-ROOM-VER.txt + summary
import json, math, os, subprocess, sys, threading, time
D = os.path.dirname(os.path.abspath(__file__)); N = 46
room, ver, dx, dz, R = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
def pat(d):
    p = ['3'] * N
    for u, v in d.items(): p[u] = str(v)
    return ''.join(p)
ps = ['none all3 1 ' + '3' * N]
for u in range(N): ps.append('one o%d 1 %s' % (u, pat({u: 2})))
for u in range(N):
    for v in range(u + 1, N): ps.append('alt a%d_%d 1 %s' % (u, v, pat({u: 2, v: 2})))
for u in range(N - 1): ps.append('slip s%d 1 %s' % (u, pat({u: 2, u + 1: 2})))
pf = os.path.join(D, 'out', 'patsone2.txt'); open(pf, 'w').write('\n'.join(ps) + '\n')
j = json.load(open(os.path.join(D, 'out', 'v2-%s-%s.json' % (ver, room)))); pts = []
for kind in ('flat', 'slope'):
    for h in j[kind]['holds']:
        x, z = float(h[0]), float(h[2])
        if math.hypot(x - dx, z - dz) <= R: pts.append(' '.join(str(v) for v in h[:4]))
t0 = time.time(); env = dict(os.environ, BK_PATS=pf)
args = [os.path.join(D, 'bkpc.exe'), os.path.join(D, 'rooms', '%s.bkp' % room), 'pcancel2'] + (['ntsc'] if ver == 'ntsc' else [])
pr = subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, text=True, creationflags=0x08000000)
lines = []
def rd():
    for l in pr.stdout:
        if l.startswith('S '): lines.append(l.rstrip('\n'))
th = threading.Thread(target=rd); th.start()
for i in range(0, len(pts), 2000): pr.stdin.write('\n'.join(pts[i:i + 2000]) + '\nFLUSH\n'); pr.stdin.flush()
pr.stdin.close(); th.join(); err = pr.stderr.read(); pr.wait()
open(os.path.join(D, 'out', 'pcone2-%s-%s.txt' % (room, ver)), 'w').write('\n'.join(lines) + '\n')
cnt = {}; hits = []
for l in lines:
    a = l.split(); i = a.index('|') + 1
    while a[i] != '|':
        if int(a[i + 2]) > 0:
            cnt[a[i]] = cnt.get(a[i], 0) + 1; hits.append((math.hypot(float(a[1]) - dx, float(a[3]) - dz), a[i], l))
        i += 6
held = sum(1 for l in lines if int(l.split()[6]) > 0)
s = '%s %s: %d hold spots within %.0f of the door, %d held a punch cancel, %d patterns, %.1f min, rc %d | clip spots per family: %s' % (
    room, ver, len(pts), R, held, len(ps), (time.time() - t0) / 60, pr.returncode, cnt or 'none')
print(s, flush=True)
for d, fam, l in sorted(hits)[:20]: print('  %.0f from the door [%s] %s' % (d, fam, l[:200]))
if pr.returncode: print(err[-500:])
open(os.path.join(D, 'out', 'pcone2-summary.txt'), 'a').write(s + '\n')
