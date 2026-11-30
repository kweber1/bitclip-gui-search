# NTSC TEST PORT (Claude 2026-11-29) of cupgpu6.py: swim76 v6 built with -DSW_NTSC, waits to 1300 updates. Not validated against the NTSC game.
# Claude 2026-11-19: cupgpu6 = cupgpu5 with the v6 exe (work\swim76v6): twin frames searched once; fast mode (default, FAST=0 to turn off) = door-top band +
# every 2nd push wait with neighbours of launches.  (from cupgpu5:) the GPU stage of the C-Up dive search, for one camera group.
# Reads the BizHawk dumps (meta-<v>.csv / states-<v>.txt in the dump folder), writes one folder per variant and timer under
# work\<name> and work\<name>-flip, runs every folder in ONE swim76 process (batches of 32 on the GPU), copies the exit lines the exe
# writes to work\exits\... (so exitpc.py is not needed) and writes the three rankings (fresh5.py, MP 1-3).
# python cupgpu5.py <dump folder> <work name>      env DOORTOP=1: slide VY window 3873..5300 instead of 3000..5300 (every door-top launch is kept: the
# lowest slide VY of a door-top launch in 15.8 million old launches is 4037, the largest exit - slide VY is 324; launches that end
# below the door top are no longer all listed)
import os, sys, subprocess, shutil, time
H = os.path.dirname(os.path.abspath(__file__)); W = r'E:\banjo\work'; X = W + r'\swim76v6ntsc'
def gpu_stage(O, name, log=print, fast=True):
    t0 = time.time(); work = os.path.join(W, name); dirs = []
    for meta in sorted(f for f in os.listdir(O) if f.startswith('meta-') and f.endswith('.csv')):
        vn = meta[5:-4]; sf = os.path.join(O, 'states-%s.txt' % vn)
        if not os.path.exists(sf): continue
        rows = [x.strip().split(',') for x in open(os.path.join(O, meta))][1:]; S = [x.split() for x in open(sf) if x.strip()]
        for flip in (0, 1):
            L = []; K = []
            for m, s in zip(rows, S):
                if m[6] == '2D' and float(m[3]) < -300 and float(m[4]) < -1300 and abs(float(m[2])) < 1000:
                    par = 1 - int(s[16]); L.append(s[:16] + [str(par if not flip else 1 - par)]); K.append(m[1])
            if not L: break
            dd = os.path.join(work + ('-flip' if flip else ''), vn)
            if os.path.exists(os.path.join(dd, 'done.txt')): continue
            os.makedirs(dd, exist_ok=True)
            open(os.path.join(dd, 'states.txt'), 'w').write(''.join(' '.join(s) + '\n' for s in L))
            open(os.path.join(dd, 'keep.txt'), 'w').write(''.join('%d %s\n' % (i, r) for i, r in enumerate(K)))
            open(os.path.join(dd, 'sticks.txt'), 'w').write('0 80\n80 80\n')
            dirs.append((name + ('-flip' if flip else ''), vn, dd, len(L)))
    if dirs:
        os.makedirs(work, exist_ok=True); bl = os.path.join(work, 'batch-%d.txt' % int(time.time())); open(bl, 'w').write(''.join(d[2] + '\n' for d in dirs))
        env = dict(os.environ, SW_MAXS='360', SW_FULL='states.txt', SW_CREEPS='0,-80;80,-80;-80,-80', SW_VMIN=os.environ.get('SW_VMIN', '3873' if os.environ.get('DOORTOP') == '1' else '3000'), SW_VMAX='5300', SW_WMIN='204',
                   SW_WALL='1300', SW_PRUNE='64,8', SW_BATCH=bl, SW_GROUP='32')
        # v6: SW_TWIN = the second frame of a release update is not searched again (exact). fast: door-top band only (slide VY 4030..4450 holds
        # 99.9% of door-top launches) and every 2nd push wait, then both neighbours of every launch (finds every push window of 2 or more).
        env['SW_TWIN'] = '1'
        if fast: env.update(SW_VMIN=os.environ.get('SW_VMIN', '4030'), SW_VMAX=os.environ.get('SW_VMAX', '4450'), SW_WSTEP=os.environ.get('SW_WSTEP', '2'))
        r = subprocess.run([os.path.join(X, 'swim76.exe'), os.path.join(X, 'room.bin'), 'arr.txt', 'sticks.txt', 'res-c%d.txt', 'prog-c%d.txt', '0', '0', '20'], cwd=work, env=env, creationflags=0x08000000, capture_output=True, text=True)
        if r.returncode or r.stderr.strip(): log('swim76 rc %d: %s' % (r.returncode, r.stderr.strip()[:500]))
        for z, vn, dd, n in dirs:
            if not os.path.exists(os.path.join(dd, 'gpu-done.txt')): log('no result for %s %s' % (z, vn)); continue
            ex = os.path.join(W, 'exits', z, vn); os.makedirs(ex, exist_ok=True); hits = 0
            for i in range(3):
                hits += sum(1 for _ in open(os.path.join(dd, 'res-c%d.txt.hits' % i))); shutil.copy(os.path.join(dd, 'res-c%d.txt.ex' % i), os.path.join(ex, 'ex-c%d.txt' % i)); open(os.path.join(ex, 'ex-c%d.txt.ok' % i), 'w').write('ok')
            open(os.path.join(dd, 'done.txt'), 'w').write('%d stops, %d launches\n' % (n, hits))
    t1 = time.time()
    for mp in ('1', '2', '3'):
        if not os.path.isdir(os.path.join(W, 'exits', name)): break
        zs = [name] + ([name + '-flip'] if os.path.isdir(os.path.join(W, 'exits', name + '-flip')) else [])
        r = subprocess.run([sys.executable, os.path.join(H, 'fresh5_ntsc.py')] + zs, capture_output=True, text=True, env=dict(os.environ, MP=mp), creationflags=0x08000000)
        open(os.path.join(work, 'rank-mp%s.txt' % mp), 'w').write(r.stdout + r.stderr)
    log('%s GPU+rank done %s: %d searches, GPU %.0f s, ranking %.0f s' % (time.strftime('%H:%M'), name, len(dirs), t1 - t0, time.time() - t1)); return len(dirs)
if __name__ == '__main__':
    gpu_stage(sys.argv[1], sys.argv[2], lambda s: print(s, flush=True), fast=os.environ.get('FAST', '1') == '1')
