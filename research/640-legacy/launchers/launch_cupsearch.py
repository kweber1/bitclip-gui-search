import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); a = sys.argv[1:]; lo = open(os.path.join(H, 'runner', 'out', 'cupsearch-%s.log' % a[0]), 'a')
p = subprocess.Popen([sys.executable, os.path.join(H, 'cupsearch.py')] + a, cwd=H, stdout=lo, stderr=subprocess.STDOUT, creationflags=0x08000000 | 0x00000200); print('started pid', p.pid)
