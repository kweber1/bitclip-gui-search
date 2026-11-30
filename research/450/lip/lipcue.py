# Claude 2026-11-23: bk_lip_cue.lua on the spot-134 movie: pause-screen shots for extra idle 0,1,2,3 frames (134,134,143,143).
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipcue'; os.makedirs(O, exist_ok=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for i, E in enumerate(['0', '1', '2', '3']):
    d = O + r'\e%s' % E; os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_cue.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', EXTRAS=E, S1='2186', S2='2240'), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=900)
    except subprocess.TimeoutExpired: p.kill()
    print(open(d + r'\cue.csv').read() if os.path.exists(d + r'\cue.csv') else d + ' no output', flush=True)
print('LIPCUE DONE', flush=True)
