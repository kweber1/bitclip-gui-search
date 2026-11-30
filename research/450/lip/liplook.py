# Claude 2026-11-23: look around the 640 room from the float (C-Left and C-Right turns).
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\liplook'; os.makedirs(O, exist_ok=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for B in ('C Left', 'C Right'):
    d = O + '\\' + B.replace(' ', ''); os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_look.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', BTN=B), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=600)
    except subprocess.TimeoutExpired: p.kill()
    print(open(d + r'\look.csv').read() if os.path.exists(d + r'\look.csv') else d + ' no output', flush=True)
print('LIPLOOK DONE', flush=True)
