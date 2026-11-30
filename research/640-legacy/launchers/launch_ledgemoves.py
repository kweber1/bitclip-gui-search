import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); p = subprocess.Popen([sys.executable, os.path.join(H, 'ledgemoves_all.py')], cwd=H, creationflags=0x08000000 | 0x00000200); print('started pid', p.pid)
