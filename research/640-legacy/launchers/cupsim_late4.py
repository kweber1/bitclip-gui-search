# Claude 2026-11-23: cupsim.py with the C-Up dive pause two game updates (2/25 s = 4 frames) late: CUP_PLATE=4 in cupstops.js.
# Stops in research/cupstrat/simL4-<tag><group>, work in wssimL4-<tag><group>[-flip]; info.txt in each stops folder = dive pause frame per variant.
# (cupsim.py:) Claude 2026-11-19: C-Up dive search WITHOUT the emulator: simulator stops (port76 cupstops.js, NP node processes), then the v6 GPU stage
# (cupgpu6: twins + fast mode) on both timers, exits and rankings.  Same 17 camera groups x twirls L1-L199 x swim U / UR / UL as cupall.py.
# python cupsim.py <start: file in port76\start without .csv, e.g. cup143p1> <tag, e.g. 143p1> [groups: all | nl,z1,...] [NP=16] [fast 1/0]
# -> stops research\cupstrat\sim-<tag><group>, work\wssim-<tag><group>[-flip] with rank-mp1/2/3.txt; log on stdout
# The simulator's stops are the game's stops; its frame numbers R can differ from BizHawk's by 1-2 frames (BizHawk lag frames at the unpause and
# the water entry), so confirm a chosen setup with a BizHawk dump of that one variant before making inputs from it.
import subprocess, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cupgpu6
H = os.path.dirname(os.path.abspath(__file__)); NODE = r'C:\Program Files\nodejs\node.exe'; PORT = os.path.join(H, 'port76')
START = sys.argv[1]; TAG = sys.argv[2]; GSEL = sys.argv[3] if len(sys.argv) > 3 else 'all'; NP = int(sys.argv[4]) if len(sys.argv) > 4 else 16; FAST = (sys.argv[5] if len(sys.argv) > 5 else '1') == '1'
GROUPS = [('nl', '', '0'), ('cl1', 'C Left:1', '0'), ('cr1', 'C Right:1', '0'), ('z1', 'C Down:1', '0'), ('z2', 'C Down:2', '0'), ('cl2', 'C Left:2', '0'), ('cr2', 'C Right:2', '0'),
          ('z1cl1', 'C Down:1;C Left:1', '0'), ('z1cr1', 'C Down:1;C Right:1', '0'), ('z2cl1', 'C Down:2;C Left:1', '0'), ('z2cr1', 'C Down:2;C Right:1', '0'),
          ('z1cl2', 'C Down:1;C Left:2', '0'), ('z1cr2', 'C Down:1;C Right:2', '0'), ('z2cl2', 'C Down:2;C Left:2', '0'), ('z2cr2', 'C Down:2;C Right:2', '0'),
          ('rd', '', '1'), ('rt', 'R:1', '0')]
V = ['%s %d %s' % ('L', f, sk) for sk in ('UR', 'U', 'UL') for f in range(1, 200, 2)]
def log(s): print(s, flush=True)
T0 = time.time(); log('%s cupsim start: %s -> %s, groups %s, %d processes, %s' % (time.strftime('%H:%M:%S'), START, TAG, GSEL, NP, 'fast' if FAST else 'full'))
for name, cam, rd in GROUPS:
    if GSEL != 'all' and name not in GSEL.split(','): continue
    O = r'E:\banjo\research\cupstrat\simL4-%s%s' % (TAG, name); os.makedirs(O, exist_ok=True); t = time.time()
    open(O + r'\vall.txt', 'w').write(''.join(v + '\n' for v in V))
    P = [subprocess.Popen([NODE, os.path.join(PORT, 'tools', 'port76', 'cupstops.js'), os.path.join(PORT, 'start', START + '.csv'), O, cam, rd, O + r'\vall.txt', '%d/%d' % (i, NP)], cwd=PORT, env=dict(os.environ, CUP_PLATE='4', CUP_INFO='1'), stdout=subprocess.DEVNULL, stderr=open(O + r'\err%d.txt' % i, 'w'), creationflags=0x08000000) for i in range(NP)]
    for p in P: p.wait()
    nd = sum(1 for v in V if os.path.exists(O + r'\meta-%s.csv' % v.replace(' ', ''))); t1 = time.time()
    log('%s stops done %s: %d/%d variants %.1f s' % (time.strftime('%H:%M:%S'), name, nd, len(V), t1 - t))
    try: cupgpu6.gpu_stage(O, 'wssimL4-%s%s' % (TAG, name), log, fast=FAST)
    except Exception as e: log('GPU stage failed %s: %r' % (name, e))
log('CUPSIM DONE %s %s, %.0f s in all' % (TAG, time.strftime('%H:%M:%S'), time.time() - T0))
