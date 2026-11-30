# Claude 2026-11-25: "B in lag, then A + Start, Banjo already in the air": normal frames start at update 2 or 3 (kk 26..75). Free-flight rows, then the scan.
import subprocess, sys, os, json, glob
import time
while not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'runner', 'out', 'bg-c810m3.done')): time.sleep(20)
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000 | 0x00004000; n = 16
node = json.load(open(r'E:\banjo\bkuni\config.json')).get('node') or 'node'; env = dict(os.environ, MODE3='1', KK0='26', KK1='75')
P = [subprocess.Popen([node, 'export3.js', str(k), str(n)], creationflags=NW, cwd=W, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for k in range(n)]
for p in P: p.wait()
with open(os.path.join(W, 'free3b.txt'), 'w') as o:
    for f in glob.glob(os.path.join(W, 'free3b-*.txt')): o.write(open(f).read())
subprocess.run([sys.executable, 'c810.py', 'build', 'clip810d.c'], cwd=H, creationflags=0x08000000)
P = [subprocess.Popen([os.path.join(W, 'clip810d.exe'), 'scan', 'cr400.txt', 'free3b.txt', 'm3b-all-%d.txt' % k, str(k), str(n), '2'], creationflags=NW, cwd=W, env=env, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'm3blog-%d.txt' % k), 'w')) for k in range(n)]
for p in P: p.wait()
print('done', [p.returncode for p in P])
