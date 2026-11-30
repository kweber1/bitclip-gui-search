# run_cpuprobe_many.py -- Claude 2026-11-20: CPU work per update in BizHawk for a list of room savestates.  python run_cpuprobe_many.py 71,69,6A,...  -> check\out\cpuprobe.csv
import os, sys, time, statistics
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); sys.path.insert(0, B); import bksetup as conf
O = os.path.join(H, 'out'); os.makedirs(O, exist_ok=True); fw = lambda p: p.replace('\\', '/'); out = open(os.path.join(O, 'cpuprobe.csv'), 'a')
for m in sys.argv[1].split(','):
    st = os.path.join(B, 'states', 'room-%s.State' % m); csv = os.path.join(O, 'probe%s.cpu.csv' % m)
    if not os.path.exists(st): print(m, 'no savestate'); continue
    for f in (csv, csv + '.done'):
        if os.path.exists(f): os.replace(f, f + '.old')
    conf.emu(os.path.join(H, 'bk_cpuprobe.lua'), 'PAL', dict(CK_STATE=fw(st), CK_OUT=fw(csv), CK_FRAMES='140'), timeout=300, cfg_at=os.path.join(O, 'emu-cpu-' + m))
    if not os.path.exists(csv): print(m, 'no output'); continue
    ev = [l.strip().split(',') for l in open(csv) if l[0].isdigit()]; busy = []; last_exit = None
    for e in ev:
        c = int(e[3]) & 0xFFFFFFFF
        if e[2] == 'exit': last_exit = c
        elif e[2] == 'entry' and last_exit is not None: busy.append((c - last_exit) & 0xFFFFFFFF)
    busy = busy[10:]
    if busy: print('%s busy count per update: median %d (min %d max %d, %d updates)' % (m, statistics.median(busy), min(busy), max(busy), len(busy)), flush=True); out.write('%s,%d,%d,%d,%d\n' % (m, statistics.median(busy), min(busy), max(busy), len(busy))); out.flush()
    else: print(m, 'no updates seen', flush=True)
