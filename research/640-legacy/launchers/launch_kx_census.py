# Claude 2026-11-12: start the Banjo-Kazooie Xbox 360 census (slopecensus-x360\xbox-run.js, node) in the background, no window.
#   python launch_kx_census.py [rooms...]
import subprocess, sys, os
D = r'E:\banjo\research\bitclip-lab\slopecensus-x360'; H = os.path.dirname(os.path.abspath(__file__))
log = open(os.path.join(H, 'runner', 'out', 'kx-census.log'), 'a')
p = subprocess.Popen(['node', os.path.join(D, 'xbox-run.js')] + sys.argv[1:], cwd=D, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200)
print('started Kazooie Xbox census pid', p.pid)
