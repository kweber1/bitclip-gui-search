# Claude 2026-11-11: start tooie_every_second.py in the background (no window) and return at once.
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
subprocess.Popen([sys.executable, os.path.join(H, 'tooie_every_second.py')], cwd=H, stdout=open(os.path.join(H, 'runner', 'out', 'tooie-every-second.log'), 'a'), stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started second census runner')
