# Claude 2026-11-23: bk_lip_converge.lua on both 450ws movies (spot 134 and spot 143 ends), plain BizHawk timing and console timing (DT2).
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipconverge'
R = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json'
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for b, n in (('450ws-134p539-1160p535', 2204), ('450ws-143p500-1159p945', 2206)):
    for dt in ('0', '1'):
        d = O + '\\%s-dt%s' % (b[:9], dt); os.makedirs(d, exist_ok=True); cfg = d + r'\cfg.json'; shutil.copy(R, cfg); cfgfix.unique_saveram(cfg)
        P.append((d, subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + '\\' + b + '.bk2', r'--lua=E:\banjo\scripts\bk_lip_converge.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                      env=dict(os.environ, OUTD=d.replace('\\', '/'), NPAUSE=str(n), DT2=dt), startupinfo=si, creationflags=0x08000000)))
for d, p in P:
    try: p.wait(timeout=1800)
    except subprocess.TimeoutExpired: p.kill()
    print('==', d); print(open(d + r'\converge.csv').read() if os.path.exists(d + r'\converge.csv') else 'no output', flush=True)
print('LIPCONVERGE DONE', flush=True)
