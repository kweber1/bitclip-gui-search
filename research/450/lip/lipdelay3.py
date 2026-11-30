# Claude 2026-11-23: bk_lip_delay.lua on the spot-134 movie (plain BizHawk timing), several delay points in parallel emulators.
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipdelay3'; os.makedirs(O, exist_ok=True)
LISTS = ['1800']*6 + ['2100']*2
EXS = ['0,1,2,3,4,5', '6,7,8,9,10,11', '12,13,14,15,16,17', '18,19,20,21,22,23', '24,25,26,27,28,29', '30,32,34,36,38,40', '0,1,2,3,4,5,6,7', '8,9,10,11,12,13,14,15']
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for i, L in enumerate(LISTS):
    d = O + r'\p%d' % i; os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_delay.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), PLIST=L, EXTRAS=EXS[i]), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=1800)
    except subprocess.TimeoutExpired: p.kill()
    print(open(d + r'\delay.csv').read() if os.path.exists(d + r'\delay.csv') else d + ' no output', flush=True)
print('LIPDELAY DONE', flush=True)
