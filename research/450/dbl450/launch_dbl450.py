# Claude 2026-11-17: start N background node workers for the 450 double-floor feasibility search (no console windows, below-normal priority)
import subprocess, os, shutil, sys
D = r'E:\banjo\work\dbl450'
N = int(sys.argv[1]) if len(sys.argv) > 1 else 24
MINS = sys.argv[2] if len(sys.argv) > 2 else '40'
node = shutil.which('node') or r'C:\Program Files\nodejs\node.exe'
os.makedirs(os.path.join(D, 'out'), exist_ok=True)
for i in range(N):
    log = open(os.path.join(D, 'out', 'w%02d.err' % i), 'w')
    p = subprocess.Popen([node, 'dsearch.js', str(1000 + i), MINS, os.path.join(D, 'out', 'w%02d.txt' % i)], cwd=D, stdout=log, stderr=log,
                         creationflags=0x08000000 | 0x00000200 | 0x00004000)
    print('worker', i, 'pid', p.pid)
print('node', node, 'workers', N, 'minutes', MINS)
