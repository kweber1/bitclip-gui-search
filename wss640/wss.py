# wss.py -- 640 note door room "water switch skip" (No-Dive buoyancy launch) search: PAL and NTSC (US 1.0).
# Claude 2026-11-30: one self-contained copy of the pipeline (stops simulator -> GPU search -> ranking), paths relative to this folder.
#   python wss.py build <pal|ntsc>                          compile gpu\swim76_<ver>.exe (needs CUDA + Visual Studio, see gpu\build_*.cmd)
#   python wss.py run <pal|ntsc> <spot> [set ...]            spot = 134 or 143 (start trace sim\<ver>\start\s<spot>.csv); no set names = all 34 camera sets
#   python wss.py rank <pal|ntsc> <work name>                re-rank a finished search (env EXIT_MAX = top exit speed kept, MP = min push window)
#   python wss.py fetch                                     download the room file both simulators need (sim\<ver>\data\map0x76.gz.wasm, from the published Bit-Clip Lab data)
# Options (anywhere on the line): --fast (default) or --full.  fast = only launches near the useful speed and every 2nd push wait (much quicker, but it can miss setups whose
# slide speed is outside that band or whose push window is 1 wait wide); full = every slide speed from 3000 up and every wait.
# Output: work\<ver><spot>-<set>\rank-mp1/2/3.txt (and -flip for the other timer). Env: WSS_NODE (node.exe), WSS_FAST=1 (PAL door-top band; NTSC: slide VY 4300+ and
# every 2nd push wait), WSS_VMAX (slide VY ceiling), WSS_TWIRLS="N0 L27 R41" (default: PAL = the lists in sim\pal\start, NTSC = N0 + L/R 1..201 odd).
import os, sys, subprocess, time, json, shutil, collections
HERE = os.path.dirname(os.path.abspath(__file__)); J = os.path.join; NW = 0x08000000 if os.name == 'nt' else 0
NODE = os.environ.get('WSS_NODE') or shutil.which('node') or r'C:\Program Files\nodejs\node.exe'
WORK = os.environ.get('WSS_WORK') or J(HERE, 'work'); GPU = J(HERE, 'gpu')
CFG = {'pal': dict(wall=1000, wmin=170, maxs=300, rel=25), 'ntsc': dict(wall=1300, wmin=204, maxs=360, rel=30)}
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
def log(s): print(time.strftime('%H:%M:%S ') + s, flush=True)
def twirls(ver):
    e = os.environ.get('WSS_TWIRLS')
    if e: return [(t[0], int(t[1:])) for t in e.split()]
    return [('N', 0)] + [(d, f) for f in range(1, 202, 2) for d in ('L', 'R')]
def stops(ver, spot, O, kind, opt):
    sim = J(HERE, 'sim', ver); start = J(sim, 'start', 's%s.csv' % spot); live = J(sim, 'live-inputs-153836.csv'); os.makedirs(O, exist_ok=True)
    jobs = [(d, f, dict(opt, dive=dv), g) for d, f in twirls(ver) for g, dv in (('UL', [-80, 80]), ('UR', [80, 80]))] if kind == 'D' else [(d, f, opt, '') for d, f in twirls(ver)]
    todo = [j for j in jobs if not os.path.exists(J(O, 'meta-%s%d%s.csv' % (j[0], j[1], j[3])))]; run = []; NP = int(os.environ.get('WSS_PROCS', '16'))
    while todo or run:
        run = [p for p in run if p.poll() is None]
        while todo and len(run) < NP:
            d, f, o, g = todo.pop(0)
            run.append(subprocess.Popen([NODE, J(sim, 'tools', 'port76', 'stops76.js'), start, live, d, str(f), O, json.dumps(o), g], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=NW))
        time.sleep(0.2)
    return len([x for x in os.listdir(O) if x.startswith('meta-')])
