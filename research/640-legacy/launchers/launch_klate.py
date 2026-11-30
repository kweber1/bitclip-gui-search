import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); lo = open(os.path.join(H, 'runner', 'out', 'klate.log'), 'a')
p = subprocess.Popen([sys.executable, os.path.join(H, 'klate.py')], cwd=H, stdout=lo, stderr=subprocess.STDOUT, creationflags=0x08000000 | 0x00000200); print('started pid', p.pid)
