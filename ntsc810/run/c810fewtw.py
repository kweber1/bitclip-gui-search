# Claude 2026-11-25: state 18, lag cancels: routes with at most T twirls (crouch turns and punch cancels do the rest). Search (camera +-3), then exact-camera filter.
#   python c810fewtw.py T BMIN BMAX
import subprocess, sys, os, json
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; T, b0, b1 = sys.argv[1:4]; tag = 'p18t%s' % T
subprocess.run([sys.executable, 'killproc.py', 'route810c.exe', 'search2'], cwd=H, creationflags=NW)
env = dict(os.environ, LAGC='1', CAMPM='0', NOSTOP='1', MAXT=T)
subprocess.run([sys.executable, 'c810s2.py', tag, 'starts18.txt', b0, b1, '3', '1'], cwd=H, creationflags=NW, env=env)
subprocess.run([sys.executable, 'c810camf.py', 'hits2-%s.txt' % tag, tag], cwd=H, creationflags=NW)
print(open(os.path.join(W, 'route2log-%s.txt' % tag)).read().strip().split('\n')[-3:])
good = [l for l in open(os.path.join(W, 'camf-%s.txt' % tag)) if l.startswith('CLIP')]; print('real-camera clips:', len(good)); print(''.join(sorted(good)[:60]))
