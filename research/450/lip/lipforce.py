# Claude 2026-11-24: bk_lip_force.lua, both timings x 4 chunks = 8 emulators.
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipforce'; os.makedirs(O, exist_ok=True)
VS = ['B:0:0'] + ['J:%d:%d' % (k, ad) for k in range(150, 242, 2) for ad in (2, 8, 30)]
VS += ['R:%d:%d' % (k, d) for k in (150, 170, 190, 200, 210, 220, 226, 230, 234) for d in (20, 40, 60, 100)]
VS += ['S:%d:127' % s for s in (-40, -20, -10, 10, 20, 40)] + ['S:0:60', 'S:0:90'] + ['N:%d:0' % k for k in (0, 150, 200, 220, 230)]
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for E in ('0', '2'):
    for c in range(4):
        d = O + r'\e%s-c%d' % (E, c); os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
        P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_force.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                      env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', EXTRA=E, VARS=';'.join(VS[c::4])), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=3000)
    except subprocess.TimeoutExpired: p.kill()
    print(d, 'ok' if os.path.exists(d + r'\force.csv') else 'no output', flush=True)
print('LIPFORCE DONE', flush=True)
