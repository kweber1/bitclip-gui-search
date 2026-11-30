# Claude 2026-11-06: start nolagsettle7.py detached (the runner stays free for short jobs). Log runner\out\nolagsettle7.log
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__))
lo = open(os.path.join(H, 'runner', 'out', 'nolagsettle7.log'), 'a')
p = subprocess.Popen([sys.executable, os.path.join(H, 'nolagsettle7.py')], cwd=H, stdout=lo, stderr=subprocess.STDOUT,
                     creationflags=0x00000008 | 0x00000200)   # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
print('started pid', p.pid)
