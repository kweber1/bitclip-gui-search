# Claude 2026-11-23: bk_lip_jumpcue.lua: straight-up jump from the float on both timings (extra 0 = 134 timing, extra 2 = 143 timing).
# 8 emulators: per timing 4 chunks of pause offsets; chunk 0 also takes the per-frame screenshots.
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipjumpcue'; os.makedirs(O, exist_ok=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for E in ('0', '2'):
    for c in range(4):
        offs = ','.join(str(x) for x in range(c, 96, 4))
        d = O + r'\e%s-c%d' % (E, c); os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
        P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_jumpcue.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                      env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', EXTRA=E, JF='2150', AH='30', JN='100', SHOTS='1' if c == 0 else '0', OFFS=offs), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=2400)
    except subprocess.TimeoutExpired: p.kill()
    print(d, flush=True); print(open(d + r'\jumpcue.csv').read() if os.path.exists(d + r'\jumpcue.csv') else 'no output', flush=True)
print('LIPJUMPCUE DONE', flush=True)
