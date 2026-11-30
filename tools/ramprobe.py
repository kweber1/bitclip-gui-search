# Claude 2026-11-25: bkuni\check\bk_ramprobe.lua from the runner.  python ramprobe.py <name> <state> <inputs> <frames a,b,c> <base hex> <len>
import sys, os
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, B); import bksetup as conf
name, st, inp, frames, base, ln = sys.argv[1:7]; ver = sys.argv[7] if len(sys.argv) > 7 else 'PAL'
fix = lambda p: (p if ':' in p else B + '\\' + p).replace('\\', '/')
O = B + r'\check\out\probe-' + name; os.makedirs(O, exist_ok=True)
conf.emu(os.path.join(B, 'check', 'bk_ramprobe.lua'), ver, dict(RP_STATE=fix(st), RP_INPUTS=fix(inp), RP_OUT=O.replace('\\', '/') + '/f', RP_FRAMES=frames, RP_BASE=base, RP_LEN=ln), timeout=600, cfg_at=O + r'\probe')
print(os.listdir(O)); print('RAMPROBE DONE')
