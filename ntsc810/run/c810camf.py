# Claude 2026-11-25: exact-camera filter of a candidate file on 16 node processes: python c810camf.py hits2-file TAG
import subprocess, sys, os, json
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; f, tag = sys.argv[1], sys.argv[2]; node = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'config.json'))).get('node') or 'node'; n = 14
P = [subprocess.Popen([node, 'camfilter.js', f, 'camf-%s-%d.txt' % (tag, k), str(k), str(n)], cwd=W, creationflags=NW | 0x00004000, stdout=open(os.path.join(W, 'camflog-%s-%d.txt' % (tag, k)), 'w'), stderr=subprocess.STDOUT) for k in range(n)]
for p in P: p.wait()
with open(os.path.join(W, 'camf-%s.txt' % tag), 'w') as o:
    for k in range(n):
        pf = os.path.join(W, 'camf-%s-%d.txt' % (tag, k))
        if os.path.exists(pf): o.write(open(pf).read())   # a part writes nothing when the search had no candidates
good = [l for l in open(os.path.join(W, 'camf-%s.txt' % tag)) if l.startswith('CLIP')]; tot = sum(1 for _ in open(os.path.join(W, 'camf-%s.txt' % tag)))
print('sequences', tot, 'real-camera clips', len(good)); print(''.join(good[:60]))
