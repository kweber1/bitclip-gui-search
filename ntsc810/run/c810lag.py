# Claude 2026-11-25: state 18, EVERY punch cancel in lag (3-frame claw, 3.48 units): twirls + cancels after the punch, for every punch end in starts18.txt.
#   python c810lag.py BMAX     (BMAX = most moves after the punch)
import subprocess, sys, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000; BMAX = sys.argv[1]
subprocess.run([sys.executable, 'c810.py', 'build', 'route810b.c'], cwd=H, creationflags=NW)
seen = {}; 
for l in open(os.path.join(W, 'starts18.txt')):
    a = l.split(); k = (a[0], a[1], a[2])
    if k not in seen or int(a[3]) < seen[k][0]: seen[k] = (int(a[3]), float(a[4]), a[5])
S = open(os.path.join(W, 'lag-summary-%s.txt' % BMAX), 'w'); env = dict(os.environ, ROUTE_HB='24', OMP_NUM_THREADS='18', LAGC='1')
for i, (k, (pc, d, name)) in enumerate(sorted(seen.items(), key=lambda kv: (kv[1][0], kv[1][1]))):
    lg = os.path.join(W, 'routelog-lag-%d.txt' % i); hits = 'hits-lag-%d.txt' % i
    subprocess.run([os.path.join(W, 'route810b.exe'), 'search', 'clips-near.txt', k[0], k[1], k[2], '1', BMAX, hits, 'L'], cwd=W, env=env, creationflags=NW | 0x00004000, stdout=subprocess.DEVNULL, stderr=open(lg, 'w'))
    last = open(lg).read().strip().split('\n')[-1]; nh = sum(1 for _ in open(os.path.join(W, hits))) if os.path.exists(os.path.join(W, hits)) else 0
    best = min((int(x.split()[1]) for x in open(os.path.join(W, hits))), default=None) if nh else None
    S.write('%d\t%s\tturns before punch %d\tpunch end %s %s facing %s\tdist %.2f\tbest after punch %s\ttotal %s\t%s\n' % (i, name, pc, k[0], k[1], k[2], d, best, (pc + 1 + best) if best else None, last)); S.flush()
S.write('DONE\n'); S.close()
