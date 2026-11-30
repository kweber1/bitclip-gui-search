# Claude 2026-11-25: rerun the scan parts whose log has no 'done' line (they were stopped by mistake). python c810redo.py
import subprocess, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); n = 30; P = []
for k in range(n):
    lg = os.path.join(W, 'cslog-all2-%d.txt' % k)
    if os.path.exists(lg) and 'done' in open(lg).read(): continue
    P.append(subprocess.Popen([os.path.join(W, 'clip810b.exe'), 'scan', 'cr400.txt', 'free.txt', 'cs-all2-%d.txt' % k, str(k), str(n), '2'], creationflags=0x08000000 | 0x00008000, cwd=W, stdout=subprocess.DEVNULL, stderr=open(lg, 'w')))
print('started', len(P), flush=True)
for p in P: p.wait()
print('done', [p.returncode for p in P])