def gpu_stage(ver, O, name):
    c = CFG[ver]; exe = J(GPU, 'swim76_%s.exe' % ver); work = J(WORK, name); dirs = []
    for meta in sorted(f for f in os.listdir(O) if f.startswith('meta-') and f.endswith('.csv')):
        vn = meta[5:-4]; sf = J(O, 'states-%s.txt' % vn)
        if not os.path.exists(sf): continue
        rows = [x.strip().split(',') for x in open(J(O, meta))][1:]; S = [x.split() for x in open(sf) if x.strip()]
        for flip in (0, 1):
            L = []; KP = []
            for m, s in zip(rows, S):   # kept stops: idle swim inside the tunnel
                if m[6] == '2D' and float(m[3]) < -300 and float(m[4]) < -1300 and abs(float(m[2])) < 1000:
                    par = 1 - int(s[16]); L.append(s[:16] + [str(par if not flip else 1 - par)]); KP.append(m[1])
            if not L: break
            dd = J(work + ('-flip' if flip else ''), vn)
            if os.path.exists(J(dd, 'done.txt')): continue
            os.makedirs(dd, exist_ok=True)
            open(J(dd, 'states.txt'), 'w').write(''.join(' '.join(s) + '\n' for s in L)); open(J(dd, 'keep.txt'), 'w').write(''.join('%d %s\n' % (i, r) for i, r in enumerate(KP)))
            open(J(dd, 'sticks.txt'), 'w').write('0 80\n80 80\n'); dirs.append((name + ('-flip' if flip else ''), vn, dd, len(L)))
    if dirs:
        os.makedirs(work, exist_ok=True); bl = J(work, 'batch-%d.txt' % int(time.time())); open(bl, 'w').write(''.join(d[2] + '\n' for d in dirs))
        env = dict(os.environ, SW_MAXS=str(c['maxs']), SW_FULL='states.txt', SW_CREEPS='0,-80;80,-80;-80,-80', SW_VMIN='3000', SW_VMAX=os.environ.get('WSS_VMAX', '5300' if ver == 'pal' else '99999'),
                   SW_WMIN=str(c['wmin']), SW_WALL=str(c['wall']), SW_PRUNE='64,8', SW_BATCH=bl, SW_GROUP='32', SW_TWIN='1')
        if os.environ.get('WSS_FAST', '1') == '1':
            env.update(SW_WSTEP='2', SW_VMIN='4030' if ver == 'pal' else '4300')
            if ver == 'pal': env['SW_VMAX'] = os.environ.get('WSS_VMAX', '4450')
        r = subprocess.run([exe, J(GPU, 'room.bin'), 'arr.txt', 'sticks.txt', 'res-c%d.txt', 'prog-c%d.txt', '0', '0', '20'], cwd=work, env=env, creationflags=NW, capture_output=True, text=True)
        if r.returncode or r.stderr.strip(): log('swim76 rc %d: %s' % (r.returncode, r.stderr.strip()[:400]))
        for z, vn, dd, n in dirs:
            if not os.path.exists(J(dd, 'gpu-done.txt')): log('no result for %s %s' % (z, vn)); continue
            ex = J(WORK, 'exits', z, vn); os.makedirs(ex, exist_ok=True); hits = 0
            for i in range(3):
                hits += sum(1 for _ in open(J(dd, 'res-c%d.txt.hits' % i))); shutil.copy(J(dd, 'res-c%d.txt.ex' % i), J(ex, 'ex-c%d.txt' % i))
            open(J(dd, 'done.txt'), 'w').write('%d stops, %d launches\n' % (n, hits))
    return len(dirs)
