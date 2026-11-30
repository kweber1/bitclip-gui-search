# Claude 2026-11-30: the whole NTSC water-switch-skip search for one start spot (PAL lip coordinates, user's request): all 34 camera sets of ws450sim.py,
# every twirl (N0 + L/R 1..201 odd), straight (S) or diagonal UL/UR (D) swim-down, both timers. Stops: port76ntsc simulator (NOT matched to the NTSC game:
# the stops are only reachable by teleport until the route is fixed); search + ranking: cupgpu6_ntsc (confirmed on the NTSC emulator from a stop state).
# python ntsc76all.py <134|143>     resumable; log runner\out\ntsc76all-<spot>.log
import os, sys, subprocess, time, json
H = os.path.dirname(os.path.abspath(__file__)); NODE = r'C:\Program Files\nodejs\node.exe'; NW = 0x08000000; W = r'E:\banjo\work'; spot = sys.argv[1]
START = os.path.join(H, 'port76ntsc', 'start', 's%s.csv' % spot)
K = {'C Right': 'Cr', 'C Left': 'Cl', 'C Down': 'Cd', 'R': 'R'}
def zk(z, key): return dict(zoom=z, camkey=K[key])
def combo(z, key, n): return dict(zoom=z, camkey='Cd', settle2=0, zoom2=n, camkey2=K[key], settle3=340)
SETS = [('nl','S',{}), ('cr1','S',zk(1,'C Right')), ('cl1','S',zk(1,'C Left')), ('dcl1','D',zk(1,'C Left')), ('z1','S',zk(1,'C Down')), ('z2','S',zk(2,'C Down')),
        ('dcr1','D',zk(1,'C Right')), ('zdz2cr2','D',combo(2,'C Right',2)), ('dcl2','D',zk(2,'C Left')), ('dcr2','D',zk(2,'C Right')),
        ('z1cl1','S',combo(1,'C Left',1)), ('z1cr1','S',combo(1,'C Right',1)), ('z2cl1','S',combo(2,'C Left',1)), ('z2cr1','S',combo(2,'C Right',1)),
        ('zdz1cl2','D',combo(1,'C Left',2)), ('zdz1cr2','D',combo(1,'C Right',2)), ('zdz2cl2','D',combo(2,'C Left',2)),
        ('rd','S',dict(rdown=1)), ('d0','D',{}), ('dz1','D',zk(1,'C Down')), ('dz2','D',zk(2,'C Down')), ('drd','D',dict(rdown=1)), ('rt','S',zk(1,'R')),
        ('cl2','S',zk(2,'C Left')), ('cr2','S',zk(2,'C Right')), ('z1cl2','S',combo(1,'C Left',2)), ('z1cr2','S',combo(1,'C Right',2)), ('z2cl2','S',combo(2,'C Left',2)), ('z2cr2','S',combo(2,'C Right',2)),
        ('zdz1cl1','D',combo(1,'C Left',1)), ('zdz1cr1','D',combo(1,'C Right',1)), ('zdz2cl1','D',combo(2,'C Left',1)), ('zdz2cr1','D',combo(2,'C Right',1)), ('drt','D',zk(1,'R'))]
TW = [('N', 0)] + [(d, f) for f in range(1, 202, 2) for d in ('L', 'R')]
LOG = open(os.path.join(H, 'runner', 'out', 'ntsc76all-%s.log' % spot), 'a')
def log(s): LOG.write(s + '\n'); LOG.flush(); print(s, flush=True)
import cupgpu6_ntsc
log('start %s spot %s' % (time.strftime('%Y-%m-%d %H:%M'), spot))
for name, kind, opt in SETS:
    TAG = os.environ.get('NTSC_TAG', 'u')   # 'u' = no slide-VY ceiling (user 2026-11-30); '' = the first runs with the PAL ceiling 5300
    full = 'ntsc%s%s-%s' % (spot, TAG, name); O = os.path.join(r'E:\banjo\research\cupstrat', 'ntsc%s-%s' % (spot, name))
    if os.path.exists(os.path.join(W, full, 'rank-mp3.txt')):
        zs = [full] + ([full + '-flip'] if os.path.isdir(os.path.join(W, 'exits', full + '-flip')) else []); line = '%s: already searched, re-ranked with the exit cap' % full
        for mp in ('1', '2', '3'):
            r = subprocess.run([sys.executable, os.path.join(H, 'fresh5_ntsc.py')] + zs, capture_output=True, text=True, env=dict(os.environ, MP=mp), creationflags=NW); open(os.path.join(W, full, 'rank-mp%s.txt' % mp), 'w').write(r.stdout + r.stderr)
            L = [l for l in r.stdout.split('\n') if '/30 rel' in l]
            if mp != '1': line += ' | push %s+: %d setups' % (mp, len(L))
            if mp == '3' and L: line += ', best: ' + L[0][:150]
        log(line); continue
    os.makedirs(O, exist_ok=True); t0 = time.time()
    jobs = [(d, f, dict(opt, dive=dv), g) for d, f in TW for g, dv in (('UL', [-80, 80]), ('UR', [80, 80]))] if kind == 'D' else [(d, f, opt, '') for d, f in TW]
    todo = [j for j in jobs if not os.path.exists(os.path.join(O, 'meta-%s%d%s.csv' % (j[0], j[1], j[3])))]; run = []
    while todo or run:
        run = [p for p in run if p.poll() is None]
        while todo and len(run) < 24:
            d, f, o, g = todo.pop(0)
            run.append(subprocess.Popen([NODE, os.path.join(H, 'port76ntsc', 'tools', 'port76', 'stops76.js'), START, os.path.join(H, 'port76ntsc', 'live-inputs-153836.csv'), d, str(f), O, json.dumps(o), g], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=NW))
        time.sleep(0.3)
    nst = len([x for x in os.listdir(O) if x.startswith('meta-')]); t1 = time.time()
    FAST = os.environ.get('NTSC_FAST', '1') == '1'   # fast: slide VY 4300..5300 only (every NTSC launch in the first sets slid at 4383+) and every 2nd push wait, then both neighbours of each launch
    if FAST: os.environ.setdefault('SW_VMIN', '4300'); os.environ.setdefault('SW_VMAX', os.environ.get('NTSC_CAP', '99999'))   # slide VY ceiling = the exit cap (the slide is always slower than the exit); os.environ.setdefault('SW_WSTEP', '2')
    try: cupgpu6_ntsc.gpu_stage(O, full, log, fast=FAST)
    except Exception as e: log('%s: GPU stage error %r' % (full, e)); continue
    line = '%s: %d stop files (%.0f s), GPU+rank %.0f s' % (full, nst, t1 - t0, time.time() - t1)
    for mp in ('2', '3'):
        f = os.path.join(W, full, 'rank-mp%s.txt' % mp)
        if os.path.exists(f):
            L = [l for l in open(f).read().split('\n') if '/30 rel' in l]; line += ' | push %s+: %d setups' % (mp, len(L))
            if mp == '3' and L: line += ', best: ' + L[0][:150]
    log(line)
log('ALL DONE %s' % time.strftime('%Y-%m-%d %H:%M'))
