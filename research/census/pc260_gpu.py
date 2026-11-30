#!/usr/bin/env python3
"""
Claude 2026-11-21: 260 door (PAL, MAP 0x71) GPU punch-cancel search with lag patterns that have NO long update on
updates 19-29 after B (the window every earlier 260 clip needed). Uses bkpc.exe pcancel2 (k_pcancel2 = pc3.c on the GPU):
Banjo one claw lunge from the crack, B, A on the next update held 1..24 updates or the whole jump, the pattern = VI
length of each update from the claw update (2 normal, 3 lag).

Families (bkpc has 6 slots per run; the S line gives per family: held, clips, runs, best A, share; then the best clip):
  run "nowin":  none  no lag
                one   one long update on u in 0..18 or 30..45
                alt   two long updates, both outside 19..29
                slip  2..6 long updates in a row, all outside 19..29
                fp45  three separate long updates, all in 0..18 (first-person exit / door text style early lag)
                other 3/2 alternation (both phases) or all-3 lag that starts on u and stops before 19 (or starts at 30+)
  run "win":    reference: one long update on 19..29 (one), two with the first in 19..29 (alt)
Spots: census v2 flat hold spots of 0x71 within R (default 950) of the door (3845, 1250, 281), floor y 1250.
  python pc260_gpu.py [R] [edge]   (edge: families = the last long update on 13..18;  run in research\\bitclip-lab\\census-v2)  -> out\\pc260-<run>.txt and out\\pc260-summary.txt
"""
import json, math, os, subprocess, sys, time

D = os.path.dirname(os.path.abspath(__file__))
DOOR = (3845.0, 1250.0, 281.0)
N = 46
WIN = set(range(19, 30))


def pat(lags, base=None):
    p = list(base or '2' * N)
    for u in lags: p[u] = '3'
    return ''.join(p)


def fams_nowin():
    out = ['none nolag 1 ' + '2' * N]
    ok = [u for u in range(N) if u not in WIN]
    early = [u for u in range(19)]
    for u in ok: out.append('one l%d 1 %s' % (u, pat([u])))
    for i, a in enumerate(ok):
        for b in ok[i + 1:]: out.append('alt l%d_%d 1 %s' % (a, b, pat([a, b])))
    for k in range(2, 7):
        for s in range(N - k + 1):
            r = list(range(s, s + k))
            if not WIN.intersection(r): out.append('slip run%d_%d 1 %s' % (k, s, pat(r)))
    for i, a in enumerate(early):
        for j, b in enumerate(early[i + 1:], i + 1):
            for c in early[j + 1:]:
                if b > a + 1 and c > b + 1: out.append('fp45 t%d_%d_%d 1 %s' % (a, b, c, pat([a, b, c])))
    for s in list(range(0, 18)) + list(range(30, 44)):
        e = 19 if s < 19 else N
        for ph in (0, 1):
            lags = [u for u in range(s, e) if (u - s) % 2 == ph]
            if len(lags) >= 2: out.append('other alt%d_%d_p%d 1 %s' % (s, e, ph, pat(lags)))
        out.append('other all%d_%d 1 %s' % (s, e, pat(range(s, e))))
    return out


def fams_win():
    out = ['none nolag 1 ' + '2' * N]
    for u in sorted(WIN): out.append('one l%d 1 %s' % (u, pat([u])))
    for a in sorted(WIN):
        for b in range(a + 1, N): out.append('alt l%d_%d 1 %s' % (a, b, pat([a, b])))
    return out


EDGE = {13: 'none', 14: 'one', 15: 'alt', 16: 'slip', 17: 'fp45', 18: 'other'}


def fams_edge():
    """every pattern whose LAST long update is on L (13..18), family slot = L: pairs, non-adjacent triples, runs, alternation"""
    out = set()
    for L, f in EDGE.items():
        for a in range(L): out.add((f, 'p%d_%d' % (a, L), pat([a, L])))
        for a in range(L):
            for b in range(a + 2, L - 1): out.add((f, 't%d_%d_%d' % (a, b, L), pat([a, b, L])))
        for s in range(L): out.add((f, 'run%d_%d' % (s, L), pat(range(s, L + 1))))
        for s in range(L - 1, -1, -2): out.add((f, 'alt%d_%d' % (s, L), pat(range(s, L + 1, 2))))
        out.add((f, 'one%d' % L, pat([L])))
    return ['%s %s 1 %s' % t for t in sorted(out)]


def spots(R):
    j = json.load(open(os.path.join(D, 'out', 'v2-pal-0x71.json')))
    pts = []
    for h in j['flat']['holds']:
        x, y, z = float(h[0]), float(h[1]), float(h[2])
        if abs(y - 1250.0) > 5: continue
        d = math.hypot(x - DOOR[0], z - DOOR[2])
        if d <= R and x < DOOR[0]: pts.append(([str(h[0]), str(h[1]), str(h[2]), str(h[3])], d))
    return pts


