# Claude 2026-11-12: start allspots_gpu_switch.py detached (no window) and return at once.
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
subprocess.Popen([sys.executable, os.path.join(H, 'allspots_gpu_switch.py')], cwd=H, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('allspots GPU switch watcher started')
