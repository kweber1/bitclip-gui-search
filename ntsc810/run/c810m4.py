# Claude 2026-11-25: "all lag, one normal frame, A let go after K updates": free-flight rows (16 node), then (1) every crack with the pause 0-2 updates after
# letting go of A, (2) every (K, pause) pair on the cracks within 60 units of the known stretch.   python c810m4.py
import subprocess, sys, os, json, glob
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000 | 0x00004000; n = 16
node = json.load(open(r'E:\banjo\bkuni\config.json')).get('node') or 'node'
if not os.path.exists(os.path.join(W, 'free4.txt')):
    P = [subprocess.Popen([node, 'export4.js', str(k), str(n)], creationflags=NW, cwd=W, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for k in range(n)]
    for p in P: p.wait()
    with open(os.path.join(W, 'free4.txt'), 'w') as o:
        for f in glob.glob(os.path.join(W, 'free4-*.txt')): o.write(open(f).read())
subprocess.run([sys.executable, 'c810.py', 'build', 'clip810e.c'], cwd=H, creationflags=0x08000000)
with open(os.path.join(W, 'near60.txt'), 'w') as o:
    for l in open(os.path.join(W, 'cr400.txt')):
        a = l.split(); x, z = float(a[2]), float(a[3])
        if (x + 45) ** 2 + (z - 658) ** 2 < 3600 and z < 716: o.write(l)
for tag, cracks, env in (('m4near', 'near60.txt', dict(os.environ)), ('m4coupled', 'cr400.txt', dict(os.environ, COUPLED='1'))):
    P = [subprocess.Popen([os.path.join(W, 'clip810e.exe'), 'scan', cracks, 'free4.txt', '%s-%d.txt' % (tag, k), str(k), str(n), '2'], creationflags=NW, cwd=W, env=env, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, '%slog-%d.txt' % (tag, k)), 'w')) for k in range(n)]
    for p in P: p.wait()
    print(tag, 'done', [p.returncode for p in P], flush=True)
