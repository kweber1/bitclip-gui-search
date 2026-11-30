# Claude 2026-11-27: start already at the door (-63.055725, 671.684387, 280.776), no full punch; exact camera search: python c810d63x.py BMIN BMAX [MAXT]
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; b0, b1 = sys.argv[1], sys.argv[2]; T = sys.argv[3] if len(sys.argv) > 3 else ''
tag = 'd63x' + ('t' + T if T else '') + '-b' + b1; env = dict(os.environ, LAGC='1', NOSTOP='1', OMP_NUM_THREADS='18', C810_START='-63.055725 671.684387 280.776', C810_NOFP='1')
if T: env['MAXT'] = T
if not os.path.exists(os.path.join(W, 'route810d.exe')) or os.path.getmtime(os.path.join(W, 'route810d.exe')) < os.path.getmtime(os.path.join(W, 'route810d.c')):
    subprocess.run([sys.executable, 'c810.py', 'build', 'route810d.c'], cwd=H, creationflags=NW); print(open(os.path.join(W, 'build-route810d.c.log')).read()[-600:])
r = subprocess.run([os.path.join(W, 'route810d.exe'), 'camtest', 'camcases.txt'], cwd=W, capture_output=True, text=True, creationflags=NW); print(r.stdout.strip())
subprocess.run([os.path.join(W, 'route810d.exe'), 'search2', 'clips-near.txt', 'startsD63cam.txt', b0, b1, 'hits2-%s.txt' % tag, '0', '1'], cwd=W, env=env, creationflags=NW | 0x4000, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'route2log-%s.txt' % tag), 'w'))
print(open(os.path.join(W, 'route2log-%s.txt' % tag)).read().strip(), flush=True)
subprocess.run([sys.executable, 'c810camf.py', 'hits2-%s.txt' % tag, tag], cwd=H, creationflags=NW, env=env, stdout=subprocess.DEVNULL)
L = [l for l in open(os.path.join(W, 'camf-%s.txt' % tag)).read().split('\n') if l.strip()]; good = sorted(l for l in L if l.startswith('CLIP'))
print('search hits (different sequences)', len(L), '| confirmed by the full route sim', len(good)); print('\n'.join(good[:60])); print('DONE')
