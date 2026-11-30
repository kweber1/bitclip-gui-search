# Claude 2026-11-11: start restart_after_level.py 0xD0 in the background (no window) and return at once.
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
subprocess.Popen([sys.executable, os.path.join(H, 'restart_after_level.py'), '0xD0'], cwd=H, stdout=open(os.path.join(H, 'runner', 'out', 'restart-after-level.log'), 'a'), stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started restart_after_level 0xD0')
