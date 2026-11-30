import subprocess, sys, os, time
H = os.path.dirname(os.path.abspath(__file__))
while not os.path.exists(os.path.join(H, 'runner', 'out', 'bg-c810t0.done')): time.sleep(15)
for T, b1 in (('1', '14'), ('2', '13')):
    r = subprocess.run([sys.executable, 'c810fewtw.py', T, '6', b1], cwd=H, capture_output=True, text=True, creationflags=0x08000000); print('=== at most', T, 'twirls'); print(r.stdout[-6000:], flush=True)
