# Claude 2026-11-12: start tooie_x360_run.py (Xbox 360 Tooie census) in the background (no window) and return at once.
#   python launch_tooie_x360.py <tag> asc|desc
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); os.makedirs(r'E:\banjo\research\bitclip-lab\tooie\tcol\out_x360', exist_ok=True)
log = open(os.path.join(H, 'runner', 'out', 'tooie-x360-%s.log' % (sys.argv[1] if len(sys.argv) > 1 else 'main')), 'a')
subprocess.Popen([sys.executable, os.path.join(H, 'tooie_x360_run.py')] + sys.argv[1:], cwd=H, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started Xbox 360 tooie census', sys.argv[1:])
