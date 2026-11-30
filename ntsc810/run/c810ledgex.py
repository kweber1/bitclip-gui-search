# Claude 2026-11-27: ledge start with 1-2 lag punch cancels BEFORE the long barge (work\c810\ledgepre-out.txt): exact-engine replay of every opening on 16 node
# processes -> startsLedgecam.txt, then the exact-camera finish search.   python c810ledgex.py BMIN BMAX
import os, subprocess, sys, glob
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000
os.environ['C810TAG'] = 'ledgestarts'
subprocess.run([sys.executable, 'c810.py', 'node', '16', 'ledgestarts.js'], cwd=H, creationflags=NW)
n = d = 0
with open(os.path.join(W, 'startsLedgecam.txt'), 'w') as o:
    for f in sorted(glob.glob(os.path.join(W, 'ledgestarts-*.txt'))):
        for l in open(f):
            a = l.split()
            if len(a) < 13: continue
            n += 1; d += a[12] != 'same'; o.write(' '.join(a[:12]) + '\n')
print('starts', n, '| exact engine differs from the fast sim', d, flush=True)
os.environ['C810_CAMSET'] = '187.775985'
subprocess.run([sys.executable, 'c810startx.py', 'ledge', 'startsLedgecam.txt', '424.828125 149.620895 11.492950 235', sys.argv[1], sys.argv[2]], cwd=H, creationflags=NW)
