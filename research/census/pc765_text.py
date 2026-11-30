#!/usr/bin/env python3
"""
Claude 2026-11-21: 765 door (PAL, MAP 0x79) GPU punch cancels with the note-door text's lag: the "not enough notes" text fires on the first
update Banjo's feet are within 290 (3D) of the door actor (2700, 800, 874); on the console it freezes the game ~66 VI and the next two updates
are long (game dt 15 and 3, both capped at 0.06 s). Families (bkpc pcancel2, 6 slots):
  none   no lag (reference)
  pair   two long updates in a row starting at update s (s = 0..40; s = 1 is a trigger on the claw update)
  trip   three long updates in a row (dt 15, 4 seen with eggs) starting at s
  early  pair at s = 0..3 only (the claw-update trigger, given separately so it shows on its own)
Spots: census v2 flat + slope hold spots of 0x79 within R of the door (horizontal), any height.
  python pc765_text.py [R]   -> out\\pc765text.txt, out\\pc765text-summary.txt
"""
import json, math, os, subprocess, sys, time, threading
D = os.path.dirname(os.path.abspath(__file__)); DOOR = (2700.0, 800.0, 874.0); N = 46
def pat(lags):
    p = ['2'] * N
    for u in lags: p[u] = '3'
    return ''.join(p)
def fams():
    out = ['none nolag 1 ' + '2' * N]
    G = [('one', range(0, 4)), ('alt', range(4, 16)), ('slip', range(16, 26)), ('fp45', range(26, 41))]   # slots reused: one = pair s0-3, alt = s4-15, slip = s16-25, fp45 = s26-40
    for f, rg in G:
        for s in rg: out.append('%s p%d 1 %s' % (f, s, pat([s, s + 1])))
    for s in range(0, 40): out.append('other t%d 1 %s' % (s, pat([s, s + 1, s + 2])))
    return out
def spots(R):
    j = json.load(open(os.path.join(D, 'out', 'v2-pal-0x79.json'))); pts = []
    for kind in ('flat', 'slope'):
        for h in j[kind]['holds']:
            x, y, z = float(h[0]), float(h[1]), float(h[2]); d = math.hypot(x - DOOR[0], z - DOOR[2])
            if d <= R: pts.append(([str(h[0]), str(h[1]), str(h[2]), str(h[3])], d))
    return pts
def main():
    R = float(sys.argv[1]) if len(sys.argv) > 1 else 320.0
    pts = spots(R); ps = fams(); pf = os.path.join(D, 'out', 'pats765text.txt'); open(pf, 'w').write('\n'.join(ps) + '\n')
    print('%d hold spots within %.0f of the 765 door, %d patterns' % (len(pts), R, len(ps)), flush=True)
    t0 = time.time(); env = dict(os.environ, BK_PATS=pf)
    pr = subprocess.Popen([os.path.join(D, 'bkpc.exe'), os.path.join(D, 'rooms', '0x79.bkp'), 'pcancel2'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, text=True, creationflags=0x08000000)
    lines = []
    def rd():
        for l in pr.stdout:
            if l.startswith('S '): lines.append(l.rstrip('\n'))
    th = threading.Thread(target=rd); th.start()
    for i in range(0, len(pts), 5000): pr.stdin.write('\n'.join(' '.join(p) for p, d in pts[i:i + 5000]) + '\nFLUSH\n'); pr.stdin.flush()
    pr.stdin.close(); th.join(); err = pr.stderr.read(); pr.wait()
    if pr.returncode: print('bkpc failed', pr.returncode, err[-2000:], flush=True); sys.exit(1)
    open(os.path.join(D, 'out', 'pc765text.txt'), 'w').write('\n'.join(lines) + '\n')
    print('%d spots hold or clip, %.1f min' % (len(lines), (time.time() - t0) / 60), flush=True); print('PC765TEXT DONE', flush=True)
if __name__ == '__main__': main()
