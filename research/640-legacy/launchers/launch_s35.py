# Claude 2026-11-10: start s35_run.py in the background (no window) and return at once. python launch_s35.py <args for s35_run.py>
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
log = open(os.path.join(H, 'runner', 'out', 's35-%s.log' % sys.argv[1]), 'w')
subprocess.Popen([sys.executable, os.path.join(H, 's35_run.py')] + sys.argv[1:], cwd=H, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started s35', sys.argv[1:])
