# Claude 2026-11-25: merge work\c810\cr-400-*.txt (unique x/z bits) -> cr400.txt
import glob, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); seen = set(); n = 0
with open(os.path.join(W, 'cr400.txt'), 'w') as o:
    for f in sorted(glob.glob(os.path.join(W, 'cr-400-*.txt'))):
        for l in open(f):
            a = l.split(' ', 2); k = (a[0], a[1])
            if k in seen: continue
            seen.add(k); o.write(l); n += 1
print('unique cracks', n)
