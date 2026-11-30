# Claude 2026-11-25: new start (81.467071, 620.984802, facing 321.623992): turn + all-lag full punch (starts81.txt), lag cancels,
# twirls + crouch turns; search each total, exact-camera filter, stop at the first total with a real clip.   python c810s81.py BMIN BMAX [MAXT]
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; b0, b1 = int(sys.argv[1]), int(sys.argv[2]); T = sys.argv[3] if len(sys.argv) > 3 else ''
tag = 's81' + ('t' + T if T else ''); env = dict(os.environ, LAGC='1', CAMPM='0', NOSTOP='1', C810_START='81.467071 620.984802 321.623992')
if T: env['MAXT'] = T
for b in range(b0, b1 + 1):
    subprocess.run([sys.executable, 'c810s2.py', tag, 'starts81.txt', str(b), str(b), '3', '1'], cwd=H, creationflags=NW, env=env)
    subprocess.run([sys.executable, 'c810camf.py', 'hits2-%s.txt' % tag, tag], cwd=H, creationflags=NW, env=env, stdout=subprocess.DEVNULL)
    for f in ('hits2-%s.txt' % tag, 'camf-%s.txt' % tag, 'route2log-%s.txt' % tag):
        try: open(os.path.join(W, f.replace('.txt', '-b%d.txt' % b)), 'w').write(open(os.path.join(W, f)).read())
        except Exception as e: print(e)
    L = open(os.path.join(W, 'camf-%s.txt' % tag)).read().split('\n'); good = sorted(l for l in L if l.startswith('CLIP'))
    print('=== total', b, 'max twirls', T or 'any', '| candidates', len(L) - 1, '| real-camera clips', len(good)); print(open(os.path.join(W, 'route2log-%s.txt' % tag)).read().strip().split('\n')[-1]); print('\n'.join(good[:40]), flush=True)
    if good: break
print('DONE')
