# Claude 2026-11-25: stop the CPU scans of this variant, then the same scan on the GPU: every crack, every A length 1..10, every pause update. python c810gpuall.py [parts]
import subprocess, sys, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000; parts = int(sys.argv[1]) if len(sys.argv) > 1 else 24
r = subprocess.run([os.path.join(W, 'clipgpu.exe'), 'scan', 'mix.txt', 'free4.txt', 'gpu-verify-mix.txt', '0', '1', '2', '0', 'verify'], cwd=W, capture_output=True, text=True, creationflags=NW); print(r.stderr[-400:], flush=True)
if ' 0 DIFFERENT' not in r.stderr: print('GPU and CPU differ: not running'); sys.exit(1)
subprocess.run([sys.executable, 'killproc.py', 'python.exe', 'c810m4.py', 'clip810e.exe', 'scan'], cwd=H, creationflags=NW)
for p in range(parts):
    lg = os.path.join(W, 'gpulog-all-%d.txt' % p)
    subprocess.run([os.path.join(W, 'clipgpu.exe'), 'scan', 'cr400.txt', 'free4.txt', 'gpu-all-%d.txt' % p, str(p), str(parts), '2', '0', 'gpu'], cwd=W, creationflags=NW, stdout=subprocess.DEVNULL, stderr=open(lg, 'w'))
    print(p, open(lg).read().strip().split('\n')[-2:], flush=True)
print('ALL DONE')
