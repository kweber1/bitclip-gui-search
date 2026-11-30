# Claude 2026-11-23: same straight-up jump started at different float times (1 update / 1 s / 9 s apart): are the rings after the jump the same?
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipsplash'; os.makedirs(O, exist_ok=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for JF in ('2140', '2142', '2144', '2146', '2148', '2150', '2152', '2154'):
    d = O + r'\j' + JF; os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
    P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_jumpcue.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, OUTD=d.replace('\\', '/'), P0='2100', EXTRA='0', JF=JF, AH='30', JN='80', SHOTS='1', OFFS=''), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=1200)
    except subprocess.TimeoutExpired: p.kill()
    print(d, 'ok' if os.path.exists(d + r'\jumpcue.csv') else 'no output', flush=True)
print('LIPSPLASH DONE', flush=True)
