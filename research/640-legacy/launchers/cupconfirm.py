# Claude 2026-11-19: confirm simulator-found setups in BizHawk: dump the named variants with bk_cup_twdump.lua (one emulator per camera group, minimised,
# no windows), then the full v6 GPU search (twins only, nothing dropped) and the rankings.
# python cupconfirm.py <spot> <punch n or 0> <group:variant> ...   e.g. python cupconfirm.py 134 1 z1cl2:L57UL z2cl1:L67UL
# -> dumps research\cupstrat\conf-<spot>p<n><group>, work\wsconf-<spot>p<n><group>[-flip], log on stdout
import subprocess, os, shutil, sys, time, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix, cupgpu6
SP = sys.argv[1]; PN = sys.argv[2]; R0 = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450\s%s-main' % SP
START = (r'E:\banjo\research\cupstrat\punch-%s\punch%s.State' % (SP, PN)) if PN != '0' else R0 + r'\preledge.State'; TAG = SP + ('p' + PN if PN != '0' else 's')
WAIT1 = '0'
if PN.startswith('m:'):   # a ledge-move state: python cupconfirm.py 134 m:B:bA <group:variant> ...  (moves-134\B.State, tag 134bA; these start one frame later)
    _m = PN.split(':'); mv, tg = _m[1], _m[2]; START = r'E:\banjo\research\cupstrat\moves-%s\%s.State' % (SP, mv); TAG = SP + tg; WAIT1 = _m[3] if len(_m) > 3 else '1'   # optional 4th part: 0 = no extra frame
G = {'nl': ('', '0'), 'cl1': ('C Left:1', '0'), 'cr1': ('C Right:1', '0'), 'z1': ('C Down:1', '0'), 'z2': ('C Down:2', '0'), 'cl2': ('C Left:2', '0'), 'cr2': ('C Right:2', '0'),
     'z1cl1': ('C Down:1;C Left:1', '0'), 'z1cr1': ('C Down:1;C Right:1', '0'), 'z2cl1': ('C Down:2;C Left:1', '0'), 'z2cr1': ('C Down:2;C Right:1', '0'),
     'z1cl2': ('C Down:1;C Left:2', '0'), 'z1cr2': ('C Down:1;C Right:2', '0'), 'z2cl2': ('C Down:2;C Left:2', '0'), 'z2cr2': ('C Down:2;C Right:2', '0'), 'rd': ('', '1'), 'rt': ('R:1', '0')}
want = {}
for a in sys.argv[3:]:
    g, v = a.split(':'); m = re.match(r'([LRN])(\d+)(\w+)', v); want.setdefault(g, []).append('%s %s %s' % m.groups())
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []; t = time.time()
for g, vs in want.items():
    O = r'E:\banjo\research\cupstrat\conf-%s%s' % (TAG, g); os.makedirs(O, exist_ok=True); open(O + r'\list0.txt', 'w').write(''.join(v + '\n' for v in vs)); cfg = O + r'\cfg0.json'; shutil.copy(R0 + r'\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append(subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', r'--lua=E:\banjo\scripts\bk_cup_twdump.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                              env=dict(os.environ, CUP_OUT=O.replace('\\', '/') + '/', CUP_LIST='list0.txt', CUP_P='4', CUP_CAM=G[g][0], CUP_RD=G[g][1], CUP_START=START.replace('\\', '/'), CUP_WAIT1=WAIT1), startupinfo=si, creationflags=0x08000000))
for p in P:
    try: p.wait(timeout=3600)
    except subprocess.TimeoutExpired: p.kill()
print('BizHawk dumps done, %.0f s' % (time.time() - t), flush=True)
for g in want:
    O = r'E:\banjo\research\cupstrat\conf-%s%s' % (TAG, g); name = 'wsconf-%s%s' % (TAG, g); cupgpu6.gpu_stage(O, name, lambda s: print(s, flush=True), fast=False)
    for mp in ('2', '3'):
        f = os.path.join(r'E:\banjo\work', name, 'rank-mp%s.txt' % mp)
        if os.path.exists(f): print('--- %s push >= %s' % (name, mp)); print(open(f).read().strip(), flush=True)
print('CUPCONFIRM DONE', flush=True)
