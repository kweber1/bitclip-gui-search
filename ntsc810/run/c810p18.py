# Claude 2026-11-25: state "18": for the punch ends nearest the clip stretch (work\c810\punch18.json), search routes to any clip spot. python c810p18.py NCAND BMAX
import subprocess, sys, os, json
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); P = json.load(open(os.path.join(W, 'punch18.json')))[:int(sys.argv[1])]; env = dict(os.environ, ROUTE_HB='24', OMP_NUM_THREADS='18')
for i, c in enumerate(P):
    lg = os.path.join(W, 'routelog-p18-%d.txt' % i)
    subprocess.run([os.path.join(W, 'route810b.exe'), 'search', 'clips-near.txt', str(c['xb']), str(c['zb']), str(c['yb']), '2', sys.argv[2], 'hits-p18-%d.txt' % i, 'L'], cwd=W, env=env, creationflags=0x08000000 | 0x00004000, stdout=subprocess.DEVNULL, stderr=open(lg, 'w'))
    print(i, c['name'], open(lg).read().strip().split('\n')[-1], flush=True)