def run(name, pats, pts):
    pf = os.path.join(D, 'out', 'pats260-%s.txt' % name)
    open(pf, 'w').write('\n'.join(pats) + '\n')
    env = dict(os.environ, BK_PATS=pf)
    t0 = time.time()
    pr = subprocess.Popen([os.path.join(D, 'bkpc.exe'), os.path.join(D, 'rooms', '0x71.bkp'), 'pcancel2'], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, env=env, text=True, creationflags=0x08000000)
    lines = []
    import threading
    def rd():
        for l in pr.stdout:
            if l.startswith('S '): lines.append(l.rstrip('\n'))
    th = threading.Thread(target=rd); th.start()
    for i in range(0, len(pts), 5000):
        pr.stdin.write('\n'.join(' '.join(p) for p, d in pts[i:i + 5000]) + '\nFLUSH\n'); pr.stdin.flush()
    pr.stdin.close(); th.join(); err = pr.stderr.read(); pr.wait()
    if pr.returncode: print('bkpc failed', pr.returncode, err[-2000:], flush=True); sys.exit(1)
    of = os.path.join(D, 'out', 'pc260-%s.txt' % name)
    open(of, 'w').write('\n'.join(lines) + '\n')
    print('%s: %d patterns x 25 A holds, %d spots in, %d hold/clip, %.1f min -> %s' % (name, len(pats), len(pts), len(lines), (time.time() - t0) / 60, of), flush=True)
    return lines


def parse(l):
    a = l.split()
    r = dict(x=float(a[1]), y=float(a[2]), z=float(a[3]), held=int(a[6]), clips=int(a[7]), fam={})
    i = a.index('|') + 1
    while i < len(a) and a[i] != '|':
        r['fam'][a[i]] = dict(held=int(a[i + 1]), clips=int(a[i + 2]), runs=int(a[i + 3]), bestA=int(a[i + 4]), share=float(a[i + 5])); i += 6
    r['best'] = ' '.join(a[i + 1:]) if i < len(a) else ''
    r['d'] = math.hypot(r['x'] - DOOR[0], r['z'] - DOOR[2])
    return r


def summary(name, lines, outf):
    rs = [parse(l) for l in lines]
    outf.write('\n== %s: %d spots hold or clip\n' % (name, len(rs)))
    for f in ('none', 'one', 'alt', 'slip', 'fp45', 'other'):
        c = sorted([r for r in rs if f in r['fam'] and r['fam'][f]['clips'] > 0], key=lambda r: r['d'])
        if not any(f in r['fam'] for r in rs): continue
        bands = [sum(1 for r in c if r['d'] <= b) for b in (300, 455, 600, 950)]
        outf.write('  %-6s clip spots: %d  (within 300: %d, 455: %d, 600: %d, 950: %d)\n' % (f, len(c), *bands))
        for r in c[:12]:
            outf.write('      d %6.1f  (%.5f, %.2f, %.5f)  %s clips %d/%d best A %d share %.4f | best %s\n' % (
                r['d'], r['x'], r['y'], r['z'], f, r['fam'][f]['clips'], r['fam'][f]['runs'], r['fam'][f]['bestA'], r['fam'][f]['share'], r['best']))
    outf.flush()


def main():
    R = float(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].replace('.', '').isdigit() else 950.0
    pts = spots(R); print('%d flat hold spots on the 1250 floor within %.0f of the 260 door' % (len(pts), R), flush=True)
    with open(os.path.join(D, 'out', 'pc260-summary%s.txt' % ('-edge' if 'edge' in sys.argv else '-lagfree' if any(a.startswith('pats=') for a in sys.argv) else '')), 'w') as outf:
        outf.write('260 door GPU punch cancel, %d spots within %.0f, %s\n' % (len(pts), R, time.strftime('%Y-%m-%d %H:%M')))
        pf = [a[5:] for a in sys.argv if a.startswith('pats=')]
        if pf:      # lag patterns from the emulator-free lag model (bkuni\lag\lagfree.py search)
            ps = [l.strip() for l in open(pf[0]) if l.strip() and '3' in l.split()[-1]]
            runs = (('lagfree', lambda: ps or ['none nolag 1 ' + '2' * N]),)
        else: runs = (('edge', fams_edge),) if 'edge' in sys.argv else (('nowin', fams_nowin), ('win', fams_win))
        for name, fn in runs:
            ps = fn(); lines = run(name, ps, pts); summary(name, lines, outf)
    print(open(outf.name).read(), flush=True)
    print('PC260 DONE', flush=True)


if __name__ == '__main__':
    main()
