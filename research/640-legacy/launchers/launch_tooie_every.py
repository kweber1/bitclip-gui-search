# Claude 2026-11-11: start tooie_every_run.py (exhaustive Tooie census) in the background (no window) and return at once.
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
log = open(os.path.join(H, 'runner', 'out', 'tooie-every.log'), 'a')
subprocess.Popen([sys.executable, os.path.join(H, 'tooie_every_run.py')] + sys.argv[1:], cwd=H, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started exhaustive tooie census', sys.argv[1:])
