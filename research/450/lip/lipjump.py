# Claude 2026-11-23: bk_lip_jump.lua: jump during the last swim, 4 idle timings (2 per parity), one emulator per timing.
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipjump'; os.makedirs(O, exist_ok=True)
VARS = ';'.join(['-1:0'] + ['%d:%d' % (k, ad) for k in (0, 10, 30, 60, 100, 140, 170, 190) for ad in (2, 6)])
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for E in ('0', '1', '2', '3'):
    d = O + r'\e' + E; os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_jump.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', EXTRA=E, VARS=VARS), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=1800)
    except subprocess.TimeoutExpired: p.kill()
    print(open(d + r'\jump.csv').read() if os.path.exists(d + r'\jump.csv') else d + ' no output', flush=True)
print('LIPJUMP DONE', flush=True)
