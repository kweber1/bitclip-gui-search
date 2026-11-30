# Claude 2026-11-25: python c810s2.py TAG starts bmin bmax camw ct [threads] -> route810c.exe search2 (twirls + crouch turns + cancels)
import subprocess, sys, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); tag, starts, b0, b1, camw, ct = sys.argv[1:7]; env = dict(os.environ, OMP_NUM_THREADS=sys.argv[7] if len(sys.argv) > 7 else '18')
if not os.path.exists(os.path.join(W, 'route810c.exe')) or os.path.getmtime(os.path.join(W, 'route810c.exe')) < os.path.getmtime(os.path.join(W, 'route810c.c')):
    subprocess.run([sys.executable, 'c810.py', 'build', 'route810c.c'], cwd=os.path.dirname(os.path.abspath(__file__)), creationflags=0x08000000)
r = subprocess.run([os.path.join(W, 'route810c.exe'), 'search2', 'clips-near.txt', starts, b0, b1, 'hits2-%s.txt' % tag, camw, ct], cwd=W, env=env, creationflags=0x08000000 | 0x00004000, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'route2log-%s.txt' % tag), 'w'))
print('exit', r.returncode)
