# Claude 2026-11-27: ledge openings with A-HELD punch cancels (work\c810\ledgepreh-out.txt) -> exact replay on 16 node processes -> finish search. python c810prehx.py BMIN BMAX
import os, subprocess, sys, glob
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000
os.environ['C810TAG'] = 'preh'
subprocess.run([sys.executable, 'c810.py', 'node', '16', 'ledgestarts3.js', 'ledgepreh-out.txt', 'startsPreh'], cwd=H, creationflags=NW)
n = d = 0
with open(os.path.join(W, 'startsPrehcam.txt'), 'w') as o:
    for f in sorted(glob.glob(os.path.join(W, 'startsPreh-*.txt'))):
        for l in open(f):
            a = l.split()
            if len(a) < 13: continue
            n += 1; d += a[12] != 'same'; o.write(' '.join(a[:12]) + '\n')
print('starts', n, '| exact engine differs from the fast sim', d, flush=True)
os.environ['C810_CAMSET'] = '187.775985'
subprocess.run([sys.executable, 'c810startx.py', 'preh', 'startsPrehcam.txt', '424.828125 149.620895 11.492950 235', sys.argv[1], sys.argv[2]], cwd=H, creationflags=NW)
