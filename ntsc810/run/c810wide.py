# Claude 2026-11-25: state 18, lag cancels, twirls + crouch turns with the camera anywhere within +-3 float steps (search), then every candidate
# is replayed with the EXACT camera (camfilter.js) and only real clips are kept.   python c810wide.py BMIN BMAX
import subprocess, sys, os, json
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; b0, b1 = sys.argv[1], sys.argv[2]; maxc = sys.argv[3] if len(sys.argv) > 3 else ''; tag = 'p18lagw' + b1 + ('c' + maxc if maxc else '')
env = dict(os.environ, LAGC='1', CAMPM='0', NOSTOP='1')
if maxc: env['MAXC'] = maxc
subprocess.run([sys.executable, 'c810s2.py', tag, 'starts18.txt', b0, b1, '3', '1'], cwd=H, creationflags=NW, env=env)
node = json.load(open(r'E:\banjo\bkuni\config.json')).get('node') or 'node'; n = 16
P = [subprocess.Popen([node, 'camfilter.js', 'hits2-%s.txt' % tag, 'camf-%s-%d.txt' % (tag, k), str(k), str(n)], cwd=W, creationflags=NW | 0x00004000, stdout=open(os.path.join(W, 'camflog-%s-%d.txt' % (tag, k)), 'w'), stderr=subprocess.STDOUT) for k in range(n)]
for p in P: p.wait()
with open(os.path.join(W, 'camf-%s.txt' % tag), 'w') as o:
    for k in range(n):
        f = os.path.join(W, 'camf-%s-%d.txt' % (tag, k))
        if os.path.exists(f): o.write(open(f).read())
good = [l for l in open(os.path.join(W, 'camf-%s.txt' % tag)) if l.startswith('CLIP')]
print(open(os.path.join(W, 'route2log-%s.txt' % tag)).read().strip().split('\n')[-1]); print('real-camera clips:', len(good)); print(''.join(good[:40]))
