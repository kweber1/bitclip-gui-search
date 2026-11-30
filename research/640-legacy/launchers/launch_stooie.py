# Claude 2026-11-11: start stooie_run.py in the background (no window) and return at once.
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
log = open(os.path.join(H, 'runner', 'out', 'stooie-%s.log' % sys.argv[1]), 'w')
subprocess.Popen([sys.executable, os.path.join(H, 'stooie_run.py')] + sys.argv[1:], cwd=H, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started stooie', sys.argv[1:])
