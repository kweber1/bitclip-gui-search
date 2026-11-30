# NTSC TEST PORT (Claude 2026-11-29) of simpipe.py: port76ntsc simulator + work\swim76v5ntsc (swim76 v5 built with -DSW_NTSC). Not validated against an NTSC emulator trace.
# Claude 2026-11-08: twirl/diag pipeline WITHOUT emulators. The stops (states-<v>.txt, meta-<v>.csv, same format as the BizHawk dumps
# bk_76_twirl_dump2.lua / bk_76_diagdump.lua) come from the JS simulator port76\tools\port76\stops76.js (bkmove + bkcam + rail camera,
# bit-identical to the emulator on every tunnel stop checked: no camera, zoom x1/x2, C-Left/C-Right, zoom+turn combos, R held, R tap,
# diagonal swim-down), run on 24 CPU cores; then the same GPU search as twirl_pipeline3.py / diagpipe2.py.
# python simpipe.py <spot dir (variants.txt)> <work dir> <options JSON> <start csv> [D]   (D = diagonal swim-down: every twirl x UL, UR)
import os, subprocess, time, shutil, sys, json
NODE = r'C:\Program Files\nodejs\node.exe'; H = os.path.dirname(os.path.abspath(__file__)); PORT = os.path.join(H, 'port76ntsc')
V, W, OPT, START = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]), sys.argv[4]; DIAG = len(sys.argv) > 5 and sys.argv[5] == 'D'
os.makedirs(V, exist_ok=True); os.makedirs(W, exist_ok=True)
X = r'E:\banjo\work\swim76v5ntsc'
for f in ('swim76.exe', 'room.bin'): shutil.copy(os.path.join(X, f), os.path.join(W, f))
tw = [l.split() for l in open(V + r'\variants.txt') if l.strip()]
jobs = []   # (name, d, F, opts, suffix)
for t in tw:
    if DIAG:
        for g, dv in (('UL', [-80, 80]), ('UR', [80, 80])): jobs.append((t[0] + t[1] + g, t[0], t[1], dict(OPT, dive=dv), g))
    else: jobs.append((t[0] + t[1], t[0], t[1], OPT, ''))
todo = [j for j in jobs if not os.path.exists(V + r'\meta-%s.csv' % j[0])]
NP = int(os.environ.get('SIM_PROCS', '24')); run = []; t0 = time.time()
def pump():
    global run
    run = [p for p in run if p.poll() is None]
    while todo and len(run) < NP:
        n, d, F, o, suf = todo.pop(0)
        run.append(subprocess.Popen([NODE, os.path.join(PORT, 'tools', 'port76', 'stops76.js'), START, os.path.join(PORT, 'live-inputs-153836.csv'), d, F, V, json.dumps(o), suf],
                                    stdout=subprocess.DEVNULL, stderr=open(os.path.join(V, 'sim-err-%s.txt' % n), 'w')))
pump()
CREEPS = [('0', '-80'), ('80', '-80'), ('-80', '-80'), ('-80', '0'), ('80', '0')][:int(os.environ.get('SPOT_CREEPS', '5'))]
for name, *_ in jobs:
    meta = V + r'\meta-%s.csv' % name
    while not os.path.exists(meta):
        pump()
        if not run and not todo and not os.path.exists(meta): print('sim failed for', name, flush=True); break
        time.sleep(0.5)
    if not os.path.exists(meta): continue
    pump()
    rows = [l.strip().split(',') for l in open(meta)][1:]; S = [l.split() for l in open(V + r'\states-%s.txt' % name) if l.strip()]
    L = []; K = []
    for m, s in zip(rows, S):
        if m[6] == '2D' and float(m[3]) < -300 and float(m[4]) < -1300 and abs(float(m[2])) < 1000: L.append(s[:16] + [str(1 - int(s[16]))]); K.append(m[1])
    d = os.path.join(W, name); os.makedirs(d, exist_ok=True)
    if not L: print('%s: no charging stops' % name, flush=True); continue
    if os.path.exists(os.path.join(d, 'done.txt')): continue
    open(os.path.join(d, 'states.txt'), 'w').write(''.join(' '.join(s) + '\n' for s in L))
    open(os.path.join(d, 'keep.txt'), 'w').write(''.join('%d %s\n' % (i, r) for i, r in enumerate(K)))
    open(os.path.join(d, 'sticks.txt'), 'w').write('0 80\n80 80\n')
    with open(os.path.join(d, 'arr.txt'), 'w') as f:
        for n in range(len(L)):
            for w in range(1301): f.write('%d %d 0 0\n' % (n, w))
    t = time.time()
    subprocess.run([os.path.join(W, 'swim76.exe'), os.path.join(W, 'room.bin'), 'arr.txt', 'sticks.txt', 'res-c%d.txt', 'prog-c%d.txt', '0', '0', '20'],
                   cwd=d, env=dict(os.environ, SW_MAXS='360', SW_FULL='states.txt', SW_CH='131072', SW_BLK='4', SW_PRE='1',
                                   SW_CREEPS=';'.join('%s,%s' % c for c in CREEPS), SW_VMIN='3000', SW_VMAX='5300', SW_WMIN='204'))
    hits = sum(sum(1 for _ in open(os.path.join(d, 'res-c%d.txt.hits' % i))) for i in range(len(CREEPS)))
    open(os.path.join(d, 'done.txt'), 'w').write('%d stops, %d launches, %.0f s\n' % (len(L), hits, time.time() - t))
    print('%s: %d stops, %d launches (%.0f s)' % (name, len(L), hits, time.time() - t), flush=True)
for p in run: p.wait()
print('ALL DONE (%.0f s)' % (time.time() - t0), flush=True)
