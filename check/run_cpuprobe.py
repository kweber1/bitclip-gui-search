# run_cpuprobe.py -- Claude 2026-11-20: CPU work per update in BizHawk (check\bk_cpuprobe.lua).   python run_cpuprobe.py <name> <savestate> [frames]  -> check\out\<name>.cpu.csv
import os, sys, time
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); sys.path.insert(0, B); import bksetup as conf
name, state = sys.argv[1:3]; frames = sys.argv[3] if len(sys.argv) > 3 else '120'; O = os.path.join(H, 'out'); os.makedirs(O, exist_ok=True); csv = os.path.join(O, name + '.cpu.csv'); fw = lambda p: p.replace('\\', '/')
for f in (csv, csv + '.done'):
    if os.path.exists(f): os.replace(f, f + '.old')
t = time.time(); conf.emu(os.path.join(H, 'bk_cpuprobe.lua'), 'PAL', dict(CK_STATE=fw(state), CK_OUT=fw(csv), CK_FRAMES=frames), timeout=600, cfg_at=os.path.join(O, 'emu-cpu-' + name))
print('%.0f s: %s' % (time.time() - t, open(csv + '.done').read().strip() if os.path.exists(csv + '.done') else 'no done file'), flush=True)
if os.path.exists(csv): print(''.join(open(csv).readlines()[:14]))
