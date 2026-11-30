# Claude 2026-11-29: NTSC water-switch-skip test search. Stops from port76ntsc (24 node processes), then the batched GPU stage + ranking.
# python ntsc76run.py <name> <start csv> <options JSON> [build]     (build = compile work\swim76v6ntsc first)
import os, sys, subprocess, time, json
H = os.path.dirname(os.path.abspath(__file__)); NODE = r'C:\Program Files\nodejs\node.exe'; NW = 0x08000000
name, start, opt = sys.argv[1], sys.argv[2], sys.argv[3]
if len(sys.argv) > 4 and sys.argv[4] == 'build':
    subprocess.run(['cmd', '/c', r'E:\banjo\work\swim76v6ntsc\build.cmd'], creationflags=NW); print(open(r'E:\banjo\work\swim76v6ntsc\build.log').read()[-80:], flush=True)
O = os.path.join(r'E:\banjo\research\cupstrat', name); os.makedirs(O, exist_ok=True)
V = [('N', 0)] + [(d, f) for f in range(1, 202, 2) for d in ('L', 'R')]
todo = [v for v in V if not os.path.exists(os.path.join(O, 'meta-%s%d.csv' % v))]; run = []; t0 = time.time()
while todo or run:
    run = [p for p in run if p.poll() is None]
    while todo and len(run) < 24:
        d, f = todo.pop(0)
        run.append(subprocess.Popen([NODE, os.path.join(H, 'port76ntsc', 'tools', 'port76', 'stops76.js'), start, os.path.join(H, 'port76ntsc', 'live-inputs-153836.csv'), d, str(f), O, opt], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=NW))
    time.sleep(0.3)
print('stops: %d variants, %.0f s' % (len([f for f in os.listdir(O) if f.startswith('meta-')]), time.time() - t0), flush=True)
import cupgpu6_ntsc
cupgpu6_ntsc.gpu_stage(O, name, lambda s: print(s, flush=True), fast=False)
for mp in ('1', '2', '3'):
    f = os.path.join(r'E:\banjo\work', name, 'rank-mp%s.txt' % mp)
    if os.path.exists(f): L = open(f).read().split('\n'); print('rank-mp%s: %s' % (mp, L[-2] if len(L) > 1 else ''), '|', sum(1 for l in L if l[:1] in '23456789' and '/30 rel' in l), 'with release 2+', flush=True); print('\n'.join(L[:6]), flush=True)
print('NTSC76 DONE', flush=True)
