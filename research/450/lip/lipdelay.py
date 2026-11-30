# Claude 2026-11-23: bk_lip_delay.lua on the spot-134 movie (plain BizHawk timing), several delay points in parallel emulators.
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipdelay2'; os.makedirs(O, exist_ok=True)
LISTS = ['1,100,160,170,200', '250,400,600,655,700,745', '800,1000,1005,1012,1100,1200', '1365,1380,1404,1431,1500,1700', '1800,1830,1850,1900,2000,2100,2190,2203']
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for i, L in enumerate(LISTS):
    d = O + r'\p%d' % i; os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_delay.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), PLIST=L), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=1800)
    except subprocess.TimeoutExpired: p.kill()
    print(open(d + r'\delay.csv').read() if os.path.exists(d + r'\delay.csv') else d + ' no output', flush=True)
print('LIPDELAY DONE', flush=True)
