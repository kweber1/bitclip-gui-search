# Claude 2026-11-25: python c810route.py TAG clipsfile xbits zbits yawbits bmin bmax [hb] [threads] -> work\c810\hits-TAG.txt, routelog-TAG.txt
import subprocess, sys, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); tag, clips, xb, zb, yb, b0, b1 = sys.argv[1:8]; env = dict(os.environ, ROUTE_HB=sys.argv[8] if len(sys.argv) > 8 else '24')
if len(sys.argv) > 9: env['OMP_NUM_THREADS'] = sys.argv[9]
r = subprocess.run([os.path.join(W, os.environ.get('ROUTE_EXE','route810b.exe')), 'search', clips, xb, zb, yb, b0, b1, 'hits-%s.txt' % tag, 'L'], cwd=W, env=env, creationflags=0x08000000, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'routelog-%s.txt' % tag), 'w'))
print('exit', r.returncode)
