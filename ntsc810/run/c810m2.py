# Claude 2026-11-25: scan every crack for the "final cancel on normal frames" variant (first N updates 2 frames, A held): python c810m2.py N
import subprocess, sys, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); H = os.path.dirname(os.path.abspath(__file__)); n = int(sys.argv[1]); NW = 0x08000000
subprocess.run([sys.executable, 'c810.py', 'build', 'clip810c.c'], cwd=H, creationflags=NW)
env = dict(os.environ, MODE2='1')
P = [subprocess.Popen([os.path.join(W, 'clip810c.exe'), 'scan', 'cr400.txt', 'free2.txt', 'm2-all-%d.txt' % k, str(k), str(n), '2'], creationflags=NW | 0x00004000, cwd=W, env=env, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'm2log-%d.txt' % k), 'w')) for k in range(n)]
for p in P: p.wait()
print('done', [p.returncode for p in P])
