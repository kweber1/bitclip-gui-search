# Claude 2026-11-10: start trotdoor.py in the background (no window) and return at once. python launch_trotdoor.py <tag> ['<env json>']
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); tag = sys.argv[1]
log = open(os.path.join(H, 'runner', 'out', 'trotdoor-%s.log' % tag), 'w')
subprocess.Popen([sys.executable, os.path.join(H, 'trotdoor.py')] + sys.argv[1:], cwd=H, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                 creationflags=0x08000000 | 0x00000200)
print('started trotdoor', tag)
