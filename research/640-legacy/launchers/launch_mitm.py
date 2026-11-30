# Claude 2026-11-17: start N background node workers of mitm.js (450 double-floor exact-stop finisher), each over its own z range.
import subprocess, os, shutil, sys
D = r'E:\banjo\work\dbl450'
N = int(sys.argv[1]); Z0 = int(sys.argv[2]); PER = int(sys.argv[3]); TAG = sys.argv[4] if len(sys.argv) > 4 else 'm'
node = shutil.which('node') or r'C:\Program Files\nodejs\node.exe'
os.makedirs(os.path.join(D, 'mout'), exist_ok=True)
for i in range(N):
    a = Z0 + i * PER; b = a + PER
    log = open(os.path.join(D, 'mout', '%s%02d.err' % (TAG, i)), 'w')
    subprocess.Popen([node, 'mitm.js', str(a), str(b), os.path.join(D, 'mout', '%s%02d.txt' % (TAG, i))], cwd=D, stdout=log, stderr=log,
                     creationflags=0x08000000 | 0x00000200 | 0x00004000)
print('started', N, 'workers z', Z0, '..', Z0 + N * PER)
