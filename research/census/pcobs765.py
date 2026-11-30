#!/usr/bin/env python3
# Claude 2026-11-24: the user's real NTSC egg-lag jump patterns at the 765 door (N64 log 2026-11-24 18:37-18:56),
# as punch-cancel patterns from B (as recorded, and shifted later by s updates), every hold spot within R of the door.
#   python pcobs765.py ntsc|pal R
import csv, json, math, os, subprocess, sys, threading, time
D = os.path.dirname(os.path.abspath(__file__)); N = 46
ver, R = sys.argv[1], float(sys.argv[2]); dx, dz = 2700.0, 874.0
LOG = r'E:\banjo\research\ntsc\lagwatch\updates-n64-20261124-183606.csv'
AIR = {'0x05', '0x06', '0x0F', '0x10', '0x12', '0x13', '0x2F', '0x3D', '0x08', '0x1D', '0x22', '0x28'}
r = [x for x in csv.DictReader(open(LOG)) if x['map'] == '0x79' and x['dt_vi']]
obs = []; cur = None
for i, x in enumerate(r):
    a = x['state'] in AIR
    if a and cur is None: cur = i
    if not a and cur is not None:
        p = ''.join(min(x2['dt_vi'], '3') for x2 in r[max(0, cur - 4):i])   # 4 updates before take-off + the air time
        if any(c == '3' for c in p): obs.append(p)
        cur = None
ps = ['none nolag 1 ' + '2' * N]
fam = {0: 'one', 1: 'alt', 2: 'slip', 3: 'fp45', 4: 'other'}
for k, p in enumerate(obs):
    for s in range(0, 25):                     # lag window starts s updates after B
        q = ('2' * s + p + '2' * N)[:N]
        ps.append('%s o%d_s%d 1 %s' % (fam[min(s // 5, 4)], k, s, q))
pf = os.path.join(D, 'out', 'patsobs765.txt'); open(pf, 'w').write('\n'.join(ps) + '\n')
j = json.load(open(os.path.join(D, 'out', 'v2-%s-0x79.json' % ver))); pts = []
for kind in ('flat', 'slope'):
    for h in j[kind]['holds']:
        if math.hypot(float(h[0]) - dx, float(h[2]) - dz) <= R: pts.append(' '.join(str(v) for v in h[:4]))
env = dict(os.environ, BK_PATS=pf); t0 = time.time()
pr = subprocess.Popen([os.path.join(D, 'bkpc.exe'), os.path.join(D, 'rooms', '0x79.bkp'), 'pcancel2'] + (['ntsc'] if ver == 'ntsc' else []),
                      stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, text=True, creationflags=0x08000000)
lines = []
def rd():
    for l in pr.stdout:
        if l.startswith('S '): lines.append(l.rstrip('\n'))
th = threading.Thread(target=rd); th.start()
for i in range(0, len(pts), 2000): pr.stdin.write('\n'.join(pts[i:i + 2000]) + '\nFLUSH\n'); pr.stdin.flush()
pr.stdin.close(); th.join(); pr.wait()
open(os.path.join(D, 'out', 'pcobs765-%s.txt' % ver), 'w').write('\n'.join(lines) + '\n')
print('%s: %d observed lag jumps, %d patterns, %d spots within %.0f, %.1f min' % (ver, len(obs), len(ps), len(pts), R, (time.time() - t0) / 60))
for p in obs: print('   ', p)
hits = []
for l in lines:
    a = l.split(); i = a.index('|') + 1
    while a[i] != '|':
        if int(a[i + 2]) > 0: hits.append((math.hypot(float(a[1]) - dx, float(a[3]) - dz), a[i], a[i + 4], a[i + 5], l.split('| best')[1].strip(), ' '.join(a[1:5])))
        i += 6
print('clip spots:', len(set(h[5] for h in hits)))
for h in sorted(hits)[:25]: print('  %.0f from the door  [%s] share %s A %s  best %s  %s' % (h[0], h[1], h[3], h[2], h[4], h[5]))
