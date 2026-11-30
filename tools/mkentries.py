# Claude 2026-11-24: make a savestate for every way into every room (bkuni\states\entry\eMM-N.State), for cross-room Pathing.
# python mkentries.py [PAL|NTSC] [parallel=12] [redo list or -] [seed N]  (seed: every room is loaded with the game's RNG set to rand_seed(N) just before the load; states go to states\entry-seedN)
# python mkentries.py [PAL|NTSC] [parallel=12]   Skips entries already made. Log: bkuni\states\entry\_log.txt
import subprocess, os, sys, json, time
from concurrent.futures import ThreadPoolExecutor
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); REDO = set(sys.argv[3].split(',')) if len(sys.argv) > 3 and sys.argv[3] != '-' else set(); SEED = sys.argv[4] if len(sys.argv) > 4 else ''; ver = sys.argv[1] if len(sys.argv) > 1 else 'PAL'; NP = int(sys.argv[2]) if len(sys.argv) > 2 else 12
O = B + r'\states\entry' + ('' if ver == 'PAL' else '-' + ver.lower()) + ('-seed' + SEED if SEED else ''); os.makedirs(O, exist_ok=True)
E = json.load(open(B + r'\data\entries.json')); jobs = [(int(m), x) for m in E for x in E[m]]
try:
    X = json.load(open(B + r'\data\warps_extra.json'))['entries']; jobs += [(int(m), x) for m in X for x in X[m]]
except Exception: pass
def one(j):
    m, x = j; out = O + r'\e%02X-%d.State' % (m, x)
    if ('%02X-%d' % (m, x)) not in REDO and os.path.exists(out) and os.path.exists(out + '.txt') and open(out + '.txt').read().startswith('ok'): return 'have %02X-%d' % (m, x)
    try: subprocess.run([sys.executable, B + r'\state\mkstate.py', out, '-', str(m), str(x), '-', '-', '1', ver] + (['seed=' + SEED] if SEED else []), creationflags=0x08000000, timeout=1200, capture_output=True, env=dict(os.environ, MK_FORCE='1'))   # MK_FORCE: change room even when the base savestate is already in that room
    except Exception as e: return 'FAIL %02X-%d %s' % (m, x, e)
    r = open(out + '.txt').read().strip() if os.path.exists(out + '.txt') else 'no result'
    line = '%02X-%d %s' % (m, x, r[:200]); open(O + r'\_log.txt', 'a').write(line + '\n'); return line
t = time.time()
with ThreadPoolExecutor(NP) as ex:
    for r in ex.map(one, jobs): print(r, flush=True)
print('MKENTRIES DONE %d entries %.0f s' % (len(jobs), time.time() - t), flush=True)
