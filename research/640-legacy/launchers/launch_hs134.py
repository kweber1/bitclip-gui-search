import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); lo = open(os.path.join(H, 'runner', 'out', 'hs134.log'), 'a')
p = subprocess.Popen([sys.executable, os.path.join(H, 'hscore_c.py')], cwd=H, stdout=lo, stderr=subprocess.STDOUT, creationflags=0x08000000 | 0x00000200,
                     env=dict(os.environ, CANDS=os.path.join(H, 'hs134-cands.txt'), SPOTS='134', OUTS='134')); print('started pid', p.pid)
