# Claude 2026-11-19: BizHawk traces of the C-Up dive for the simulator port (bk_cup_simtrace.lua). ONE emulator, started only when fewer
# than 16 EmuHawk are running (waits up to 40 min).  python cupsimtrace.py   -> research\cupstrat\simtrace\<set>\trace-<v>.csv
import subprocess, os, shutil, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
R = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; C = r'E:\banjo\research\cupstrat'
SETS = [('143m-nl-r112', None, '', '0', ['L 41 UR'], '112'), ('143m-nl-r113', None, '', '0', ['L 41 UR'], '113'), ('143m-nl-r116', None, '', '0', ['L 41 UR'], '116'), ('143m-nl-r114', None, '', '0', ['L 41 UR'], '114')]
def nemu():
    r = subprocess.run(['tasklist', '/FO', 'CSV', '/NH'], capture_output=True, text=True, creationflags=0x08000000); return sum(1 for l in r.stdout.splitlines() if l.lower().startswith('"emuhawk.exe"'))
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
for name, start, cam, rd, vs, trr in SETS:
    O = C + r'\simtrace\%s' % name; os.makedirs(O, exist_ok=True)
    if os.path.exists(O + r'\done-list0txt.txt'): continue
    t0 = time.time()
    while nemu() >= 16 and time.time() - t0 < 2400: time.sleep(2)
    if nemu() >= 16: print('no free emulator slot for', name, flush=True); break
    open(O + r'\list0.txt', 'w').write(''.join(v + '\n' for v in vs)); cfg = O + r'\cfg0.json'; shutil.copy((R + r'\s134-main\cfg.json') if start else (C + r'\cfg.json'), cfg); cfgfix.unique_saveram(cfg)
    cmd = [r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe'] + ([] if start else [r'--movie=E:\banjo\research\cupstrat\C-up_strat.bk2']) + [r'--lua=E:\banjo\scripts\bk_cup_simtrace.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64']
    p = subprocess.Popen(cmd, env=dict(os.environ, CUP_OUT=O.replace('\\', '/') + '/', CUP_LIST='list0.txt', CUP_CAM=cam, CUP_RD=rd, CUP_TR_R=trr, CUP_START=(start or '').replace('\\', '/')), startupinfo=si, creationflags=0x08000000)
    try: p.wait(timeout=1800)
    except subprocess.TimeoutExpired: p.kill()
    print(time.strftime('%H:%M'), name, open(O + r'\done-list0txt.txt').read().strip() if os.path.exists(O + r'\done-list0txt.txt') else 'no done file', 'waited %.0f s' % (time.time() - t0), flush=True)
print('CUPSIMTRACE2 DONE', flush=True)
