#!/usr/bin/env python3
# Claude 2026-11-21: per-start window for the door-text pair on the 765 spots that clipped in pc765_text.py. Slots: none | s16-17 | s18-19 | s20-21 | s22-23 | s24-25
import json, math, os, subprocess, sys, time, threading
D = os.path.dirname(os.path.abspath(__file__)); N = 46
def pat(lags):
    p = ['2'] * N
    for u in lags: p[u] = '3'
    return ''.join(p)
ps = ['none nolag 1 ' + '2' * N]
for f, rg in (('one', (16, 17)), ('alt', (18, 19)), ('slip', (20, 21)), ('fp45', (22, 23)), ('other', (24, 25))):
    for s in rg: ps.append('%s p%d 1 %s' % (f, s, pat([s, s + 1])))
pf = os.path.join(D, 'out', 'pats765text2.txt'); open(pf, 'w').write('\n'.join(ps) + '\n')
pts = []
for l in open(os.path.join(D, 'out', 'pc765text.txt')):
    a = l.split(); i = a.index('|') + 1; fam = {}
    while a[i] != '|': fam[a[i]] = int(a[i + 2]); i += 6
    if fam.get('slip', 0) > 0 or fam.get('other', 0) > 0: pts.append(a[1:5])
env = dict(os.environ, BK_PATS=pf)
pr = subprocess.Popen([os.path.join(D, 'bkpc.exe'), os.path.join(D, 'rooms', '0x79.bkp'), 'pcancel2'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, text=True, creationflags=0x08000000)
lines = []
def rd():
    for l in pr.stdout:
        if l.startswith('S '): lines.append(l.rstrip('\n'))
th = threading.Thread(target=rd); th.start()
pr.stdin.write('\n'.join(' '.join(p) for p in pts) + '\nFLUSH\n'); pr.stdin.close(); th.join(); pr.wait()
open(os.path.join(D, 'out', 'pc765text2.txt'), 'w').write('\n'.join(lines) + '\n'); print(len(pts), 'spots', len(lines), 'lines')
