import subprocess, sys, os, time
H = os.path.dirname(os.path.abspath(__file__))
while not os.path.exists(os.path.join(H, 'runner', 'out', 'bg-c810fewchain.done')): time.sleep(15)
for T, b0, b1 in (('3', '6', '13'), ('3', '14', '14'), ('2', '14', '14'), ('3', '15', '15')):
    r = subprocess.run([sys.executable, 'c810fewtw.py', T, b0, b1], cwd=H, capture_output=True, text=True, creationflags=0x08000000)
    W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan'))
    for f in ('hits2-p18t%s.txt' % T, 'camf-p18t%s.txt' % T, 'route2log-p18t%s.txt' % T):
        try: open(os.path.join(W, f.replace('.txt', '-b%s.txt' % b1)), 'w').write(open(os.path.join(W, f)).read())
        except Exception as e: pass
    print('=== at most', T, 'twirls, total', b0, 'to', b1); print(r.stdout[-6000:], flush=True)
