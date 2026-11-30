#!/usr/bin/env python3
# Claude 2026-11-21: can a 1-VI update (dt 0.02) alone make a punch-cancel crack clip? GPU pcancel2 with '1' in the patterns.
# Families: none | one = one 1-VI update | alt = two 1-VI updates | slip = 3-then-1 or 1-then-3 pairs (the pacer's catch-up) |
#           fp45 = one long update (reference) | other = one 1-VI update + one long update anywhere.
#   python pc1vi.py ROOM DOORX DOORY DOORZ R   -> out\pc1vi-ROOM.txt + summary line
import json, math, os, subprocess, sys, threading, time
D = os.path.dirname(os.path.abspath(__file__)); N = 46
room, dx, dy, dz, R = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
def pat(d):
    p = ['2'] * N
    for u, v in d.items(): p[u] = str(v)
    return ''.join(p)
ps = ['none nolag 1 ' + '2' * N]
for u in range(N): ps.append('one o%d 1 %s' % (u, pat({u: 1})))
for u in range(N):
    for v in range(u + 1, N): ps.append('alt a%d_%d 1 %s' % (u, v, pat({u: 1, v: 1})))
for u in range(N - 1): ps.append('slip p31_%d 1 %s' % (u, pat({u: 3, u + 1: 1}))); ps.append('slip p13_%d 1 %s' % (u, pat({u: 1, u + 1: 3})))
for u in range(N): ps.append('fp45 l%d 1 %s' % (u, pat({u: 3})))
for u in range(N):
    for v in range(N):
        if u != v: ps.append('other m%d_%d 1 %s' % (u, v, pat({u: 1, v: 3})))
pf = os.path.join(D, 'out', 'pats1vi.txt'); open(pf, 'w').write('\n'.join(ps) + '\n')
j = json.load(open(os.path.join(D, 'out', 'v2-pal-%s.json' % room))); pts = []
for kind in ('flat', 'slope'):
    for h in j[kind]['holds']:
        x, y, z = float(h[0]), float(h[1]), float(h[2])
        if math.hypot(x - dx, z - dz) <= R: pts.append([str(h[0]), str(h[1]), str(h[2]), str(h[3])])
t0 = time.time(); env = dict(os.environ, BK_PATS=pf)
pr = subprocess.Popen([os.path.join(D, 'bkpc.exe'), os.path.join(D, 'rooms', '%s.bkp' % room), 'pcancel2'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, text=True, creationflags=0x08000000)
lines = []
def rd():
    for l in pr.stdout:
        if l.startswith('S '): lines.append(l.rstrip('\n'))
th = threading.Thread(target=rd); th.start()
for i in range(0, len(pts), 2000): pr.stdin.write('\n'.join(' '.join(p) for p in pts[i:i + 2000]) + '\nFLUSH\n'); pr.stdin.flush()
pr.stdin.close(); th.join(); err = pr.stderr.read(); pr.wait()
open(os.path.join(D, 'out', 'pc1vi-%s.txt' % room), 'w').write('\n'.join(lines) + '\n')
cnt = {}
for l in lines:
    a = l.split(); i = a.index('|') + 1
    while a[i] != '|':
        if int(a[i + 2]) > 0: cnt[a[i]] = cnt.get(a[i], 0) + 1
        i += 6
print('%s: %d spots within %.0f, %d patterns, %.1f min, rc %d | clip spots per family: %s %s' % (room, len(pts), R, len(ps), (time.time() - t0) / 60, pr.returncode, cnt, err[-300:] if pr.returncode else ''), flush=True)
open(os.path.join(D, 'out', 'pc1vi-summary.txt'), 'a').write('%s %s\n' % (room, cnt))
