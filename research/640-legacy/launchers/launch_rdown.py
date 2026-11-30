import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); lo = open(os.path.join(H, 'runner', 'out', 'rdown_all.log'), 'a')
p = subprocess.Popen([sys.executable, os.path.join(H, 'rdown_all.py')], cwd=H, stdout=lo, stderr=subprocess.STDOUT, creationflags=0x00000008 | 0x00000200); print('started pid', p.pid)
