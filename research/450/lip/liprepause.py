# Claude 2026-11-23: bk_lip_repause.lua on the 4 idle timings (one emulator each).
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\liprepause'; os.makedirs(O, exist_ok=True)
WL = '-1,6,10,14,18,20,22,24,26,28,30,32,34,36,40,44,48,50,52,60,61,62,63,64,65,66,67,70,80,100'
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for E in ('0', '1', '2', '3'):
    d = O + r'\e' + E; os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_repause.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', EXTRA=E, WLIST=WL), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=2400)
    except subprocess.TimeoutExpired: p.kill()
    print(open(d + r'\repause.csv').read() if os.path.exists(d + r'\repause.csv') else d + ' no output', flush=True)
print('LIPREPAUSE DONE', flush=True)