CR = ['D', 'DR', 'DL', 'L', 'R']; NM = {'0 80': 'U', '80 80': 'UR', '80 0': 'R', '80 -80': 'DR', '0 -80': 'D', '-80 -80': 'DL', '-80 0': 'L', '-80 80': 'UL'}
def rank(ver, name, mp, vmin=4273.0):
    c = CFG[ver]; vtop = float(os.environ.get('EXIT_MAX', '99999')); out = []
    def wide(d):
        L = sorted(d); b = (0, 0, 0, 0, 0); s = 0
        for i in range(1, len(L) + 1):
            if i == len(L) or L[i] != L[i - 1] + 1:
                seg = L[s:i]; q = (len(seg), seg[0], seg[-1], min(d[w] for w in seg), max(d[w] for w in seg)); s = i
                if q[0] > b[0]: b = q
        return b
    for z in (name, name + '-flip'):
        if not os.path.isdir(J(WORK, 'exits', z)): continue
        for v in sorted(os.listdir(J(WORK, 'exits', z))):
            keep = {int(a): int(b) for a, b in (l.split() for l in open(J(WORK, z, v, 'keep.txt')) if l.strip())}
            SN = [NM[l.strip()] for l in open(J(WORK, z, v, 'sticks.txt')) if l.strip()]; S = collections.defaultdict(dict)
            for ci in range(5):
                f = J(WORK, 'exits', z, v, 'ex-c%d.txt' % ci)
                if not os.path.exists(f): continue
                for l in open(f):
                    t = l.split()
                    if len(t) < 9 or t[3] != '1': continue
                    a, k, j = map(int, t[:3]); n, W = divmod(a, c['wall'] + 1); vy = float(t[7])
                    if vmin <= vy <= vtop: S[(ci, j, k)].setdefault(keep[n], {})[W] = vy
            KS = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(set)))   # (creep, pull stick) -> R -> W -> the pull delays k that launch
            for (ci_, j_, k_), byR_ in S.items():
                for R_, d_ in byR_.items():
                    for W_ in d_: KS[(ci_, j_)][R_][W_].add(k_)
            def pullwin(ci_, j_, k_, R_, w):   # most pull updates in a row (around k) that launch from one wait inside this release update's push window
                best = 1
                for W_ in range(w[1], w[2] + 1):
                    ks = KS[(ci_, j_)][R_].get(W_)
                    if not ks or k_ not in ks: continue
                    a_ = b_ = k_
                    while a_ - 1 in ks: a_ -= 1
                    while b_ + 1 in ks: b_ += 1
                    best = max(best, b_ - a_ + 1)
                return best
            for key, byR in S.items():
                good = {R: wide(d) for R, d in byR.items()}; good = {R: b for R, b in good.items() if b[0] >= mp}; Rs = sorted(good); s = 0
                for i in range(1, len(Rs) + 1):
                    if i == len(Rs) or Rs[i] != Rs[i - 1] + 1:
                        run = Rs[s:i]; s = i
                        if len(run) >= 3: ws = [good[r] for r in run]; out.append(((len(run) + 1) // 2, len(run), sum(w[0] for w in ws[::2]), z, v, CR[key[0]], SN[key[1]], key[2], run, ws, [pullwin(key[0], key[1], key[2], run[i], ws[i]) for i in range(0, len(run), 2)]))
    out.sort(key=lambda r: (r[0], r[2]), reverse=True)
    L = ['%d/%d rel %s %s R%d-%d %s %s k%d push %s W %s vy %d-%d pull %s' % (u, c['rel'], z, v, run[0], run[-1], cr, p, k, [w[0] for w in ws[::2]], ['%d-%d' % (w[1], w[2]) for w in ws[::2]], min(w[3] for w in ws), max(w[4] for w in ws), pl) for u, n, t, z, v, cr, p, k, run, ws, pl in out]
    open(J(WORK, name, 'rank-mp%d.txt' % mp), 'w').write('\n'.join(L + ['%d found' % len(L)]) + '\n'); return L
def fetch():
    import urllib.request
    base = 'https://kweber1.github.io/bitclip-lab-bk-pal/data/'; name = 'map0x76.gz.wasm'
    def get(u):
        try: return urllib.request.urlopen(u, timeout=60).read()
        except Exception: return None
    b = get(base + name)
    if b is None:   # large rooms are published in parts
        parts = []
        while True:
            q = get(base + 'map0x76.gz.%d.wasm' % len(parts))
            if q is None: break
            parts.append(q)
        b = b''.join(parts) if parts else None
    if not b: print('could not download ' + base + name); sys.exit(1)
    for ver in CFG:
        d = J(HERE, 'sim', ver, 'data'); os.makedirs(d, exist_ok=True); open(J(d, name), 'wb').write(b)
    print('room file saved (%d bytes) to sim\\pal\\data and sim\\ntsc\\data' % len(b))
def main():
    for a in [a for a in sys.argv[1:] if a in ('--fast', '--full')]:
        os.environ['WSS_FAST'] = '1' if a == '--fast' else '0'; sys.argv.remove(a)
    if len(sys.argv) < 2 or sys.argv[1] in ('-h', '--help', 'help'): print(open(os.path.abspath(__file__), encoding='utf-8').read().split('import os')[0]); return
    cmd = sys.argv[1]
    if cmd == 'fetch': return fetch()
    ver = sys.argv[2].lower()
    if cmd == 'run':
        for ver2 in (ver,):
            if not os.path.exists(J(HERE, 'sim', ver2, 'data', 'map0x76.gz.wasm')): print('room file missing: run  python wss.py fetch  first'); sys.exit(1)
            if not os.path.exists(J(GPU, 'swim76_%s.exe' % ver2)): print('search program missing: run  python wss.py build %s  first' % ver2); sys.exit(1)
        log('mode: ' + ('fast' if os.environ.get('WSS_FAST', '1') == '1' else 'full'))
    if cmd == 'build':
        subprocess.run(['cmd', '/c', J(GPU, 'build_%s.cmd' % ver)], creationflags=NW); print(open(J(GPU, 'build_%s.log' % ver)).read()[-200:])
    elif cmd == 'rank':
        for mp in (1, 2, 3): print('push %d+: %d setups' % (mp, len(rank(ver, sys.argv[3], mp))))
    elif cmd == 'run':
        spot = sys.argv[3]; want = sys.argv[4:]
        for name, kind, opt in SETS:
            if want and name not in want: continue
            full = '%s%s-%s' % (ver, spot, name); O = J(WORK, 'stops', full); t0 = time.time()
            if os.path.exists(J(WORK, full, 'rank-mp3.txt')): log(full + ': already done'); continue
            n = stops(ver, spot, O, kind, opt); t1 = time.time(); ns = gpu_stage(ver, O, full)
            if not os.path.isdir(J(WORK, full)): log('%s: %d stop files, nothing to search' % (full, n)); continue
            R = {mp: rank(ver, full, mp) for mp in (1, 2, 3)}
            log('%s: %d stop files (%.0f s), %d searches, GPU + ranking %.0f s | push 2+: %d setups | push 3+: %d%s' % (full, n, t1 - t0, ns, time.time() - t1, len(R[2]), len(R[3]), (', best: ' + R[3][0][:140]) if R[3] else ''))
        log('done')
if __name__ == '__main__': main()
